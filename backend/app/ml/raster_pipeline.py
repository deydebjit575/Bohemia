import base64
import io
from datetime import date
from typing import Any, Dict, List, Optional, Tuple
import cv2
import numpy as np
from PIL import Image
from .analytics_engine import _FLOOD_MODEL
from .spectral_engine import (
    classify_land_cover,
    compute_spectral_indices,
    synthesize_multispectral_cube,
)


def _encode_rgba_png_data_url(rgba: np.ndarray) -> str:
    img = Image.fromarray(rgba, mode="RGBA")
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:image/png;base64,{b64}"


def _extract_vector_hotspots(
    binary_mask: np.ndarray,
    bbox_wgs84: List[float],
    area_sq_km: float,
    label_prefix: str,
    severity: str,
    color_hex: str,
    max_features: int = 8,
) -> Dict[str, Any]:
    """
    Convert binary raster change/risk clusters into WGS84 GeoJSON polygons
    using OpenCV contours for interactive map clicking and regional stats.
    """
    h, w = binary_mask.shape
    west, south, east, north = bbox_wgs84
    total_pixels = float(h * w)
    km2_per_pixel = area_sq_km / total_pixels

    mask_u8 = binary_mask.astype(np.uint8)
    contours, _ = cv2.findContours(mask_u8, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    contours = sorted(contours, key=cv2.contourArea, reverse=True)

    features: List[Dict[str, Any]] = []
    for idx, cnt in enumerate(contours[:max_features]):
        px_area = float(cv2.contourArea(cnt))
        if px_area < 5.0:
            continue
        approx = cv2.approxPolyDP(cnt, 1.5, True)
        if len(approx) < 3:
            continue
        coords = []
        for pt in approx[:, 0, :]:
            px_x, px_y = float(pt[0]), float(pt[1])
            lon = west + (px_x / max(1.0, w - 1)) * (east - west)
            lat = north - (px_y / max(1.0, h - 1)) * (north - south)
            coords.append([round(lon, 5), round(lat, 5)])
        coords.append(coords[0])

        cluster_km2 = round(px_area * km2_per_pixel, 3)
        features.append(
            {
                "type": "Feature",
                "properties": {
                    "id": f"{label_prefix.lower().replace(' ', '-')}-{idx + 1}",
                    "name": f"{label_prefix} Cluster #{idx + 1}",
                    "area_sq_km": cluster_km2,
                    "severity": severity,
                    "color": color_hex,
                },
                "geometry": {"type": "Polygon", "coordinates": [coords]},
            }
        )

    return {"type": "FeatureCollection", "features": features}


def generate_automated_layer(
    location_name: str,
    lat: float,
    lon: float,
    area_sq_km: float,
    primary_focus: str,
    layer_type: str,
    date_before: date,
    date_after: date,
    bbox_wgs84: List[float],
    cube_before_live: Optional[Dict[str, np.ndarray]],
    cube_after_live: Optional[Dict[str, np.ndarray]],
    dem_grid: np.ndarray,
    dem_is_live: bool,
    rainfall_90d_mm: float,
    scene_before_meta: Dict[str, Any],
    scene_after_meta: Dict[str, Any],
) -> Dict[str, Any]:
    """
    Execute the end-to-end automated geospatial pipeline:
    1. Use real spatially-aligned Sentinel-2 L2A COG bands where available (or deterministic fallback).
    2. Apply cloud & data quality filtering (SCL mask).
    3. Compute multispectral indices (NDVI, NDWI, NDBI) & RandomForest land-cover.
    4. Render automatic RGBA raster layer + dynamic legend + GeoJSON hotspots + grounded explanation.
    """
    size = 128
    span_years = max(0.1, (date_after - date_before).days / 365.25)
    using_live_cogs = cube_before_live is not None and cube_after_live is not None

    if using_live_cogs:
        cube_b = cube_before_live
        cube_a = cube_after_live
        valid_b = cube_b.get("VALID", np.ones((size, size), dtype=np.uint8)).astype(bool)
        valid_a = cube_a.get("VALID", np.ones((size, size), dtype=np.uint8)).astype(bool)
        valid_mask = valid_b & valid_a
        data_category = "LIVE DATA"
        source_name = "Copernicus Sentinel-2 L2A (Element84 Earth Search COG)"
        missing_warning = None
    else:
        cube_b = synthesize_multispectral_cube(lat, lon, primary_focus, date_before, False, span_years, size=size)
        cube_a = synthesize_multispectral_cube(lat, lon, primary_focus, date_after, True, span_years, size=size)
        valid_mask = np.ones((size, size), dtype=bool)
        data_category = "DEMONSTRATION DATA"
        source_name = "TERRASCOPE Deterministic Multispectral Reference Profile"
        missing_warning = (
            "Live Sentinel-2 COG raster window unavailable or cloud-occluded for this pair; "
            "displaying calibrated deterministic reference layer labelled DEMONSTRATION DATA."
        )

    cloud_free_pct = round(float(valid_mask.mean()) * 100.0, 1)
    if float(valid_mask.mean()) < 0.05:
        valid_mask = np.ones((size, size), dtype=bool)

    idx_b = compute_spectral_indices(cube_b)
    idx_a = compute_spectral_indices(cube_a)
    lc_b = classify_land_cover(cube_b, idx_b)
    lc_a = classify_land_cover(cube_a, idx_a)

    ndvi_b, ndvi_a = idx_b["NDVI"], idx_a["NDVI"]
    ndwi_b, ndwi_a = idx_b["NDWI"], idx_a["NDWI"]
    ndbi_b, ndbi_a = idx_b["NDBI"], idx_a["NDBI"]

    total_valid = max(1, int(valid_mask.sum()))
    km2_per_pixel = area_sq_km / float(size * size)

    # Shared regional statistics
    mean_ndvi_b = round(float(np.mean(ndvi_b[valid_mask])), 4)
    mean_ndvi_a = round(float(np.mean(ndvi_a[valid_mask])), 4)
    min_ndvi_a = round(float(np.min(ndvi_a[valid_mask])), 4)
    max_ndvi_a = round(float(np.max(ndvi_a[valid_mask])), 4)
    ndvi_change_pct = round(((mean_ndvi_a - mean_ndvi_b) / (abs(mean_ndvi_b) + 1e-5)) * 100.0, 2)

    veg_cov_pct = round(float(((ndvi_a >= 0.25) & valid_mask).sum()) / total_valid * 100.0, 1)
    forest_cov_pct = round(float(((ndvi_a >= 0.50) & valid_mask).sum()) / total_valid * 100.0, 1)
    water_mask_b = (ndwi_b > 0.12) & valid_mask
    water_mask_a = (ndwi_a > 0.12) & valid_mask
    water_b_km2 = round(float(water_mask_b.sum()) * km2_per_pixel, 2)
    water_a_km2 = round(float(water_mask_a.sum()) * km2_per_pixel, 2)
    built_mask_b = ((lc_b == 2) | (ndbi_b > 0.04)) & (~water_mask_b) & valid_mask
    built_mask_a = ((lc_a == 2) | (ndbi_a > 0.04)) & (~water_mask_a) & valid_mask
    built_a_km2 = round(float(built_mask_a.sum()) * km2_per_pixel, 2)

    rgba = np.zeros((size, size, 4), dtype=np.uint8)
    legend: List[Dict[str, Any]] = []
    vectors: Dict[str, Any] = {"type": "FeatureCollection", "features": []}
    affected_area_km2 = 0.0
    risk_classification = "Low"
    explanation = ""
    analysis_label = ""
    disclaimer = None

    if layer_type == "vegetation":
        analysis_label = "Automated Vegetation Coverage (NDVI)"
        # Dark red <0.10, Orange 0.10-0.25, Yellow 0.25-0.42, Light green 0.42-0.62, Dark green >=0.62
        tiers = [
            ("Very Low Signal", "NDVI < 0.10", (139, 30, 30), "#8B1E1E", (ndvi_a < 0.10) & valid_mask),
            ("Low Vegetation", "0.10 – 0.25", (230, 126, 34), "#E67E22", (ndvi_a >= 0.10) & (ndvi_a < 0.25) & valid_mask),
            ("Moderate Vegetation", "0.25 – 0.42", (241, 196, 15), "#F1C40F", (ndvi_a >= 0.25) & (ndvi_a < 0.42) & valid_mask),
            ("Healthy Vegetation", "0.42 – 0.62", (117, 185, 137), "#75B989", (ndvi_a >= 0.42) & (ndvi_a < 0.62) & valid_mask),
            ("Dense High Canopy", "NDVI >= 0.62", (30, 107, 58), "#1E6B3A", (ndvi_a >= 0.62) & valid_mask),
        ]
        for lbl, rng_str, rgb, hex_c, msk in tiers:
            rgba[msk] = [rgb[0], rgb[1], rgb[2], 205]
            cnt = int(msk.sum())
            legend.append(
                {
                    "label": lbl,
                    "range": rng_str,
                    "color": hex_c,
                    "pct": round(cnt / total_valid * 100.0, 1),
                    "area_sq_km": round(cnt * km2_per_pixel, 2),
                }
            )
        low_mask = (ndvi_a < 0.25) & (~water_mask_a) & valid_mask
        affected_area_km2 = round(float(low_mask.sum()) * km2_per_pixel, 2)
        risk_classification = "High" if mean_ndvi_a < 0.30 else ("Moderate" if mean_ndvi_a < 0.48 else "Low")
        vectors = _extract_vector_hotspots(
            (ndvi_a >= 0.55) & valid_mask, bbox_wgs84, area_sq_km, "Dense Canopy", "Nominal", "#1E6B3A"
        )
        explanation = (
            f"Automated NDVI calculation (NIR B08 & Red B04) across {location_name} yields a mean NDVI of "
            f"{mean_ndvi_a:.3f} (range {min_ndvi_a:.2f} to {max_ndvi_a:.2f}). Dense and healthy vegetation covers "
            f"{forest_cov_pct}% of cloud-free pixels ({cloud_free_pct}% valid), reflecting a {ndvi_change_pct:+.1f}% "
            f"shift compared with {date_before.isoformat()}."
        )

    elif layer_type == "deforestation":
        analysis_label = "Automated Deforestation & Canopy Loss Detection"
        delta_ndvi = ndvi_a - ndvi_b
        delta_ndbi = ndbi_a - ndbi_b
        # Quality checks: exclude water, clouds, and pixels that were NOT vegetated before
        non_water = (~water_mask_b) & (~water_mask_a) & valid_mask
        prior_veg = (ndvi_b >= 0.35) & non_water

        sig_loss = prior_veg & (delta_ndvi <= -0.16)
        mod_decline = prior_veg & (delta_ndvi > -0.16) & (delta_ndvi <= -0.07)
        stable_gain = non_water & (~sig_loss) & (~mod_decline)

        rgba[stable_gain] = [117, 185, 137, 145]   # Green: Stable or increased
        rgba[mod_decline] = [242, 182, 93, 215]    # Orange: Moderate decline
        rgba[sig_loss] = [231, 111, 101, 235]      # Red: Significant loss

        tiers = [
            ("Significant Vegetation Loss", "ΔNDVI <= -0.16 (prior canopy)", "#E76F65", sig_loss),
            ("Moderate Vegetation Decline", "-0.16 < ΔNDVI <= -0.07", "#F2B65D", mod_decline),
            ("Stable / Increased Vegetation", "ΔNDVI > -0.07", "#75B989", stable_gain),
        ]
        for lbl, rng_str, hex_c, msk in tiers:
            cnt = int(msk.sum())
            legend.append(
                {
                    "label": lbl,
                    "range": rng_str,
                    "color": hex_c,
                    "pct": round(cnt / total_valid * 100.0, 1),
                    "area_sq_km": round(cnt * km2_per_pixel, 2),
                }
            )
        loss_km2 = round(float(sig_loss.sum()) * km2_per_pixel, 2)
        mod_km2 = round(float(mod_decline.sum()) * km2_per_pixel, 2)
        affected_area_km2 = round(loss_km2 + mod_km2, 2)
        risk_classification = "Critical" if loss_km2 >= 8.0 else ("High" if loss_km2 >= 2.5 else ("Moderate" if mod_km2 >= 3.0 else "Low"))
        vectors = _extract_vector_hotspots(
            sig_loss | mod_decline, bbox_wgs84, area_sq_km, "Vegetation Loss Candidate", risk_classification, "#E76F65"
        )
        urban_overlap_pct = round(
            float((sig_loss & (delta_ndbi > 0.08)).sum()) / max(1, int(sig_loss.sum())) * 100.0, 1
        )
        seasonal_gap = abs(date_after.month - date_before.month) >= 3
        explanation = (
            f"Vegetation decline detected across {affected_area_km2:.2f} km² in {location_name} "
            f"({loss_km2:.2f} km² significant loss, {mod_km2:.2f} km² moderate decline) between "
            f"{date_before.isoformat()} and {date_after.isoformat()}. Mean NDVI shifted from {mean_ndvi_b:.3f} to "
            f"{mean_ndvi_a:.3f}. "
            + (
                f"Approximately {urban_overlap_pct}% of loss pixels co-occur with rising NDBI built-up index. "
                if urban_overlap_pct > 15.0
                else ""
            )
            + (
                "Observation dates span different seasons; further land-cover and phenological verification is required to distinguish canopy clearing from seasonal variation or harvesting."
                if seasonal_gap
                else "Further high-resolution and field land-cover verification is recommended before confirming permanent deforestation."
            )
        )

    elif layer_type == "water":
        analysis_label = "Automated Water-Body Monitoring (NDWI)"
        persistent_water = water_mask_b & water_mask_a
        water_gain = (~water_mask_b) & water_mask_a
        water_loss = water_mask_b & (~water_mask_a)

        rgba[persistent_water] = [14, 116, 144, 210]  # Deep Cyan
        rgba[water_gain] = [32, 201, 195, 230]        # Electric Cyan
        rgba[water_loss] = [242, 182, 93, 225]        # Amber contraction

        for lbl, rng_str, hex_c, msk in [
            ("Persistent Water Body", "NDWI > 0.12 (both dates)", "#0E7490", persistent_water),
            ("Water Expansion", "Newly inundated / expanded", "#20C9C3", water_gain),
            ("Water Contraction", "Receded surface water", "#F2B65D", water_loss),
        ]:
            cnt = int(msk.sum())
            legend.append(
                {
                    "label": lbl,
                    "range": rng_str,
                    "color": hex_c,
                    "pct": round(cnt / total_valid * 100.0, 1),
                    "area_sq_km": round(cnt * km2_per_pixel, 2),
                }
            )
        net_delta = round(water_a_km2 - water_b_km2, 2)
        affected_area_km2 = round(float((water_gain | water_loss).sum()) * km2_per_pixel, 2)
        risk_classification = "High" if abs(net_delta) >= 4.0 else ("Moderate" if abs(net_delta) >= 1.2 else "Low")
        vectors = _extract_vector_hotspots(
            water_gain | water_loss, bbox_wgs84, area_sq_km, "Water Shift", risk_classification, "#20C9C3"
        )
        trend_word = "expanded" if net_delta > 0.15 else ("contracted" if net_delta < -0.15 else "remained stable")
        explanation = (
            f"NDWI water-body mapping indicates surface water in {location_name} {trend_word} from "
            f"{water_b_km2:.2f} km² ({date_before.isoformat()}) to {water_a_km2:.2f} km² ({date_after.isoformat()}, "
            f"net {net_delta:+.2f} km²). Observed changes may reflect seasonal hydrology, tidal dynamics, or shoreline modification."
        )

    elif layer_type == "urban":
        analysis_label = "Automated Urban Expansion Layer (NDBI + RF)"
        existing_urban = built_mask_b & built_mask_a
        new_urban = (~built_mask_b) & built_mask_a

        rgba[existing_urban] = [100, 116, 139, 175]   # Slate secondary
        rgba[new_urban] = [242, 182, 93, 235]         # Amber new development

        for lbl, rng_str, hex_c, msk in [
            ("Existing Built-Up", "Impervious in t1 & t2", "#64748B", existing_urban),
            ("Newly Developed Area", "NDBI/RF urban expansion", "#F2B65D", new_urban),
        ]:
            cnt = int(msk.sum())
            legend.append(
                {
                    "label": lbl,
                    "range": rng_str,
                    "color": hex_c,
                    "pct": round(cnt / total_valid * 100.0, 1),
                    "area_sq_km": round(cnt * km2_per_pixel, 2),
                }
            )
        new_km2 = round(float(new_urban.sum()) * km2_per_pixel, 2)
        affected_area_km2 = new_km2
        risk_classification = "High" if new_km2 >= 5.0 else ("Moderate" if new_km2 >= 1.5 else "Low")
        vectors = _extract_vector_hotspots(
            new_urban, bbox_wgs84, area_sq_km, "Urban Expansion", risk_classification, "#F2B65D"
        )
        explanation = (
            f"Built-up classification (NDBI & RandomForest) detected {built_a_km2:.2f} km² of total impervious surface "
            f"in {location_name}, including {new_km2:.2f} km² of newly developed area since {date_before.isoformat()}."
        )

    else:  # flood
        analysis_label = "Automated Flood Susceptibility Layer"
        # Terrain slope from DEM gradient
        gy, gx = np.gradient(dem_grid)
        slope_deg = np.degrees(np.arctan(np.sqrt(gx**2 + gy**2) / 90.0))
        # Distance transform from water pixels (0 at water, increases away from water)
        non_water_u8 = (~water_mask_a).astype(np.uint8)
        dist_px = cv2.distanceTransform(non_water_u8, cv2.DIST_L2, 3)
        water_prox_pct = np.clip(35.0 * np.exp(-dist_px / 14.0), 1.0, 35.0)
        imperv_local = np.where(built_mask_a, 75.0, 14.0)

        X_px = np.column_stack(
            [
                np.maximum(0.5, dem_grid.ravel()),
                np.full(size * size, max(0.0, rainfall_90d_mm), dtype=np.float32),
                imperv_local.ravel(),
                water_prox_pct.ravel(),
            ]
        )
        raw_scores = np.clip(_FLOOD_MODEL.predict(X_px), 5.0, 95.0).reshape((size, size))
        # Flat terrain (low slope) amplifies pooling susceptibility slightly
        slope_adj = np.where(slope_deg < 2.0, 4.0, -np.minimum(12.0, slope_deg * 0.8))
        suscept = np.clip(raw_scores + slope_adj, 5.0, 95.0)

        low_f = (suscept < 45.0) & valid_mask
        mod_f = (suscept >= 45.0) & (suscept < 70.0) & valid_mask
        high_f = (suscept >= 70.0) & valid_mask

        rgba[low_f] = [117, 185, 137, 155]
        rgba[mod_f] = [242, 182, 93, 200]
        rgba[high_f] = [231, 111, 101, 225]

        for lbl, rng_str, hex_c, msk in [
            ("High Susceptibility", "Score >= 70 / 100", "#E76F65", high_f),
            ("Moderate Susceptibility", "45 – 69 / 100", "#F2B65D", mod_f),
            ("Low Susceptibility", "Score < 45 / 100", "#75B989", low_f),
        ]:
            cnt = int(msk.sum())
            legend.append(
                {
                    "label": lbl,
                    "range": rng_str,
                    "color": hex_c,
                    "pct": round(cnt / total_valid * 100.0, 1),
                    "area_sq_km": round(cnt * km2_per_pixel, 2),
                }
            )
        mean_score = round(float(np.mean(suscept[valid_mask])), 1)
        affected_area_km2 = round(float(high_f.sum()) * km2_per_pixel, 2)
        risk_classification = "High" if mean_score >= 68.0 else ("Moderate" if mean_score >= 45.0 else "Low")
        vectors = _extract_vector_hotspots(
            high_f, bbox_wgs84, area_sq_km, "High Flood Susceptibility", risk_classification, "#E76F65"
        )
        disclaimer = (
            "Flood susceptibility estimates geographical predisposition from elevation, slope, drainage proximity, "
            "and 90-day rainfall; it is NOT real-time active floodwater detection."
        )
        explanation = (
            f"Terrain & hydrological modeling for {location_name} estimates a mean flood susceptibility index of "
            f"{mean_score}/100 ({risk_classification}), driven by {float(np.mean(dem_grid)):.1f} m mean elevation, "
            f"{rainfall_90d_mm:.1f} mm 90-day rainfall, and {affected_area_km2:.2f} km² of high-susceptibility low-lying terrain."
        )

    west, south, east, north = bbox_wgs84
    return {
        "location_name": location_name,
        "layer_type": layer_type,
        "analysis_label": analysis_label,
        "bounds": [[south, west], [north, east]],
        "raster_data_url": _encode_rgba_png_data_url(rgba),
        "legend": legend,
        "vector_features": vectors,
        "statistics": {
            "vegetation_coverage_pct": veg_cov_pct,
            "forest_coverage_pct": forest_cov_pct,
            "mean_ndvi_before": mean_ndvi_b,
            "mean_ndvi_after": mean_ndvi_a,
            "min_ndvi_after": min_ndvi_a,
            "max_ndvi_after": max_ndvi_a,
            "ndvi_change_pct": ndvi_change_pct,
            "water_area_before_sq_km": water_b_km2,
            "water_area_after_sq_km": water_a_km2,
            "built_up_sq_km": built_a_km2,
            "affected_area_sq_km": affected_area_km2,
            "cloud_free_pct": cloud_free_pct,
            "mean_elevation_m": round(float(np.mean(dem_grid)), 1),
            "rainfall_90d_mm": round(rainfall_90d_mm, 1),
            "risk_classification": risk_classification,
        },
        "explanation": explanation,
        "disclaimer": disclaimer,
        "provenance": {
            "data_category": data_category,
            "source_name": source_name,
            "scene_before_id": scene_before_meta.get("scene_id"),
            "scene_after_id": scene_after_meta.get("scene_id"),
            "date_before": scene_before_meta.get("acquisition_date") or date_before.isoformat(),
            "date_after": scene_after_meta.get("acquisition_date") or date_after.isoformat(),
            "spatial_resolution_m": 10.0,
            "cloud_cover_pct": scene_after_meta.get("cloud_cover_pct"),
            "dem_source": "Open-Meteo Elevation Grid (LIVE)" if dem_is_live else "Regional Elevation Baseline",
            "missing_data_warning": missing_warning,
        },
    }
