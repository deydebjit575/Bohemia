from datetime import date, datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..ml.analytics_engine import build_ndvi_timeseries, compute_predictive_risk
from ..models import EnvironmentalAnalysis, MonitoringLocation, RiskAssessment
from ..schemas import PredictiveRiskResponse
from ..services.external_apis import fetch_weather_and_elevation

router = APIRouter(prefix="/risk", tags=["Predictive Risk & Flood Susceptibility"])


@router.get("/{location_id}", response_model=PredictiveRiskResponse)
async def get_predictive_risk(location_id: int, db: Session = Depends(get_db)):
    loc = db.query(MonitoringLocation).filter(MonitoringLocation.id == location_id).first()
    if not loc:
        raise HTTPException(status_code=404, detail="Monitoring location not found.")

    latest_analysis = (
        db.query(EnvironmentalAnalysis)
        .filter(EnvironmentalAnalysis.location_id == loc.id)
        .order_by(EnvironmentalAnalysis.created_at.desc())
        .first()
    )
    weather = await fetch_weather_and_elevation(
        loc.latitude, loc.longitude, fallback_elevation=loc.elevation_m or 15.0
    )

    ndvi_b = latest_analysis.mean_ndvi_before if latest_analysis and latest_analysis.mean_ndvi_before else 0.54
    ndvi_a = latest_analysis.mean_ndvi_after if latest_analysis and latest_analysis.mean_ndvi_after else 0.49
    d_b = latest_analysis.date_before if latest_analysis else (date.today() - timedelta(days=365))
    d_a = latest_analysis.date_after if latest_analysis else (date.today() - timedelta(days=10))
    ts = build_ndvi_timeseries(ndvi_b, ndvi_a, d_b, d_a)

    impervious_pct = 28.0 if "Urban" in loc.primary_focus else 12.0
    water_pct = 18.0 if ("Water" in loc.primary_focus or "Flood" in loc.primary_focus) else 7.0

    pred = compute_predictive_risk(
        location_name=loc.name,
        primary_focus=loc.primary_focus,
        elevation_m=weather.get("elevation_m") or loc.elevation_m or 15.0,
        area_sq_km=loc.area_sq_km,
        rainfall_90d_mm=weather.get("precipitation_90d_mm") or 240.0,
        latest_ndvi=ndvi_a,
        ndvi_series=ts,
        impervious_pct=impervious_pct,
        water_pct=water_pct,
    )

    # Persist latest risk snapshot
    db.add(
        RiskAssessment(
            location_id=loc.id,
            overall_risk_level=pred["overall_risk_level"],
            risk_score=pred["risk_score"],
            deforestation_risk=pred["deforestation_risk"],
            urban_pressure_risk=pred["urban_pressure_risk"],
            water_stress_risk=pred["water_stress_risk"],
            flood_susceptibility_level=pred["flood_susceptibility_level"],
            flood_susceptibility_score=pred["flood_susceptibility_score"],
            historical_trend_slope=pred["historical_trend_slope"],
            model_confidence=pred["model_confidence"],
            supporting_indicators=pred["supporting_indicators"],
            limitations=pred["limitations"],
            data_category=weather["provenance"]["data_category"],
        )
    )
    db.commit()

    return PredictiveRiskResponse(
        location_id=loc.id,
        **pred,
        provenance={
            "data_category": weather["provenance"]["data_category"],
            "source_name": "Scikit-learn Predictive Engine + Open-Meteo Elevation & Rainfall",
            "observation_date": date.today().isoformat(),
            "last_updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "spatial_resolution_m": 10.0,
            "missing_data_warning": weather["provenance"].get("missing_data_warning"),
        },
    )
