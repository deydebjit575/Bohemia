from datetime import date, datetime, timedelta, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import MonitoringLocation, SatelliteObservation
from ..services.external_apis import (
    fetch_nasa_firms_hotspots,
    fetch_weather_and_elevation,
    search_sentinel2_scenes,
)

router = APIRouter(prefix="/satellite", tags=["Satellite & Environmental Feeds"])


@router.get("/scenes")
async def get_sentinel_scenes(
    location_id: int = Query(...),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    max_cloud: float = Query(default=45.0, ge=0.0, le=100.0),
    db: Session = Depends(get_db),
):
    loc = db.query(MonitoringLocation).filter(MonitoringLocation.id == location_id).first()
    if not loc:
        raise HTTPException(status_code=404, detail="Monitoring location not found.")

    end_d = end_date or date.today()
    start_d = start_date or (end_d - timedelta(days=365))
    if start_d > end_d:
        raise HTTPException(status_code=400, detail="start_date must be before end_date.")

    scenes, warning = await search_sentinel2_scenes(loc.latitude, loc.longitude, start_d, end_d, max_cloud=max_cloud)

    # Persist newly discovered live STAC scene references
    if scenes and scenes[0]["data_category"] == "LIVE DATA":
        for s in scenes[:4]:
            exists = (
                db.query(SatelliteObservation)
                .filter(
                    SatelliteObservation.location_id == loc.id,
                    SatelliteObservation.scene_id == s["scene_id"],
                )
                .first()
            )
            if not exists:
                db.add(
                    SatelliteObservation(
                        location_id=loc.id,
                        scene_id=s["scene_id"],
                        satellite_name=s["satellite_name"],
                        provider=s["provider"],
                        acquisition_date=date.fromisoformat(s["acquisition_date"]),
                        cloud_cover_pct=s["cloud_cover_pct"],
                        spatial_resolution_m=s["spatial_resolution_m"],
                        bands_available=s["bands_available"],
                        bbox=s["bbox"],
                        preview_url=s["preview_url"],
                        stac_item_url=s["stac_item_url"],
                        data_category=s["data_category"],
                    )
                )
        db.commit()

    return {
        "location_id": loc.id,
        "location_name": loc.name,
        "scenes": scenes,
        "provenance": {
            "data_category": scenes[0]["data_category"] if scenes else "DEMONSTRATION DATA",
            "source_name": scenes[0]["provider"] if scenes else "Sentinel-2 STAC",
            "observation_date": scenes[0]["acquisition_date"] if scenes else end_d.isoformat(),
            "last_updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "spatial_resolution_m": 10.0,
            "missing_data_warning": warning,
        },
    }


@router.get("/weather")
async def get_location_weather(location_id: int = Query(...), db: Session = Depends(get_db)):
    loc = db.query(MonitoringLocation).filter(MonitoringLocation.id == location_id).first()
    if not loc:
        raise HTTPException(status_code=404, detail="Monitoring location not found.")
    weather = await fetch_weather_and_elevation(loc.latitude, loc.longitude, fallback_elevation=loc.elevation_m)
    if weather.get("elevation_m") and loc.elevation_m != weather["elevation_m"]:
        loc.elevation_m = weather["elevation_m"]
        db.commit()
    return weather


@router.get("/fire-hotspots")
async def get_fire_hotspots(location_id: int = Query(...), days: int = Query(default=7, ge=1, le=10), db: Session = Depends(get_db)):
    loc = db.query(MonitoringLocation).filter(MonitoringLocation.id == location_id).first()
    if not loc:
        raise HTTPException(status_code=404, detail="Monitoring location not found.")
    return await fetch_nasa_firms_hotspots(loc.latitude, loc.longitude, days=days)
