import uuid
from datetime import date, timedelta
from pathlib import Path
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from ..auth import get_current_user_optional
from ..config import get_settings
from ..database import get_db
from ..ml.analytics_engine import build_ndvi_timeseries, compute_predictive_risk
from ..models import GeneratedReport, MonitoringLocation, User
from ..routers.analysis import execute_full_analysis
from ..schemas import ReportGenerateRequest, ReportResponse
from ..services.external_apis import fetch_weather_and_elevation
from ..services.pdf_report import generate_environmental_pdf

router = APIRouter(prefix="/reports", tags=["Environmental PDF Reports"])
settings = get_settings()


@router.get("", response_model=List[ReportResponse])
def list_reports(db: Session = Depends(get_db)):
    items = db.query(GeneratedReport).order_by(GeneratedReport.created_at.desc()).limit(25).all()
    results = []
    for r in items:
        loc = db.query(MonitoringLocation).filter(MonitoringLocation.id == r.location_id).first()
        results.append(
            ReportResponse(
                id=r.id,
                report_code=r.report_code,
                location_id=r.location_id,
                location_name=loc.name if loc else "Monitored Sector",
                title=r.title,
                observation_start=r.observation_start,
                observation_end=r.observation_end,
                file_size_bytes=r.file_size_bytes,
                download_url=f"{settings.API_PREFIX}/reports/{r.id}/download",
                created_at=r.created_at,
            )
        )
    return results


@router.post("/generate", response_model=ReportResponse)
async def generate_report(
    payload: ReportGenerateRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional),
):
    loc = db.query(MonitoringLocation).filter(MonitoringLocation.id == payload.location_id).first()
    if not loc:
        raise HTTPException(status_code=404, detail="Monitoring location not found.")

    end_d = payload.date_after or (date.today() - timedelta(days=7))
    start_d = payload.date_before or (end_d - timedelta(days=365))
    if start_d >= end_d:
        start_d = end_d - timedelta(days=180)

    analysis_resp = await execute_full_analysis(
        loc=loc, date_before=start_d, date_after=end_d, db=db, user=current_user
    )
    weather = await fetch_weather_and_elevation(
        loc.latitude, loc.longitude, fallback_elevation=loc.elevation_m or 15.0
    )

    water_pct = round((analysis_resp.water_body.water_area_after_sq_km / max(1.0, loc.area_sq_km)) * 100.0, 2)
    risk = compute_predictive_risk(
        location_name=loc.name,
        primary_focus=loc.primary_focus,
        elevation_m=analysis_resp.flood_susceptibility.elevation_m,
        area_sq_km=loc.area_sq_km,
        rainfall_90d_mm=analysis_resp.flood_susceptibility.rainfall_90d_mm,
        latest_ndvi=analysis_resp.vegetation_health.mean_ndvi_after,
        ndvi_series=analysis_resp.ndvi_timeseries,
        impervious_pct=analysis_resp.flood_susceptibility.impervious_surface_pct,
        water_pct=water_pct,
    )

    report_code = f"TS-REP-{uuid.uuid4().hex[:8].upper()}"
    pdf_path = settings.REPORTS_DIR / f"{report_code}.pdf"
    size_bytes = generate_environmental_pdf(
        output_path=pdf_path,
        report_code=report_code,
        location=analysis_resp.location.model_dump(),
        analysis=analysis_resp.model_dump(),
        risk=risk,
        weather=weather,
    )

    title = f"Environmental Intelligence Brief — {loc.name}"
    rep = GeneratedReport(
        report_code=report_code,
        location_id=loc.id,
        analysis_id=analysis_resp.analysis_id,
        user_id=current_user.id if current_user else None,
        title=title,
        observation_start=start_d,
        observation_end=end_d,
        file_path=str(pdf_path),
        file_size_bytes=size_bytes,
        summary={"risk_level": risk["overall_risk_level"], "ndvi_change_pct": analysis_resp.vegetation_health.ndvi_change_pct},
    )
    db.add(rep)
    db.commit()
    db.refresh(rep)

    return ReportResponse(
        id=rep.id,
        report_code=rep.report_code,
        location_id=rep.location_id,
        location_name=loc.name,
        title=rep.title,
        observation_start=rep.observation_start,
        observation_end=rep.observation_end,
        file_size_bytes=rep.file_size_bytes,
        download_url=f"{settings.API_PREFIX}/reports/{rep.id}/download",
        created_at=rep.created_at,
    )


@router.get("/{report_id}/download")
def download_report(report_id: int, db: Session = Depends(get_db)):
    rep = db.query(GeneratedReport).filter(GeneratedReport.id == report_id).first()
    if not rep:
        raise HTTPException(status_code=404, detail="Report not found.")
    path = Path(rep.file_path)
    if not path.exists():
        raise HTTPException(status_code=404, detail="Report PDF file missing from disk.")
    return FileResponse(
        path=str(path),
        media_type="application/pdf",
        filename=f"{rep.report_code}_{rep.location_id}.pdf",
    )
