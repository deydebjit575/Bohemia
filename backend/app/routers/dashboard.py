from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import (
    EnvironmentalAlert,
    EnvironmentalAnalysis,
    GeneratedReport,
    MonitoringLocation,
    RiskAssessment,
    SatelliteObservation,
)

router = APIRouter(prefix="/dashboard", tags=["Dashboard Overview"])


@router.get("/overview")
def get_dashboard_overview(db: Session = Depends(get_db)):
    locations = db.query(MonitoringLocation).all()
    analyses = db.query(EnvironmentalAnalysis).all()
    alerts = db.query(EnvironmentalAlert).all()
    risks = db.query(RiskAssessment).all()
    observations = db.query(SatelliteObservation).all()
    reports_count = db.query(GeneratedReport).count()

    active_alerts = [a for a in alerts if a.status == "active"]
    veg_changes = sum(1 for a in analyses if abs(a.ndvi_change_pct or 0) >= 2.0)
    urban_indicators = round(sum((a.urban_expansion_sq_km or 0.0) for a in analyses), 2)
    water_changes = round(sum(abs(a.water_change_sq_km or 0.0) for a in analyses), 2)
    high_risk_count = sum(1 for r in risks if r.overall_risk_level in ("High", "Critical"))

    return {
        "cards": {
            "monitored_locations": {
                "value": len(locations),
                "label": "Monitored Locations",
                "subtext": f"{sum(1 for l in locations if l.state == 'West Bengal')} in West Bengal, India",
                "data_category": "HISTORICAL DATA",
            },
            "vegetation_changes": {
                "value": veg_changes,
                "label": "Detected Vegetation Changes",
                "subtext": "Multi-date NDVI shift >= 2%",
                "data_category": "DEMONSTRATION DATA",
            },
            "urban_expansion_sq_km": {
                "value": urban_indicators,
                "label": "Urban Expansion Indicators (km²)",
                "subtext": "Cumulative NDBI impervious gain",
                "data_category": "DEMONSTRATION DATA",
            },
            "water_body_changes_sq_km": {
                "value": water_changes,
                "label": "Water Body Changes (km²)",
                "subtext": "Net NDWI surface water variance",
                "data_category": "DEMONSTRATION DATA",
            },
            "environmental_risk_alerts": {
                "value": len(active_alerts),
                "label": "Environmental Risk Alerts",
                "subtext": f"{high_risk_count} high-risk region assessment(s)",
                "data_category": "DEMONSTRATION DATA",
            },
        },
        "meta": {
            "total_satellite_scenes": len(observations),
            "total_reports_generated": reports_count,
            "last_updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "data_sources": [
                {"name": "Copernicus Sentinel-2 L2A (Earth Search STAC)", "status": "Connected", "category": "LIVE DATA"},
                {"name": "Open-Meteo Weather, Archive & Elevation", "status": "Connected", "category": "LIVE DATA"},
                {"name": "OpenStreetMap Nominatim Geocoder", "status": "Connected", "category": "LIVE DATA"},
                {"name": "NASA FIRMS Active Fire API", "status": "Key Optional", "category": "DEMONSTRATION DATA"},
            ],
        },
    }
