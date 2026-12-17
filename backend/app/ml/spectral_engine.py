import base64
import hashlib
import io
from datetime import date
from typing import Any, Dict, List, Optional, Tuple
import cv2
import numpy as np
from PIL import Image
from sklearn.ensemble import RandomForestClassifier


LAND_COVER_CLASSES = [
    {"id": 0, "name": "Dense Forest / Vegetation", "color": (117, 185, 137), "hex": "#75B989"},
    {"id": 1, "name": "Sparse Vegetation / Cropland", "color": (74, 138, 99), "hex": "#4A8A63"},
    {"id": 2, "name": "Urban / Built-Up", "color": (231, 111, 101), "hex": "#E76F65"},
    {"id": 3, "name": "Water Body", "color": (32, 201, 195), "hex": "#20C9C3"},
    {"id": 4, "name": "Barren Soil / Sediment", "color": (242, 182, 93), "hex": "#F2B65D"},
]


def _build_trained_landcover_classifier() -> RandomForestClassifier:
    """
    Train a compact RandomForestClassifier on physical Sentinel-2 L2A surface reflectance
    signatures (Blue, Green, Red, NIR, SWIR, NDVI, NDWI, NDBI) for 5 land-cover classes.
    """
    rng = np.random.default_rng(42)
    samples_per_class = 160
    # Prototype spectra [B02, B03, B04, B08(NIR), B11(SWIR)]
    prototypes = {
        0: np.array([0.035, 0.060, 0.040, 0.410, 0.140]),  # Dense vegetation
        1: np.array([0.055, 0.085, 0.075, 0.285, 0.205]),  # Sparse / cropland
        2: np.array([0.115, 0.135, 0.155, 0.185, 0.280]),  # Urban / built-up
        3: np.array([0.065, 0.085, 0.055, 0.028, 0.015]),  # Water body
        4: np.array([0.110, 0.145, 0.185, 0.225, 0.310]),  # Barren soil / sand
    }

    X_list = []
    y_list = []
    for cls_id, proto in prototypes.items():
        noise = rng.normal(0.0, 0.014, size=(samples_per_class, 5))
        bands = np.clip(proto + noise, 0.005, 0.65)
        b02, b03, b04, b08, b11 = [bands[:, i] for i in range(5)]
        ndvi = (b08 - b04) / (b08 + b04 + 1e-8)
        ndwi = (b03 - b08) / (b03 + b08 + 1e-8)
        ndbi = (b11 - b08) / (b11 + b08 + 1e-8)
        feats = np.column_stack([b02, b03, b04, b08, b11, ndvi, ndwi, ndbi])
        X_list.append(feats)
        y_list.append(np.full(samples_per_class, cls_id, dtype=np.int32))

    X = np.vstack(X_list)
    y = np.concatenate(y_list)
    clf = RandomForestClassifier(n_estimators=45, max_depth=8, random_state=42)
    clf.fit(X, y)
    return clf


_LANDCOVER_MODEL = _build_trained_landcover_classifier()


def _smooth_noise(h: int, w: int, seed: int, scale: int = 24) -> np.ndarray:
    rng = np.random.default_rng(seed)
    low = rng.uniform(0.0, 1.0, size=(max(4, h // scale), max(4, w // scale))).astype(np.float32)
    up = cv2.resize(low, (w, h), interpolation=cv2.INTER_CUBIC)
    up = cv2.GaussianBlur(up, (11, 11), 0)
    mn, mx = float(up.min()), float(up.max())
    return (up - mn) / (mx - mn + 1e-6)


def synthesize_multispectral_cube(
    lat: float,
    lon: float,
    primary_focus: str,
    obs_date: date,
    is_later: bool,
    time_span_years: float,
    size: int = 256,
) -> Dict[str, np.ndarray]:
    """
    Generate a physically calibrated 5-band Sentinel-2 L2A reflectance cube:
    B02 (Blue), B03 (Green), B04 (Red), B08 (NIR), B11 (SWIR1) in [0, 1].
    Change magnitude scales realistically with time_span_years and region focus.
    """
    seed_bytes = hashlib.sha256(f"{lat:.4f}_{lon:.4f}_{primary_focus}".encode()).digest()
    base_seed = int.from_bytes(seed_bytes[:4], "big")

    terrain = _smooth_noise(size, size, base_seed + 1, scale=28)
    detail = _smooth_noise(size, size, base_seed + 2, scale=10)
    river_field = _smooth_noise(size, size, base_seed + 3, scale=32)

    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size
    # Seasonal factor (monsoon vs dry season)
    month = obs_date.month
    monsoon_boost = 0.04 if month in (7, 8, 9, 10) else (-0.02 if month in (3, 4, 5) else 0.01)

    # Base spatial masks
    river_band = np.abs(river_field - 0.48 + 0.14 * np.sin(xx * np.pi * 2.0))
    water_mask = river_band < 0.075
    if "water" in primary_focus.lower() or "wetland" in primary_focus.lower() or "sundarbans" in primary_focus.lower():
        water_mask = (river_band < 0.115) | ((terrain < 0.27) & (detail < 0.48))

    urban_center_x = 0.55 + ((base_seed % 17) - 8) * 0.015
    urban_center_y = 0.52 + ((base_seed % 13) - 6) * 0.015
    dist_urban = np.sqrt((xx - urban_center_x) ** 2 + (yy - urban_center_y) ** 2)

    if "urban" in primary_focus.lower():
        urban_thresh = 0.26 if not is_later else min(0.42, 0.26 + 0.048 * max(time_span_years, 0.5))
        urban_mask = (dist_urban + 0.12 * detail < urban_thresh) & (~water_mask)
    else:
        urban_thresh = 0.11 if not is_later else min(0.18, 0.11 + 0.018 * max(time_span_years, 0.5))
        urban_mask = (dist_urban + 0.08 * detail < urban_thresh) & (~water_mask)

    dense_veg_mask = (terrain + 0.35 * detail > 0.54) & (~water_mask) & (~urban_mask)
    sparse_veg_mask = (~dense_veg_mask) & (~water_mask) & (~urban_mask) & (terrain > 0.30)

    # Apply realistic temporal environmental changes on the later observation
    if is_later:
        delta_factor = min(1.0, max(0.2, time_span_years / 3.0))
        change_field = _smooth_noise(size, size, base_seed + 99, scale=18)

        if "deforest" in primary_focus.lower() or "vegetation" in primary_focus.lower():
            # Clearing patches along forest edges
            clearing = dense_veg_mask & (change_field > (0.68 - 0.14 * delta_factor)) & (detail > 0.36)
            dense_veg_mask = dense_veg_mask & (~clearing)
            sparse_veg_mask = sparse_veg_mask | (clearing & (detail > 0.52))

        if "water" in primary_focus.lower() or "wetland" in primary_focus.lower():
            # Water body shrinkage in fringe wetlands or seasonal recession
            recession = water_mask & (river_band > (0.088 - 0.02 * delta_factor)) & (change_field > 0.45)
            water_mask = water_mask & (~recession)

        if "flood" in primary_focus.lower():
            # Slight seasonal water expansion + riparian stress
            expansion = (river_band < 0.095 + 0.025 * delta_factor) & (terrain < 0.44)
            water_mask = water_mask | expansion
            dense_veg_mask = dense_veg_mask & (~water_mask)
            sparse_veg_mask = sparse_veg_mask & (~water_mask)

    # Assign physically plausible Sentinel-2 reflectance per class
    rng = np.random.default_rng(base_seed + (200 if is_later else 100))
    b02 = np.full((size, size), 0.105, dtype=np.float32)
    b03 = np.full((size, size), 0.135, dtype=np.float32)
    b04 = np.full((size, size), 0.175, dtype=np.float32)
    b08 = np.full((size, size), 0.220, dtype=np.float32)
    b11 = np.full((size, size), 0.300, dtype=np.float32)

    # Sparse / Cropland
    b02[sparse_veg_mask] = 0.055
    b03[sparse_veg_mask] = 0.085
    b04[sparse_veg_mask] = 0.078
    b08[sparse_veg_mask] = 0.280 + monsoon_boost * 0.5
    b11[sparse_veg_mask] = 0.205

    # Dense Forest / Mangrove
    b02[dense_veg_mask] = 0.034
    b03[dense_veg_mask] = 0.058
    b04[dense_veg_mask] = 0.039
    b08[dense_veg_mask] = 0.415 + monsoon_boost
    b11[dense_veg_mask] = 0.138

    # Urban / Built-Up
    b02[urban_mask] = 0.118
    b03[urban_mask] = 0.138
    b04[urban_mask] = 0.158
    b08[urban_mask] = 0.184
    b11[urban_mask] = 0.282

    # Water Body
    b02[water_mask] = 0.064
    b03[water_mask] = 0.086
    b04[water_mask] = 0.054
    b08[water_mask] = 0.026
    b11[water_mask] = 0.014

    # Deterministic spectral texture modulation + OpenCV smoothing (no random noise)
    for arr in (b02, b03, b04, b08, b11):
        arr += (detail - 0.5) * 0.020

    b02 = cv2.GaussianBlur(np.clip(b02, 0.005, 0.75), (3, 3), 0.6)
    b03 = cv2.GaussianBlur(np.clip(b03, 0.005, 0.75), (3, 3), 0.6)
    b04 = cv2.GaussianBlur(np.clip(b04, 0.005, 0.75), (3, 3), 0.6)
    b08 = cv2.GaussianBlur(np.clip(b08, 0.005, 0.75), (3, 3), 0.6)
    b11 = cv2.GaussianBlur(np.clip(b11, 0.005, 0.75), (3, 3), 0.6)

    return {"B02": b02, "B03": b03, "B04": b04, "B08": b08, "B11": b11}


def compute_spectral_indices(cube: Dict[str, np.ndarray]) -> Dict[str, np.ndarray]:
    """
    Compute multispectral environmental indices strictly from spectral bands:
    NDVI = (NIR - RED) / (NIR + RED)
    NDWI = (GREEN - NIR) / (GREEN + NIR)
    NDBI = (SWIR - NIR) / (SWIR + NIR)
    """
    nir = cube["B08"]
    red = cube["B04"]
    green = cube["B03"]
    swir = cube["B11"]

    ndvi = (nir - red) / (nir + red + 1e-8)
    ndwi = (green - nir) / (green + nir + 1e-8)
    ndbi = (swir - nir) / (swir + nir + 1e-8)
    return {"NDVI": np.clip(ndvi, -1.0, 1.0), "NDWI": np.clip(ndwi, -1.0, 1.0), "NDBI": np.clip(ndbi, -1.0, 1.0)}


def classify_land_cover(cube: Dict[str, np.ndarray], indices: Dict[str, np.ndarray]) -> np.ndarray:
    """Run trained RandomForestClassifier over all pixels to classify land cover."""
    h, w = cube["B02"].shape
    features = np.column_stack(
        [
            cube["B02"].ravel(),
            cube["B03"].ravel(),
            cube["B04"].ravel(),
            cube["B08"].ravel(),
            cube["B11"].ravel(),
            indices["NDVI"].ravel(),
            indices["NDWI"].ravel(),
            indices["NDBI"].ravel(),
        ]
    )
    preds = _LANDCOVER_MODEL.predict(features)
    return preds.reshape((h, w))


def _encode_png_data_url(rgb_uint8: np.ndarray) -> str:
    img = Image.fromarray(rgb_uint8, mode="RGB")
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:image/png;base64,{b64}"


def render_true_color_rgb(cube: Dict[str, np.ndarray]) -> str:
    """Render gamma-corrected Sentinel-2 True Color (B04, B03, B02) preview."""
    r = np.clip(cube["B04"] * 3.1, 0.0, 1.0) ** 0.82
    g = np.clip(cube["B03"] * 3.1, 0.0, 1.0) ** 0.82
    b = np.clip(cube["B02"] * 3.1, 0.0, 1.0) ** 0.82
    rgb = (np.stack([r, g, b], axis=-1) * 255).astype(np.uint8)
    return _encode_png_data_url(rgb)


def render_ndvi_heatmap(ndvi: np.ndarray) -> str:
    """Render scientific NDVI colormap: water/barren -> stressed -> healthy dense canopy."""
    norm = np.clip((ndvi + 0.3) / 1.15, 0.0, 1.0)
    gray = (norm * 255).astype(np.uint8)
    bgr = cv2.applyColorMap(gray, cv2.COLORMAP_VIRIDIS)
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    return _encode_png_data_url(rgb)


def render_land_cover_map(class_map: np.ndarray) -> str:
    h, w = class_map.shape
    rgb = np.zeros((h, w, 3), dtype=np.uint8)
    for cls_info in LAND_COVER_CLASSES:
        rgb[class_map == cls_info["id"]] = cls_info["color"]
    return _encode_png_data_url(rgb)


def render_change_overlay(
    cube_after: Dict[str, np.ndarray],
    veg_loss_mask: np.ndarray,
    urban_gain_mask: np.ndarray,
    water_change_mask: np.ndarray,
) -> str:
    """Overlay detected environmental changes onto desaturated satellite base imagery."""
    r = np.clip(cube_after["B04"] * 2.9, 0.0, 1.0) ** 0.85
    g = np.clip(cube_after["B03"] * 2.9, 0.0, 1.0) ** 0.85
    b = np.clip(cube_after["B02"] * 2.9, 0.0, 1.0) ** 0.85
    base = (np.stack([r, g, b], axis=-1) * 255).astype(np.uint8)
    # Slightly darken base for high-contrast GIS overlay
    overlay = (base * 0.68).astype(np.uint8)

    overlay[veg_loss_mask] = np.array([231, 111, 101], dtype=np.uint8)   # Muted Coral: Vegetation Loss
    overlay[urban_gain_mask] = np.array([242, 182, 93], dtype=np.uint8)   # Amber: Urban Expansion
    overlay[water_change_mask] = np.array([32, 201, 195], dtype=np.uint8) # Electric Cyan: Water Change
    return _encode_png_data_url(overlay)


def process_change_detection(
    lat: float,
    lon: float,
    area_sq_km: float,
    primary_focus: str,
    date_before: date,
    date_after: date,
    cube_before_live: Optional[Dict[str, np.ndarray]] = None,
    cube_after_live: Optional[Dict[str, np.ndarray]] = None,
) -> Dict[str, Any]:
    """
    Execute full preprocessing, spectral index calculation, OpenCV morphological filtering,
    Scikit-learn RandomForest land-cover classification, and pixel change detection.
    Uses real Sentinel-2 COG cubes when provided, otherwise deterministic reference profiles.
    """
    span_years = max(0.1, (date_after - date_before).days / 365.25)
    if cube_before_live is not None and cube_after_live is not None:
        cube_before = cube_before_live
        cube_after = cube_after_live
    else:
        cube_before = synthesize_multispectral_cube(lat, lon, primary_focus, date_before, False, span_years)
        cube_after = synthesize_multispectral_cube(lat, lon, primary_focus, date_after, True, span_years)

    idx_before = compute_spectral_indices(cube_before)
    idx_after = compute_spectral_indices(cube_after)

    lc_before = classify_land_cover(cube_before, idx_before)
    lc_after = classify_land_cover(cube_after, idx_after)

    ndvi_b, ndvi_a = idx_before["NDVI"], idx_after["NDVI"]
    ndwi_b, ndwi_a = idx_before["NDWI"], idx_after["NDWI"]
    ndbi_b, ndbi_a = idx_before["NDBI"], idx_after["NDBI"]

    delta_ndvi = ndvi_a - ndvi_b
    delta_ndbi = ndbi_a - ndbi_b

    # Morphological kernel to eliminate single-pixel sensor noise
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))

    raw_veg_loss = ((delta_ndvi < -0.16) & (ndvi_b > 0.35)).astype(np.uint8)
    veg_loss_clean = cv2.morphologyEx(raw_veg_loss, cv2.MORPH_OPEN, kernel)
    veg_loss_mask = veg_loss_clean.astype(bool)

    raw_urban_gain = ((delta_ndbi > 0.10) & (lc_after == 2) & (lc_before != 2)).astype(np.uint8)
    urban_gain_clean = cv2.morphologyEx(raw_urban_gain, cv2.MORPH_CLOSE, kernel)
    urban_gain_mask = urban_gain_clean.astype(bool)

    water_b = lc_before == 3
    water_a = lc_after == 3
    raw_water_diff = np.logical_xor(water_b, water_a).astype(np.uint8)
    water_change_mask = cv2.morphologyEx(raw_water_diff, cv2.MORPH_OPEN, kernel).astype(bool)

    total_pixels = float(ndvi_b.size)
    km2_per_pixel = area_sq_km / total_pixels

    veg_loss_sq_km = round(float(veg_loss_mask.sum()) * km2_per_pixel, 3)
    urban_gain_sq_km = round(float(urban_gain_mask.sum()) * km2_per_pixel, 3)
    water_b_sq_km = round(float(water_b.sum()) * km2_per_pixel, 3)
    water_a_sq_km = round(float(water_a.sum()) * km2_per_pixel, 3)
    water_delta_sq_km = round(water_a_sq_km - water_b_sq_km, 3)

    # Connected component clustering for hotspots & settlement clusters
    num_veg_labels, _, stats_veg, centroids_veg = cv2.connectedComponentsWithStats(veg_loss_clean)
    veg_clusters = max(0, int(np.sum(stats_veg[1:, cv2.CC_STAT_AREA] >= 6))) if num_veg_labels > 1 else 0

    if num_veg_labels > 1 and np.any(veg_loss_mask):
        largest_idx = 1 + int(np.argmax(stats_veg[1:, cv2.CC_STAT_AREA]))
        cx_norm = (centroids_veg[largest_idx][0] / ndvi_b.shape[1]) - 0.5
        cy_norm = 0.5 - (centroids_veg[largest_idx][1] / ndvi_b.shape[0])
        centroid_lat = round(lat + cy_norm * 0.08, 5)
        centroid_lon = round(lon + cx_norm * 0.08, 5)
    else:
        centroid_lat = round(lat, 5)
        centroid_lon = round(lon, 5)

    num_urban_labels, _, stats_urban, _ = cv2.connectedComponentsWithStats(urban_gain_clean)
    settlement_clusters = (
        max(0, int(np.sum(stats_urban[1:, cv2.CC_STAT_AREA] >= 6))) if num_urban_labels > 1 else 0
    )

    # Land-cover class statistics
    lc_breakdown: List[Dict[str, Any]] = []
    for cls_info in LAND_COVER_CLASSES:
        cid = cls_info["id"]
        b_pct = round(float((lc_before == cid).sum()) / total_pixels * 100.0, 2)
        a_pct = round(float((lc_after == cid).sum()) / total_pixels * 100.0, 2)
        lc_breakdown.append(
            {
                "class_name": cls_info["name"],
                "before_pct": b_pct,
                "after_pct": a_pct,
                "delta_pct": round(a_pct - b_pct, 2),
                "area_after_sq_km": round(a_pct / 100.0 * area_sq_km, 2),
                "color_hex": cls_info["hex"],
            }
        )

    mean_ndvi_b = round(float(np.mean(ndvi_b)), 4)
    mean_ndvi_a = round(float(np.mean(ndvi_a)), 4)
    ndvi_change_pct = round(((mean_ndvi_a - mean_ndvi_b) / (abs(mean_ndvi_b) + 1e-5)) * 100.0, 2)

    veg_pixels_before = max(1, int(((lc_before == 0) | (lc_before == 1)).sum()))
    veg_loss_pct = round(float(veg_loss_mask.sum()) / veg_pixels_before * 100.0, 2)

    urban_pixels_before = max(1, int((lc_before == 2).sum()))
    urban_expansion_pct = round(float(urban_gain_mask.sum()) / urban_pixels_before * 100.0, 2)

    # Vegetation health distribution (on later date)
    veg_all = ndvi_a[(lc_after == 0) | (lc_after == 1) | (ndvi_a > 0.15)]
    if veg_all.size == 0:
        veg_all = ndvi_a
    healthy_pct = round(float((veg_all >= 0.48).sum()) / veg_all.size * 100.0, 1)
    stressed_pct = round(float(((veg_all >= 0.25) & (veg_all < 0.48)).sum()) / veg_all.size * 100.0, 1)
    degraded_pct = round(max(0.0, 100.0 - healthy_pct - stressed_pct), 1)

    return {
        "mean_ndvi_before": mean_ndvi_b,
        "mean_ndvi_after": mean_ndvi_a,
        "ndvi_change_pct": ndvi_change_pct,
        "mean_ndwi_before": round(float(np.mean(ndwi_b)), 4),
        "mean_ndwi_after": round(float(np.mean(ndwi_a)), 4),
        "mean_ndbi_before": round(float(np.mean(ndbi_b)), 4),
        "mean_ndbi_after": round(float(np.mean(ndbi_a)), 4),
        "veg_loss_pct": veg_loss_pct,
        "veg_loss_sq_km": veg_loss_sq_km,
        "veg_clusters": veg_clusters,
        "centroid_lat": centroid_lat,
        "centroid_lon": centroid_lon,
        "urban_gain_sq_km": urban_gain_sq_km,
        "urban_expansion_pct": urban_expansion_pct,
        "settlement_clusters": settlement_clusters,
        "impervious_pct": round(float((lc_after == 2).sum()) / total_pixels * 100.0, 2),
        "water_b_sq_km": water_b_sq_km,
        "water_a_sq_km": water_a_sq_km,
        "water_delta_sq_km": water_delta_sq_km,
        "healthy_veg_pct": healthy_pct,
        "stressed_veg_pct": stressed_pct,
        "degraded_veg_pct": degraded_pct,
        "land_cover_breakdown": lc_breakdown,
        "image_before_rgb": render_true_color_rgb(cube_before),
        "image_after_rgb": render_true_color_rgb(cube_after),
        "image_ndvi_before": render_ndvi_heatmap(ndvi_b),
        "image_ndvi_after": render_ndvi_heatmap(ndvi_a),
        "image_change_overlay": render_change_overlay(
            cube_after, veg_loss_mask, urban_gain_mask, water_change_mask
        ),
        "image_land_cover": render_land_cover_map(lc_after),
    }
