from datetime import date, timedelta
from typing import Literal, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from ..database import get_db
from ..ml.raster_pipeline import generate_automated_layer
from ..models import MonitoringLocation
from ..services.external_apis import (
    bbox_around,
    fetch_elevation_grid,
    fetch_sentinel2_cog_cube,
    fetch_weather_and_elevation,
    search_sentinel2_scenes,
)

router = APIRouter(prefix="/layers", tags=["Automated Geospatial Layers"])


class LayerGenerateRequest(BaseModel):
    location_id: int
    layer_type: Literal["vegetation", "deforestation", "water", "urban", "flood"] = "vegetation"
    date_before: Optional[date] = None
    date_after: Optional[date] = None


@router.post("/generate")
async def generate_map_layer(payload: LayerGenerateRequest, db: Session = Depends(get_db)):
    """
    Execute the automated Sentinel-2 / DEM / ML raster & vector layer pipeline:
    Satellite Acquisition -> Preprocessing & Cloud Masking -> Alignment -> Indices ->
    Change Detection & ML -> RGBA Raster Overlay + Dynamic Legend + GeoJSON Hotspots.
    """
    loc = db.query(MonitoringLocation).filter(MonitoringLocation.id == payload.location_id).first()
    if not loc:
        raise HTTPException(status_code=404, detail="Monitoring location not found.")

    end_d = payload.date_after or (date.today() - timedelta(days=7))
    start_d = payload.date_before or (end_d - timedelta(days=365))
    if start_d >= end_d:
        raise HTTPException(status_code=400, detail="date_before must be strictly earlier than date_after.")

    bbox = bbox_around(loc.latitude, loc.longitude, 0.045)

    # Search cloud-filtered Sentinel-2 scenes around both dates
    scenes_b, _ = await search_sentinel2_scenes(
        loc.latitude, loc.longitude, start_d - timedelta(days=35), start_d + timedelta(days=25), max_cloud=35.0, limit=3
    )
    scenes_a, _ = await search_sentinel2_scenes(
        loc.latitude, loc.longitude, end_d - timedelta(days=35), end_d + timedelta(days=25), max_cloud=35.0, limit=3
    )

    scene_b = scenes_b[0] if scenes_b else {"scene_id": f"REF_{start_d}", "acquisition_date": start_d.isoformat()}
    scene_a = scenes_a[0] if scenes_a else {"scene_id": f"REF_{end_d}", "acquisition_date": end_d.isoformat()}

    # Attempt real COG extraction & spatial alignment via rasterio
    cube_b_live = await fetch_sentinel2_cog_cube(scene_b, bbox, target_size=128) if scene_b.get("asset_hrefs") else None
    cube_a_live = await fetch_sentinel2_cog_cube(scene_a, bbox, target_size=128) if scene_a.get("asset_hrefs") else None

    weather = await fetch_weather_and_elevation(
        loc.latitude, loc.longitude, fallback_elevation=loc.elevation_m or 15.0
    )
    dem_grid, dem_is_live = await fetch_elevation_grid(
        bbox, fallback_elev=weather.get("elevation_m") or loc.elevation_m or 15.0, grid_n=5, target_size=128
    )

    result = generate_automated_layer(
        location_name=loc.name,
        lat=loc.latitude,
        lon=loc.longitude,
        area_sq_km=loc.area_sq_km,
        primary_focus=loc.primary_focus,
        layer_type=payload.layer_type,
        date_before=start_d,
        date_after=end_d,
        bbox_wgs84=bbox,
        cube_before_live=cube_b_live,
        cube_after_live=cube_a_live,
        dem_grid=dem_grid,
        dem_is_live=dem_is_live,
        rainfall_90d_mm=weather.get("precipitation_90d_mm") or 220.0,
        scene_before_meta=scene_b,
        scene_after_meta=scene_a,
    )
    result["location_id"] = loc.id
    return result
