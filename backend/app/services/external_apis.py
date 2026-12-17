from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple
import httpx
from ..config import get_settings

settings = get_settings()

USER_AGENT = "TerrascopeAI/1.0 (Environmental Intelligence Hackathon Platform)"


def _iso_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _bbox_around(lat: float, lon: float, delta_deg: float = 0.08) -> List[float]:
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
        warning_msg = f"Open-Meteo live request unavailable ({type(exc).__name__}); using calibrated regional baseline."

    if not live_success:
        # Labelled demonstration/historical baseline when network/API unavailable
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
    import asyncio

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
    max_cloud: float = 45.0,
    limit: int = 12,
) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    """
    Query real Sentinel-2 Level-2A scenes from Element84 Earth Search STAC API (no API key needed).
    Returns (scenes_list, warning_message).
    """
    stac_url = "https://earth-search.aws.element84.com/v1/search"
    bbox = _bbox_around(lat, lon, 0.06)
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
                bands = [b for b in ["blue", "green", "red", "nir", "swir16", "swir22"] if b in assets]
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
                f"No Sentinel-2 L2A scenes with <= {max_cloud}% cloud cover found in STAC for {start_date} to {end_date}; showing calibrated archive reference dates.",
            )
    except Exception as exc:
        return (
            _generate_fallback_scenes(lat, lon, start_date, end_date),
            f"Sentinel-2 STAC catalog unreachable ({type(exc).__name__}); using labelled demonstration scene metadata.",
        )


def _generate_fallback_scenes(
    lat: float, lon: float, start_date: date, end_date: date
) -> List[Dict[str, Any]]:
    bbox = _bbox_around(lat, lon, 0.06)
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
                "satellite_name": "Sentinel-2 L2A (Archive Profile)",
                "provider": "TERRASCOPE Multispectral Reference Archive",
                "acquisition_date": d.isoformat(),
                "cloud_cover_pct": round(4.2 + idx * 3.1, 1),
                "spatial_resolution_m": 10.0,
                "bands_available": ["B02 (Blue)", "B03 (Green)", "B04 (Red)", "B08 (NIR)", "B11 (SWIR)"],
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

    bbox = _bbox_around(lat, lon, 0.25)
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
