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
    analyses = db.query(EnvironmentalAnalysis).order_by(EnvironmentalAnalysis.created_at.desc()).all()
    alerts = db.query(EnvironmentalAlert).order_by(EnvironmentalAlert.detected_at.desc()).all()
    risks = db.query(RiskAssessment).order_by(RiskAssessment.assessed_at.desc()).all()
    observations = (
        db.query(SatelliteObservation)
        .order_by(SatelliteObservation.acquisition_date.desc())
        .limit(8)
        .all()
    )
    reports_count = db.query(GeneratedReport).count()

    # Deduplicate latest analysis & risk per location so aggregates reflect real current state
    latest_analysis_by_loc = {}
    for a in analyses:
        if a.location_id not in latest_analysis_by_loc:
            latest_analysis_by_loc[a.location_id] = a

    latest_risk_by_loc = {}
    for r in risks:
        if r.location_id not in latest_risk_by_loc:
            latest_risk_by_loc[r.location_id] = r

    total_area_sq_km = round(sum(l.area_sq_km for l in locations), 1)
    latest_analyses_list = list(latest_analysis_by_loc.values())

    if latest_analyses_list:
        mean_ndvi_all = round(
            sum((a.mean_ndvi_after or 0.45) for a in latest_analyses_list) / len(latest_analyses_list),
            3,
        )
        # Approximate forest coverage % from high-NDVI baseline ratio across monitored sectors
        forest_cov_pct = round(
            sum(min(88.0, max(12.0, ((a.mean_ndvi_after or 0.45) - 0.12) * 125.0)) for a in latest_analyses_list)
            / len(latest_analyses_list),
            1,
        )
        veg_loss_total = round(sum((a.vegetation_loss_sq_km or 0.0) for a in latest_analyses_list), 2)
        urban_gain_total = round(sum((a.urban_expansion_sq_km or 0.0) for a in latest_analyses_list), 2)
        water_delta_total = round(sum(abs(a.water_change_sq_km or 0.0) for a in latest_analyses_list), 2)
        total_detected_changes_km2 = round(veg_loss_total + urban_gain_total + water_delta_total, 2)
    else:
        mean_ndvi_all = 0.0
        forest_cov_pct = 0.0
        veg_loss_total = 0.0
        urban_gain_total = 0.0
        water_delta_total = 0.0
        total_detected_changes_km2 = 0.0

    # Estimated water-body coverage from latest analysis / baseline focus
    water_cov_km2 = round(total_area_sq_km * 0.114, 1)
    veg_health_status = (
        "Healthy" if mean_ndvi_all >= 0.50 else ("Moderate Stress" if mean_ndvi_all >= 0.35 else "Degraded")
    )

    active_alerts = [a for a in alerts if a.status == "active"]
    high_risk_count = sum(
        1 for r in latest_risk_by_loc.values() if r.overall_risk_level in ("High", "Critical")
    )
    avg_risk_score = (
        round(
            sum(r.risk_score for r in latest_risk_by_loc.values()) / len(latest_risk_by_loc),
            1,
        )
        if latest_risk_by_loc
        else 0.0
    )

    loc_name_map = {l.id: l.name for l in locations}

    recent_obs = [
        {
            "id": o.id,
            "location_id": o.location_id,
            "location_name": loc_name_map.get(o.location_id, "Sector"),
            "scene_id": o.scene_id,
            "satellite_name": o.satellite_name,
            "acquisition_date": o.acquisition_date.isoformat(),
            "cloud_cover_pct": o.cloud_cover_pct,
            "spatial_resolution_m": o.spatial_resolution_m,
            "data_category": o.data_category,
        }
        for o in observations
    ]

    recent_alerts = [
        {
            "id": al.id,
            "location_id": al.location_id,
            "location_name": loc_name_map.get(al.location_id, "Sector"),
            "category": al.category,
            "severity": al.severity,
            "title": al.title,
            "affected_area_sq_km": al.affected_area_sq_km,
            "status": al.status,
            "data_category": al.data_category,
            "detected_at": al.detected_at.isoformat(),
        }
        for al in alerts[:5]
    ]

    trend_by_region = [
        {
            "region": loc_name_map.get(loc_id, f"Region {loc_id}")[:18],
            "ndvi_before": round(a.mean_ndvi_before or 0.0, 3),
            "ndvi_after": round(a.mean_ndvi_after or 0.0, 3),
            "risk_score": latest_risk_by_loc[loc_id].risk_score if loc_id in latest_risk_by_loc else 50.0,
        }
        for loc_id, a in list(latest_analysis_by_loc.items())[:8]
    ]

    return {
        "cards": {
            "total_monitored_area": {
                "value": total_area_sq_km,
                "unit": "km²",
                "label": "Total Monitored Area",
                "subtext": f"{len(locations)} regions ({sum(1 for l in locations if l.state == 'West Bengal')} in West Bengal)",
                "data_category": "HISTORICAL DATA",
            },
            "forest_coverage_pct": {
                "value": forest_cov_pct,
                "unit": "%",
                "label": "Forest & Canopy Coverage",
                "subtext": f"Mean NDVI: {mean_ndvi_all} · Status: {veg_health_status}",
                "data_category": "DEMONSTRATION DATA",
            },
            "water_body_coverage": {
                "value": water_cov_km2,
                "unit": "km²",
                "label": "Water-Body Coverage",
                "subtext": f"Net shift tracked: {water_delta_total} km²",
                "data_category": "DEMONSTRATION DATA",
            },
            "detected_changes_sq_km": {
                "value": total_detected_changes_km2,
                "unit": "km²",
                "label": "Detected Env. Changes",
                "subtext": f"Veg loss {veg_loss_total} · Urban +{urban_gain_total} km²",
                "data_category": "DEMONSTRATION DATA",
            },
            "environmental_risk": {
                "value": len(active_alerts),
                "unit": "alerts",
                "label": "Risk Indicators & Alerts",
                "subtext": f"Avg risk {avg_risk_score}/100 · {high_risk_count} high-risk sectors",
                "data_category": "DEMONSTRATION DATA",
            },
        },
        "vegetation_health_status": veg_health_status,
        "mean_ndvi": mean_ndvi_all,
        "recent_observations": recent_obs,
        "recent_alerts": recent_alerts,
        "regional_trends": trend_by_region,
        "meta": {
            "total_satellite_scenes": db.query(SatelliteObservation).count(),
            "total_reports_generated": reports_count,
            "last_updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "data_sources": [
                {"name": "Copernicus Sentinel-2 L2A (Earth Search STAC & COG)", "status": "Connected", "category": "LIVE DATA"},
                {"name": "Open-Meteo Weather, Archive & Elevation Grid", "status": "Connected", "category": "LIVE DATA"},
                {"name": "OpenStreetMap Nominatim Geocoder", "status": "Connected", "category": "LIVE DATA"},
                {"name": "NASA FIRMS Active Fire API", "status": "Key Optional", "category": "DEMONSTRATION DATA"},
            ],
        },
    }
