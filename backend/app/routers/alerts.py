from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from ..auth import get_current_user_optional
from ..database import get_db
from ..models import EnvironmentalAlert, MonitoringLocation, User
from ..schemas import AlertResponse, AlertReviewRequest

router = APIRouter(prefix="/alerts", tags=["Environmental Alerts"])


def _to_alert_response(alert: EnvironmentalAlert, db: Session) -> AlertResponse:
    loc = db.query(MonitoringLocation).filter(MonitoringLocation.id == alert.location_id).first()
    return AlertResponse(
        id=alert.id,
        location_id=alert.location_id,
        location_name=loc.name if loc else "Monitored Sector",
        category=alert.category,
        severity=alert.severity,
        title=alert.title,
        description=alert.description,
        affected_area_sq_km=alert.affected_area_sq_km,
        latitude=alert.latitude,
        longitude=alert.longitude,
        confidence_score=alert.confidence_score,
        status=alert.status,
        reviewed_by=alert.reviewed_by,
        reviewed_at=alert.reviewed_at,
        data_category=alert.data_category,
        source_name=alert.source_name,
        detected_at=alert.detected_at,
    )


@router.get("", response_model=List[AlertResponse])
def list_alerts(
    category: Optional[str] = Query(default=None),
    severity: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(EnvironmentalAlert)
    if category and category != "All":
        query = query.filter(EnvironmentalAlert.category == category)
    if severity and severity != "All":
        query = query.filter(EnvironmentalAlert.severity == severity)
    if status and status != "All":
        query = query.filter(EnvironmentalAlert.status == status)
    if q:
        like_q = f"%{q}%"
        query = query.filter(
            (EnvironmentalAlert.title.ilike(like_q)) | (EnvironmentalAlert.description.ilike(like_q))
        )
    alerts = query.order_by(EnvironmentalAlert.detected_at.desc()).all()
    return [_to_alert_response(a, db) for a in alerts]


@router.patch("/{alert_id}/review", response_model=AlertResponse)
def review_alert(
    alert_id: int,
    payload: AlertReviewRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional),
):
    alert = db.query(EnvironmentalAlert).filter(EnvironmentalAlert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found.")

    alert.status = payload.status
    if payload.status in ("reviewed", "resolved"):
        alert.reviewed_by = (
            payload.reviewer_name
            or (current_user.full_name if current_user else "Environmental Officer")
        )
        alert.reviewed_at = datetime.utcnow()
    else:
        alert.reviewed_by = None
        alert.reviewed_at = None

    db.commit()
    db.refresh(alert)
    return _to_alert_response(alert, db)
