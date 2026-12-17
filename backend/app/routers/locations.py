import re
from typing import List
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import EnvironmentalAnalysis, MonitoringLocation, RiskAssessment
from ..schemas import GeocodeResult, LocationCreateCustom, LocationResponse
from ..services.external_apis import fetch_weather_and_elevation, geocode_location

router = APIRouter(prefix="/locations", tags=["Locations"])


def _enrich_location(loc: MonitoringLocation, db: Session) -> LocationResponse:
    latest_risk = (
        db.query(RiskAssessment)
        .filter(RiskAssessment.location_id == loc.id)
        .order_by(RiskAssessment.assessed_at.desc())
        .first()
    )
    latest_analysis = (
        db.query(EnvironmentalAnalysis)
        .filter(EnvironmentalAnalysis.location_id == loc.id)
        .order_by(EnvironmentalAnalysis.created_at.desc())
        .first()
    )
    return LocationResponse(
        id=loc.id,
        slug=loc.slug,
        name=loc.name,
        district=loc.district,
        state=loc.state,
        country=loc.country,
        region_type=loc.region_type,
        latitude=loc.latitude,
        longitude=loc.longitude,
        boundary_geojson=loc.boundary_geojson,
        area_sq_km=loc.area_sq_km,
        elevation_m=loc.elevation_m,
        primary_focus=loc.primary_focus,
        description=loc.description,
        data_category=loc.data_category,
        latest_risk_level=latest_risk.overall_risk_level if latest_risk else "Moderate",
        latest_ndvi=latest_analysis.mean_ndvi_after if latest_analysis else None,
    )


@router.get("", response_model=List[LocationResponse])
def list_locations(
    state: str = Query(default=""),
    q: str = Query(default=""),
    db: Session = Depends(get_db),
):
    query = db.query(MonitoringLocation)
    if state:
        query = query.filter(MonitoringLocation.state.ilike(f"%{state}%"))
    if q:
        like_q = f"%{q}%"
        query = query.filter(
            (MonitoringLocation.name.ilike(like_q))
            | (MonitoringLocation.district.ilike(like_q))
            | (MonitoringLocation.state.ilike(like_q))
        )
    items = query.order_by(MonitoringLocation.id.asc()).all()
    return [_enrich_location(loc, db) for loc in items]


@router.get("/search", response_model=List[GeocodeResult])
async def search_geographical_place(q: str = Query(..., min_length=2), db: Session = Depends(get_db)):
    # Support direct lat,lon input e.g. "22.57, 88.36"
    coord_match = re.match(r"^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$", q)
    if coord_match:
        lat = float(coord_match.group(1))
        lon = float(coord_match.group(2))
        if -90 <= lat <= 90 and -180 <= lon <= 180:
            return [
                GeocodeResult(
                    display_name=f"Coordinates ({lat:.4f}, {lon:.4f})",
                    name=f"Sector {lat:.3f}°N, {lon:.3f}°E",
                    district="Custom Coordinate Sector",
                    state="India",
                    country="India",
                    latitude=lat,
                    longitude=lon,
                    data_category="LIVE DATA",
                    source_name="Coordinate Parser",
                )
            ]

    live_results = await geocode_location(q, limit=6)
    if live_results:
        return [GeocodeResult(**item) for item in live_results]

    # Fallback: match against seeded monitoring regions
    like_q = f"%{q}%"
    local = (
        db.query(MonitoringLocation)
        .filter(
            (MonitoringLocation.name.ilike(like_q))
            | (MonitoringLocation.district.ilike(like_q))
            | (MonitoringLocation.state.ilike(like_q))
        )
        .all()
    )
    return [
        GeocodeResult(
            display_name=f"{loc.name}, {loc.district or ''}, {loc.state or ''}, {loc.country}",
            name=loc.name,
            district=loc.district,
            state=loc.state,
            country=loc.country,
            latitude=loc.latitude,
            longitude=loc.longitude,
            data_category="DEMONSTRATION DATA",
            source_name="TERRASCOPE Local Region Index (Offline Fallback)",
        )
        for loc in local
    ]


@router.post("/custom", response_model=LocationResponse)
async def create_or_select_custom_location(payload: LocationCreateCustom, db: Session = Depends(get_db)):
    slug_base = re.sub(r"[^a-z0-9]+", "-", payload.name.lower()).strip("-")[:48] or "custom-sector"
    slug = f"{slug_base}-{abs(int(payload.latitude * 100))}-{abs(int(payload.longitude * 100))}"
    existing = db.query(MonitoringLocation).filter(MonitoringLocation.slug == slug).first()
    if existing:
        return _enrich_location(existing, db)

    weather = await fetch_weather_and_elevation(payload.latitude, payload.longitude, fallback_elevation=25.0)
    half_deg = 0.04
    boundary = {
        "type": "Polygon",
        "coordinates": [
            [
                [round(payload.longitude - half_deg, 5), round(payload.latitude - half_deg, 5)],
                [round(payload.longitude + half_deg, 5), round(payload.latitude - half_deg, 5)],
                [round(payload.longitude + half_deg, 5), round(payload.latitude + half_deg, 5)],
                [round(payload.longitude - half_deg, 5), round(payload.latitude + half_deg, 5)],
                [round(payload.longitude - half_deg, 5), round(payload.latitude - half_deg, 5)],
            ]
        ],
    }
    loc = MonitoringLocation(
        slug=slug,
        name=payload.name,
        district=payload.district or "Custom Area",
        state=payload.state or "India",
        country=payload.country,
        region_type="User-Selected Monitoring Zone",
        latitude=payload.latitude,
        longitude=payload.longitude,
        boundary_geojson=boundary,
        area_sq_km=payload.area_sq_km,
        elevation_m=weather.get("elevation_m", 25.0),
        primary_focus=payload.primary_focus,
        description=f"User-defined geospatial monitoring zone centered at {payload.latitude:.4f}, {payload.longitude:.4f}.",
        data_category=weather["provenance"]["data_category"],
    )
    db.add(loc)
    db.commit()
    db.refresh(loc)
    return _enrich_location(loc, db)


@router.get("/{location_id}", response_model=LocationResponse)
def get_location(location_id: int, db: Session = Depends(get_db)):
    loc = db.query(MonitoringLocation).filter(MonitoringLocation.id == location_id).first()
    if not loc:
        raise HTTPException(status_code=404, detail="Monitoring location not found.")
    return _enrich_location(loc, db)
