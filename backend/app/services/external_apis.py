import asyncio
import hashlib
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
import cv2
import httpx
import numpy as np
from ..config import get_settings

settings = get_settings()

USER_AGENT = "TerrascopeAI/1.0 (Environmental Intelligence Platform)"
CUBE_CACHE_DIR = settings.ASSETS_CACHE_DIR / "cubes"
CUBE_CACHE_DIR.mkdir(parents=True, exist_ok=True)


def _iso_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def bbox_around(lat: float, lon: float, delta_deg: float = 0.045) -> List[float]:
    """Return [west, south, east, north] WGS84 bounding box."""
    return [
        round(lon - delta_deg, 5),
        round(lat - delta_deg, 5),
        round(lon + delta_deg, 5),
        round(lat + delta_deg, 5),
    ]


async def geocode_location(query: str, limit: int = 6) -> List[Dict[str, Any]]:
    """Search City, District, State, or coordinates via OpenStreetMap Nominatim."""
    url = "https://nominatim.openstreetmap.org/search"
    params = {
        "q": query,
        "format": "jsonv2",
        "addressdetails": 1,
        "limit": limit,
    }
    headers = {"User-Agent": USER_AGENT, "Accept-Language": "en"}
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get(url, params=params, headers=headers)
            resp.raise_for_status()
            items = resp.json()
            results = []
            for item in items:
                addr = item.get("address", {})
                bbox_raw = item.get("boundingbox")
                bbox = [float(x) for x in bbox_raw] if bbox_raw and len(bbox_raw) == 4 else None
                results.append(
                    {
                        "display_name": item.get("display_name", query),
                        "name": (
                            addr.get("city")
                            or addr.get("town")
                            or addr.get("village")
                            or addr.get("county")
                            or addr.get("state_district")
                            or item.get("name")
                            or query
                        ),
                        "district": addr.get("state_district") or addr.get("county"),
                        "state": addr.get("state"),
                        "country": addr.get("country", "India"),
                        "latitude": float(item["lat"]),
                        "longitude": float(item["lon"]),
                        "boundingbox": bbox,
                        "data_category": "LIVE DATA",
                        "source_name": "OpenStreetMap Nominatim Geocoder",
                    }
                )
            return results
    except Exception:
        return []


async def fetch_elevation_grid(
    bbox_wgs84: List[float], fallback_elev: float = 15.0, grid_n: int = 5, target_size: int = 128
) -> Tuple[np.ndarray, bool]:
    """
    Fetch a real 5x5 elevation grid from Open-Meteo Elevation API over [west, south, east, north]
    and interpolate cleanly to (target_size, target_size) meters for terrain slope & flood susceptibility.
    """
    west, south, east, north = bbox_wgs84
    lats = np.linspace(north, south, grid_n)  # top-to-bottom row order
    lons = np.linspace(west, east, grid_n)
    lat_pts, lon_pts = [], []
    for la in lats:
        for lo in lons:
            lat_pts.append(f"{la:.5f}")
            lon_pts.append(f"{lo:.5f}")

    try:
        async with httpx.AsyncClient(timeout=7.0) as client:
            resp = await client.get(
                "https://api.open-meteo.com/v1/elevation",
                params={"latitude": ",".join(lat_pts), "longitude": ",".join(lon_pts)},
            )
            resp.raise_for_status()
            elev_vals = resp.json().get("elevation", [])
            if len(elev_vals) == grid_n * grid_n:
                coarse = np.array(elev_vals, dtype=np.float32).reshape((grid_n, grid_n))
                dem = cv2.resize(coarse, (target_size, target_size), interpolation=cv2.INTER_CUBIC)
                return np.maximum(0.0, dem), True
    except Exception:
        pass

    # Deterministic flat terrain fallback if elevation API unreachable
    dem = np.full((target_size, target_size), max(0.5, float(fallback_elev)), dtype=np.float32)
    return dem, False


async def fetch_weather_and_elevation(
    lat: float, lon: float, fallback_elevation: Optional[float] = None
) -> Dict[str, Any]:
    """Fetch live weather, 90-day historical rainfall, and elevation from Open-Meteo."""
    now_str = _iso_now()
    end_d = date.today() - timedelta(days=1)
    start_d = end_d - timedelta(days=89)

    elevation_m = fallback_elevation if fallback_elevation is not None else 12.0
    temp_c = None
    humidity_pct = None
    precip_today = None
    wind_kmh = None
    rainfall_history: List[Dict[str, Any]] = []
    precip_30d_mm = 0.0
    precip_90d_mm = 0.0
    live_success = False
    warning_msg = None

    try:
        async with httpx.AsyncClient(timeout=9.0) as client:
            forecast_req = client.get(
                "https://api.open-meteo.com/v1/forecast",
                params={
                    "latitude": lat,
                    "longitude": lon,
                    "current": "temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m",
                    "daily": "precipitation_sum",
                    "timezone": "auto",
                    "forecast_days": 3,
                },
            )
            elev_req = client.get(
                "https://api.open-meteo.com/v1/elevation",
                params={"latitude": lat, "longitude": lon},
            )
            archive_req = client.get(
                "https://archive-api.open-meteo.com/v1/archive",
                params={
                    "latitude": lat,
                    "longitude": lon,
                    "start_date": start_d.isoformat(),
                    "end_date": end_d.isoformat(),
                    "daily": "precipitation_sum,temperature_2m_mean",
                    "timezone": "auto",
                },
            )
            f_resp, e_resp, a_resp = await _gather_safe(forecast_req, elev_req, archive_req)

            if e_resp and e_resp.status_code == 200:
                elev_list = e_resp.json().get("elevation", [])
                if elev_list:
                    elevation_m = round(float(elev_list[0]), 1)

            if f_resp and f_resp.status_code == 200:
                f_json = f_resp.json()
                curr = f_json.get("current", {})
                temp_c = curr.get("temperature_2m")
                humidity_pct = curr.get("relative_humidity_2m")
                precip_today = curr.get("precipitation")
                wind_kmh = curr.get("wind_speed_10m")
                live_success = True

            if a_resp and a_resp.status_code == 200:
                a_json = a_resp.json().get("daily", {})
                dates = a_json.get("time", [])
                rains = a_json.get("precipitation_sum", [])
                temps = a_json.get("temperature_2m_mean", [])
                for idx, d_str in enumerate(dates):
                    r_val = float(rains[idx]) if idx < len(rains) and rains[idx] is not None else 0.0
                    t_val = float(temps[idx]) if idx < len(temps) and temps[idx] is not None else None
                    rainfall_history.append(
                        {"date": d_str, "precipitation_mm": round(r_val, 2), "temp_mean_c": t_val}
                    )
                if rainfall_history:
                    precip_90d_mm = round(sum(x["precipitation_mm"] for x in rainfall_history), 1)
                    precip_30d_mm = round(sum(x["precipitation_mm"] for x in rainfall_history[-30:]), 1)
                    live_success = True
    except Exception as exc:
        warning_msg = f"Open-Meteo live request unavailable ({type(exc).__name__}); using labelled regional historical climate baseline."

    if not live_success:
        temp_c = 27.4
        humidity_pct = 74.0
        precip_today = 2.4
        wind_kmh = 11.2
        precip_30d_mm = 118.5
        precip_90d_mm = 412.0
        if not warning_msg:
            warning_msg = "Live Open-Meteo endpoint unreachable; displaying labelled historical climate baseline."
        for i in range(30):
            d_pt = date.today() - timedelta(days=30 - i)
            rainfall_history.append(
                {
                    "date": d_pt.isoformat(),
                    "precipitation_mm": round(2.5 + ((i * 7) % 14) * 0.6, 2),
                    "temp_mean_c": round(26.0 + (i % 5) * 0.4, 1),
                }
            )

    return {
        "temperature_c": temp_c,
        "humidity_pct": humidity_pct,
        "precipitation_mm_today": precip_today,
        "precipitation_30d_mm": precip_30d_mm,
        "precipitation_90d_mm": precip_90d_mm,
        "wind_speed_kmh": wind_kmh,
        "elevation_m": elevation_m,
        "rainfall_history": rainfall_history[-30:],
        "provenance": {
            "data_category": "LIVE DATA" if live_success else "DEMONSTRATION DATA",
            "source_name": "Open-Meteo Weather, Archive & Elevation API"
            if live_success
            else "TERRASCOPE Regional Climate Baseline (Fallback)",
            "observation_date": date.today().isoformat(),
            "last_updated": now_str,
            "spatial_resolution_m": 11000.0 if live_success else None,
            "missing_data_warning": warning_msg,
        },
    }


async def _gather_safe(*coros):
    results = []
    gathered = await asyncio.gather(*coros, return_exceptions=True)
    for item in gathered:
        if isinstance(item, Exception):
            results.append(None)
        else:
            results.append(item)
    return results


async def search_sentinel2_scenes(
    lat: float,
    lon: float,
    start_date: date,
    end_date: date,
    max_cloud: float = 40.0,
    limit: int = 12,
) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    """
    Query real Sentinel-2 Level-2A scenes from Element84 Earth Search STAC API (no API key needed),
    including direct Cloud-Optimized GeoTIFF (COG) hrefs for B02, B03, B04, B08 (NIR), B11 (SWIR), and SCL.
    """
    stac_url = "https://earth-search.aws.element84.com/v1/search"
    bbox = bbox_around(lat, lon, 0.045)
    payload = {
        "collections": ["sentinel-2-l2a"],
        "bbox": bbox,
        "datetime": f"{start_date.isoformat()}T00:00:00Z/{end_date.isoformat()}T23:59:59Z",
        "limit": limit,
        "query": {"eo:cloud_cover": {"lte": max_cloud}},
        "sortby": [{"field": "properties.datetime", "direction": "desc"}],
    }
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(stac_url, json=payload, headers={"User-Agent": USER_AGENT})
            resp.raise_for_status()
            data = resp.json()
            features = data.get("features", [])
            scenes: List[Dict[str, Any]] = []
            for feat in features:
                props = feat.get("properties", {})
                assets = feat.get("assets", {})
                dt_raw = props.get("datetime", "")[:10]
                bands = [b for b in ["blue", "green", "red", "nir", "swir16", "scl"] if b in assets]
                asset_hrefs = {
                    b: assets[b]["href"]
                    for b in ["blue", "green", "red", "nir", "swir16", "scl"]
                    if b in assets and "href" in assets[b]
                }
                preview_url = (
                    assets.get("thumbnail", {}).get("href")
                    or assets.get("rendered_preview", {}).get("href")
                )
                self_href = next(
                    (lnk.get("href") for lnk in feat.get("links", []) if lnk.get("rel") == "self"),
                    None,
                )
                scenes.append(
                    {
                        "scene_id": feat.get("id", "S2_SCENE"),
                        "satellite_name": f"Sentinel-2 {props.get('platform', 'L2A').upper()}",
                        "provider": "Copernicus / Element84 Earth Search STAC",
                        "acquisition_date": dt_raw,
                        "cloud_cover_pct": round(float(props.get("eo:cloud_cover", 0.0)), 2),
                        "spatial_resolution_m": 10.0,
                        "bands_available": bands or ["B02", "B03", "B04", "B08", "B11"],
                        "asset_hrefs": asset_hrefs,
                        "bbox": feat.get("bbox", bbox),
                        "preview_url": preview_url,
                        "stac_item_url": self_href,
                        "data_category": "LIVE DATA",
                    }
                )
            if scenes:
                return scenes, None
            return (
                _generate_fallback_scenes(lat, lon, start_date, end_date),
                f"No Sentinel-2 L2A scenes with <= {max_cloud}% cloud cover found in STAC for {start_date} to {end_date}; showing archive reference dates.",
            )
    except Exception as exc:
        return (
            _generate_fallback_scenes(lat, lon, start_date, end_date),
            f"Sentinel-2 STAC catalog unreachable ({type(exc).__name__}); using labelled demonstration scene metadata.",
        )


def _read_cog_band_to_wgs84(
    href: str, bbox_wgs84: List[float], target_size: int, is_categorical: bool = False
) -> np.ndarray:
    """Read and reproject a Sentinel-2 COG window directly to aligned WGS84 (target_size x target_size)."""
    import rasterio
    from rasterio.transform import from_bounds
    from rasterio.warp import Resampling, reproject

    west, south, east, north = bbox_wgs84
    dst_transform = from_bounds(west, south, east, north, target_size, target_size)
    dst_dtype = np.uint8 if is_categorical else np.float32
    dst_arr = np.zeros((target_size, target_size), dtype=dst_dtype)

    env_opts = {
        "GDAL_DISABLE_READDIR_ON_OPEN": "EMPTY_DIR",
        "CPL_VSIL_CURL_ALLOWED_EXTENSIONS": ".tif,.tiff",
        "GDAL_HTTP_TIMEOUT": "12",
        "GDAL_HTTP_CONNECTTIMEOUT": "8",
        "AWS_NO_SIGN_REQUEST": "YES",
    }
    with rasterio.Env(**env_opts):
        with rasterio.open(href) as src:
            reproject(
                source=rasterio.band(src, 1),
                destination=dst_arr,
                src_transform=src.transform,
                src_crs=src.crs,
                dst_transform=dst_transform,
                dst_crs="EPSG:4326",
                resampling=Resampling.nearest if is_categorical else Resampling.bilinear,
            )
    return dst_arr


def _fetch_cog_cube_sync(
    scene_id: str, asset_hrefs: Dict[str, str], bbox_wgs84: List[float], target_size: int = 128
) -> Optional[Dict[str, np.ndarray]]:
    """
    Synchronous COG band acquisition, spatial alignment, reflectance scaling, and SCL cloud masking.
    Caches aligned cubes to disk so multi-layer inspection is instant.
    """
    if not asset_hrefs or "red" not in asset_hrefs or "nir" not in asset_hrefs:
        return None

    cache_key = hashlib.sha256(
        f"{scene_id}_{bbox_wgs84}_{target_size}".encode()
    ).hexdigest()[:20]
    cache_path = CUBE_CACHE_DIR / f"{cache_key}.npz"
    if cache_path.exists():
        try:
            loaded = np.load(cache_path)
            return {k: loaded[k] for k in loaded.files}
        except Exception:
            pass

    try:
        red_raw = _read_cog_band_to_wgs84(asset_hrefs["red"], bbox_wgs84, target_size)
        nir_raw = _read_cog_band_to_wgs84(asset_hrefs["nir"], bbox_wgs84, target_size)
        green_raw = (
            _read_cog_band_to_wgs84(asset_hrefs["green"], bbox_wgs84, target_size)
            if "green" in asset_hrefs
            else red_raw * 1.05
        )
        blue_raw = (
            _read_cog_band_to_wgs84(asset_hrefs["blue"], bbox_wgs84, target_size)
            if "blue" in asset_hrefs
            else red_raw * 0.85
        )
        swir_raw = (
            _read_cog_band_to_wgs84(asset_hrefs["swir16"], bbox_wgs84, target_size)
            if "swir16" in asset_hrefs
            else (red_raw + nir_raw) * 0.5
        )
        scl = (
            _read_cog_band_to_wgs84(asset_hrefs["scl"], bbox_wgs84, target_size, is_categorical=True)
            if "scl" in asset_hrefs
            else np.full((target_size, target_size), 4, dtype=np.uint8)
        )

        # Sentinel-2 L2A PB04.00+ offset vs pre-2022 scaling: reflectance = DN / 10000
        # Check if median exceeds 1.0 (integer DN)
        scale = 10000.0 if np.nanmedian(nir_raw) > 2.0 else 1.0
        b02 = np.clip(blue_raw / scale, 0.0, 1.0).astype(np.float32)
        b03 = np.clip(green_raw / scale, 0.0, 1.0).astype(np.float32)
        b04 = np.clip(red_raw / scale, 0.0, 1.0).astype(np.float32)
        b08 = np.clip(nir_raw / scale, 0.0, 1.0).astype(np.float32)
        b11 = np.clip(swir_raw / scale, 0.0, 1.0).astype(np.float32)

        # SCL cloud/quality mask: 0=NoData, 1=Saturated, 3=CloudShadow, 8=CloudMed, 9=CloudHigh, 10=Cirrus
        invalid = np.isin(scl, [0, 1, 3, 8, 9, 10]) | ((b04 <= 0.0) & (b08 <= 0.0))
        valid_mask = (~invalid).astype(np.uint8)

        # Require at least 20% clear pixels to consider scene usable
        if float(valid_mask.mean()) < 0.20:
            return None

        cube = {
            "B02": b02,
            "B03": b03,
            "B04": b04,
            "B08": b08,
            "B11": b11,
            "SCL": scl,
            "VALID": valid_mask,
        }
        np.savez_compressed(cache_path, **cube)
        return cube
    except Exception:
        return None


async def fetch_sentinel2_cog_cube(
    scene: Dict[str, Any], bbox_wgs84: List[float], target_size: int = 128
) -> Optional[Dict[str, np.ndarray]]:
    """Asynchronously fetch & align real Sentinel-2 L2A COG bands with timeout protection."""
    hrefs = scene.get("asset_hrefs")
    if not hrefs:
        return None
    try:
        return await asyncio.wait_for(
            asyncio.to_thread(_fetch_cog_cube_sync, scene["scene_id"], hrefs, bbox_wgs84, target_size),
            timeout=16.0,
        )
    except Exception:
        return None


def _generate_fallback_scenes(
    lat: float, lon: float, start_date: date, end_date: date
) -> List[Dict[str, Any]]:
    bbox = bbox_around(lat, lon, 0.045)
    span = max(1, (end_date - start_date).days)
    dates = [
        start_date,
        start_date + timedelta(days=max(1, span // 3)),
        start_date + timedelta(days=max(2, (2 * span) // 3)),
        end_date,
    ]
    scenes = []
    for idx, d in enumerate(dates):
        scenes.append(
            {
                "scene_id": f"DEMO_S2A_MSIL2A_{d.strftime('%Y%m%d')}_{abs(int(lat*100))}_{abs(int(lon*100))}",
                "satellite_name": "Sentinel-2 L2A (Archive Reference)",
                "provider": "TERRASCOPE Multispectral Reference Archive",
                "acquisition_date": d.isoformat(),
                "cloud_cover_pct": round(4.2 + idx * 3.1, 1),
                "spatial_resolution_m": 10.0,
                "bands_available": ["B02 (Blue)", "B03 (Green)", "B04 (Red)", "B08 (NIR)", "B11 (SWIR)"],
                "asset_hrefs": {},
                "bbox": bbox,
                "preview_url": None,
                "stac_item_url": None,
                "data_category": "DEMONSTRATION DATA",
            }
        )
    return scenes


async def fetch_nasa_firms_hotspots(lat: float, lon: float, days: int = 7) -> Dict[str, Any]:
    """Query NASA FIRMS VIIRS/MODIS active fire hotspots if NASA_FIRMS_MAP_KEY is configured."""
    if not settings.NASA_FIRMS_MAP_KEY:
        return {
            "hotspot_count": 0,
            "hotspots": [],
            "data_category": "DEMONSTRATION DATA",
            "source_name": "NASA FIRMS (API Key Not Configured)",
            "warning": "Set NASA_FIRMS_MAP_KEY in .env to enable live VIIRS/MODIS active fire queries.",
        }

    bbox = bbox_around(lat, lon, 0.25)
    area_str = f"{bbox[0]},{bbox[1]},{bbox[2]},{bbox[3]}"
    url = f"https://firms.modaps.eosdis.nasa.gov/api/area/csv/{settings.NASA_FIRMS_MAP_KEY}/VIIRS_SNPP_NRT/{area_str}/{min(days, 10)}"
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get(url, headers={"User-Agent": USER_AGENT})
            resp.raise_for_status()
            lines = [ln.strip() for ln in resp.text.splitlines() if ln.strip()]
            if len(lines) <= 1:
                return {
                    "hotspot_count": 0,
                    "hotspots": [],
                    "data_category": "LIVE DATA",
                    "source_name": "NASA FIRMS VIIRS_SNPP_NRT",
                    "warning": None,
                }
            headers_row = lines[0].split(",")
            hotspots = []
            for row in lines[1:25]:
                vals = row.split(",")
                rec = dict(zip(headers_row, vals))
                hotspots.append(rec)
            return {
                "hotspot_count": len(lines) - 1,
                "hotspots": hotspots,
                "data_category": "LIVE DATA",
                "source_name": "NASA FIRMS VIIRS_SNPP_NRT",
                "warning": None,
            }
    except Exception as exc:
        return {
            "hotspot_count": 0,
            "hotspots": [],
            "data_category": "DEMONSTRATION DATA",
            "source_name": "NASA FIRMS (Connection Fallback)",
            "warning": f"NASA FIRMS query failed ({type(exc).__name__}).",
        }
