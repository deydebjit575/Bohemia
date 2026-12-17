from datetime import date, datetime, timedelta, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..auth import get_current_user_optional
from ..database import get_db
from ..ml.analytics_engine import (
    build_explainable_ai,
    build_ndvi_timeseries,
    classify_severity,
    compute_flood_susceptibility,
    compute_predictive_risk,
)
from ..ml.spectral_engine import process_change_detection
from ..models import (
    EnvironmentalAlert,
    EnvironmentalAnalysis,
    MonitoringLocation,
    RiskAssessment,
    User,
)
from ..routers.locations import _enrich_location
from ..schemas import ChangeAnalysisRequest, ChangeAnalysisResponse
from ..services.external_apis import (
    bbox_around,
    fetch_nasa_firms_hotspots,
    fetch_sentinel2_cog_cube,
    fetch_weather_and_elevation,
    search_sentinel2_scenes,
)

router = APIRouter(prefix="/analysis", tags=["Satellite Image & Change Analysis"])


async def execute_full_analysis(
    loc: MonitoringLocation,
    date_before: date,
    date_after: date,
    db: Session,
    scene_before_id: Optional[str] = None,
    scene_after_id: Optional[str] = None,
    user: Optional[User] = None,
) -> ChangeAnalysisResponse:
    # 1. Fetch external satellite metadata, weather/elevation, and fire hotspots
    weather = await fetch_weather_and_elevation(
        loc.latitude, loc.longitude, fallback_elevation=loc.elevation_m or 15.0
    )
    fire_info = await fetch_nasa_firms_hotspots(loc.latitude, loc.longitude, days=7)

    scenes_b, warn_b = await search_sentinel2_scenes(
        loc.latitude, loc.longitude, date_before - timedelta(days=20), date_before + timedelta(days=20), max_cloud=50.0, limit=3
    )
    scenes_a, warn_a = await search_sentinel2_scenes(
        loc.latitude, loc.longitude, date_after - timedelta(days=20), date_after + timedelta(days=20), max_cloud=50.0, limit=3
    )

    resolved_scene_b = scene_before_id or (scenes_b[0]["scene_id"] if scenes_b else f"S2_REF_{date_before.strftime('%Y%m%d')}")
    resolved_scene_a = scene_after_id or (scenes_a[0]["scene_id"] if scenes_a else f"S2_REF_{date_after.strftime('%Y%m%d')}")

    bbox = bbox_around(loc.latitude, loc.longitude, 0.045)
    cube_b_live = (
        await fetch_sentinel2_cog_cube(scenes_b[0], bbox, target_size=128)
        if scenes_b and scenes_b[0].get("asset_hrefs")
        else None
    )
    cube_a_live = (
        await fetch_sentinel2_cog_cube(scenes_a[0], bbox, target_size=128)
        if scenes_a and scenes_a[0].get("asset_hrefs")
        else None
    )

    # 2. Multispectral image processing (B02, B03, B04, B08 NIR, B11 SWIR)
    spectral = process_change_detection(
        lat=loc.latitude,
        lon=loc.longitude,
        area_sq_km=loc.area_sq_km,
        primary_focus=loc.primary_focus,
        date_before=date_before,
        date_after=date_after,
        cube_before_live=cube_b_live,
        cube_after_live=cube_a_live,
    )

    # 3. Module 4: Flood Susceptibility (GradientBoosting model + Open-Meteo Elevation & Rainfall)
    water_pct = round((spectral["water_a_sq_km"] / max(1.0, loc.area_sq_km)) * 100.0, 2)
    flood = compute_flood_susceptibility(
        elevation_m=weather.get("elevation_m") or loc.elevation_m or 15.0,
        rainfall_90d_mm=weather.get("precipitation_90d_mm") or 220.0,
        impervious_pct=spectral["impervious_pct"],
        water_area_pct=water_pct,
    )

    severity = classify_severity(spectral["veg_loss_pct"], spectral["veg_loss_sq_km"])

    # 4. Explainable AI ("WHY DID THIS CHANGE?")
    xai = build_explainable_ai(
        location_name=loc.name,
        date_before=date_before,
        date_after=date_after,
        spectral=spectral,
        flood=flood,
        weather=weather,
        fire_info=fire_info,
    )

    ndvi_ts = build_ndvi_timeseries(
        spectral["mean_ndvi_before"], spectral["mean_ndvi_after"], date_before, date_after
    )

    # Confidence balances spectral clarity + weather data availability
    has_live_weather = weather["provenance"]["data_category"] == "LIVE DATA"
    has_live_stac = bool(scenes_a and scenes_a[0]["data_category"] == "LIVE DATA")
    confidence = round(0.77 + (0.05 if has_live_weather else 0.0) + (0.05 if has_live_stac else 0.0), 2)

    # Water trend classification
    w_delta = spectral["water_delta_sq_km"]
    if w_delta <= -0.35:
        water_status = "Water Reduction Detected"
    elif w_delta >= 0.35:
        water_status = "Water Expansion Detected"
    else:
        water_status = "Seasonal Equilibrium"
    water_change_pct = round(
        (w_delta / max(0.1, spectral["water_b_sq_km"])) * 100.0, 2
    )

    # Determine dominant land-use conversion label
    dominant_conv = "Vegetated / Open Land -> Built-Up" if spectral["urban_gain_sq_km"] >= 0.3 else "Minimal Urban Conversion"

    # 5. Persist Analysis and updated RiskAssessment
    using_live_cogs = cube_b_live is not None and cube_a_live is not None
    data_cat = "LIVE DATA" if using_live_cogs else "DEMONSTRATION DATA"
    warning_parts = []
    if not using_live_cogs:
        warning_parts.append(
            "Live Sentinel-2 COG raster window unavailable or cloud-occluded for this pair; "
            "using calibrated deterministic reference profiles (labelled DEMONSTRATION DATA)."
        )
    if warn_a:
        warning_parts.append(warn_a)

    db_analysis = EnvironmentalAnalysis(
        location_id=loc.id,
        user_id=user.id if user else None,
        date_before=date_before,
        date_after=date_after,
        analysis_type="5-Module Satellite Change Detection",
        mean_ndvi_before=spectral["mean_ndvi_before"],
        mean_ndvi_after=spectral["mean_ndvi_after"],
        ndvi_change_pct=spectral["ndvi_change_pct"],
        vegetation_loss_sq_km=spectral["veg_loss_sq_km"],
        urban_expansion_sq_km=spectral["urban_gain_sq_km"],
        water_change_sq_km=spectral["water_delta_sq_km"],
        affected_area_sq_km=round(spectral["veg_loss_sq_km"] + spectral["urban_gain_sq_km"], 2),
        severity=severity,
        confidence_score=confidence,
        land_cover_breakdown=spectral["land_cover_breakdown"],
        explanation_summary=xai["narrative"],
        explanation_facts=xai["detected_facts"],
        possible_causes=xai["possible_causes"],
        data_category=data_cat,
        spatial_resolution_m=10.0,
    )
    db.add(db_analysis)

    # Update predictive risk record
    risk_out = compute_predictive_risk(
        location_name=loc.name,
        primary_focus=loc.primary_focus,
        elevation_m=flood["elevation_m"],
        area_sq_km=loc.area_sq_km,
        rainfall_90d_mm=flood["rainfall_90d_mm"],
        latest_ndvi=spectral["mean_ndvi_after"],
        ndvi_series=ndvi_ts,
        impervious_pct=spectral["impervious_pct"],
        water_pct=water_pct,
    )
    db.add(
        RiskAssessment(
            location_id=loc.id,
            overall_risk_level=risk_out["overall_risk_level"],
            risk_score=risk_out["risk_score"],
            deforestation_risk=risk_out["deforestation_risk"],
            urban_pressure_risk=risk_out["urban_pressure_risk"],
            water_stress_risk=risk_out["water_stress_risk"],
            flood_susceptibility_level=risk_out["flood_susceptibility_level"],
            flood_susceptibility_score=risk_out["flood_susceptibility_score"],
            historical_trend_slope=risk_out["historical_trend_slope"],
            model_confidence=risk_out["model_confidence"],
            supporting_indicators=risk_out["supporting_indicators"],
            limitations=risk_out["limitations"],
            data_category=data_cat,
        )
    )

    # Generate an alert if High/Critical deforestation or high urban sprawl detected
    if severity in ("High", "Critical"):
        db.add(
            EnvironmentalAlert(
                location_id=loc.id,
                category="Deforestation Alerts",
                severity=severity,
                title=f"{severity} Vegetation Loss Detected in {loc.name}",
                description=f"Change analysis ({date_before} to {date_after}) identified {spectral['veg_loss_sq_km']} km² of vegetation loss across {spectral['veg_clusters']} cluster(s).",
                affected_area_sq_km=spectral["veg_loss_sq_km"],
                latitude=spectral["centroid_lat"],
                longitude=spectral["centroid_lon"],
                confidence_score=confidence,
                status="active",
                data_category=data_cat,
                source_name="TERRASCOPE Satellite Change Engine",
            )
        )

    db.commit()
    db.refresh(db_analysis)

    loc_resp = _enrich_location(loc, db)
    return ChangeAnalysisResponse(
        analysis_id=db_analysis.id,
        location=loc_resp,
        date_before=date_before.isoformat(),
        date_after=date_after.isoformat(),
        scene_before_id=resolved_scene_b,
        scene_after_id=resolved_scene_a,
        provenance={
            "data_category": data_cat,
            "source_name": "Sentinel-2 L2A STAC + Open-Meteo + TERRASCOPE Multispectral Pipeline",
            "observation_date": date_after.isoformat(),
            "last_updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "spatial_resolution_m": 10.0,
            "missing_data_warning": " ".join(warning_parts),
        },
        image_before_rgb=spectral["image_before_rgb"],
        image_after_rgb=spectral["image_after_rgb"],
        image_ndvi_before=spectral["image_ndvi_before"],
        image_ndvi_after=spectral["image_ndvi_after"],
        image_change_overlay=spectral["image_change_overlay"],
        image_land_cover=spectral["image_land_cover"],
        deforestation={
            "vegetation_loss_pct": spectral["veg_loss_pct"],
            "affected_area_sq_km": spectral["veg_loss_sq_km"],
            "affected_hectares": round(spectral["veg_loss_sq_km"] * 100.0, 1),
            "centroid_lat": spectral["centroid_lat"],
            "centroid_lon": spectral["centroid_lon"],
            "severity": severity,
            "confidence_score": confidence,
            "hotspot_clusters": spectral["veg_clusters"],
        },
        urban_expansion={
            "newly_built_up_sq_km": spectral["urban_gain_sq_km"],
            "expansion_rate_pct": spectral["urban_expansion_pct"],
            "settlement_clusters": spectral["settlement_clusters"],
            "dominant_conversion": dominant_conv,
            "mean_ndbi_before": spectral["mean_ndbi_before"],
            "mean_ndbi_after": spectral["mean_ndbi_after"],
        },
        water_body={
            "water_area_before_sq_km": spectral["water_b_sq_km"],
            "water_area_after_sq_km": spectral["water_a_sq_km"],
            "water_change_sq_km": spectral["water_delta_sq_km"],
            "water_change_pct": water_change_pct,
            "trend_status": water_status,
            "mean_ndwi_before": spectral["mean_ndwi_before"],
            "mean_ndwi_after": spectral["mean_ndwi_after"],
        },
        flood_susceptibility=flood,
        vegetation_health={
            "mean_ndvi_before": spectral["mean_ndvi_before"],
            "mean_ndvi_after": spectral["mean_ndvi_after"],
            "ndvi_change_pct": spectral["ndvi_change_pct"],
            "healthy_vegetation_pct": spectral["healthy_veg_pct"],
            "stressed_vegetation_pct": spectral["stressed_veg_pct"],
            "degraded_vegetation_pct": spectral["degraded_veg_pct"],
        },
        land_cover_breakdown=spectral["land_cover_breakdown"],
        explanation=xai,
        confidence_score=confidence,
        ndvi_timeseries=ndvi_ts,
    )


@router.post("/run", response_model=ChangeAnalysisResponse)
async def run_satellite_analysis(
    payload: ChangeAnalysisRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional),
):
    if payload.date_before >= payload.date_after:
        raise HTTPException(status_code=400, detail="date_before must be strictly earlier than date_after.")
    loc = db.query(MonitoringLocation).filter(MonitoringLocation.id == payload.location_id).first()
    if not loc:
        raise HTTPException(status_code=404, detail="Monitoring location not found.")

    return await execute_full_analysis(
        loc=loc,
        date_before=payload.date_before,
        date_after=payload.date_after,
        db=db,
        scene_before_id=payload.scene_before_id,
        scene_after_id=payload.scene_after_id,
        user=current_user,
    )


@router.get("/history/{location_id}")
def get_analysis_history(location_id: int, db: Session = Depends(get_db)):
    items = (
        db.query(EnvironmentalAnalysis)
        .filter(EnvironmentalAnalysis.location_id == location_id)
        .order_by(EnvironmentalAnalysis.created_at.desc())
        .limit(15)
        .all()
    )
    return [
        {
            "id": a.id,
            "date_before": a.date_before.isoformat(),
            "date_after": a.date_after.isoformat(),
            "mean_ndvi_before": a.mean_ndvi_before,
            "mean_ndvi_after": a.mean_ndvi_after,
            "ndvi_change_pct": a.ndvi_change_pct,
            "vegetation_loss_sq_km": a.vegetation_loss_sq_km,
            "urban_expansion_sq_km": a.urban_expansion_sq_km,
            "water_change_sq_km": a.water_change_sq_km,
            "severity": a.severity,
            "confidence_score": a.confidence_score,
            "explanation_summary": a.explanation_summary,
            "data_category": a.data_category,
            "created_at": a.created_at.isoformat(),
        }
        for a in items
    ]
