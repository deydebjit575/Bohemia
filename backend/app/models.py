from datetime import datetime, date
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
)
from sqlalchemy.orm import relationship
from .database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    full_name = Column(String(255), nullable=False)
    organization = Column(String(255), default="Environmental Intelligence Unit")
    role = Column(String(64), default="analyst")
    hashed_password = Column(String(255), nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    analyses = relationship("EnvironmentalAnalysis", back_populates="user")
    reports = relationship("GeneratedReport", back_populates="user")


class MonitoringLocation(Base):
    __tablename__ = "monitoring_locations"

    id = Column(Integer, primary_key=True, index=True)
    slug = Column(String(128), unique=True, index=True, nullable=False)
    name = Column(String(255), nullable=False)
    district = Column(String(128), nullable=True)
    state = Column(String(128), nullable=True)
    country = Column(String(128), default="India")
    region_type = Column(String(64), nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    boundary_geojson = Column(JSON, nullable=True)
    area_sq_km = Column(Float, nullable=False)
    elevation_m = Column(Float, nullable=True)
    primary_focus = Column(String(64), nullable=False)
    description = Column(Text, nullable=True)
    data_category = Column(String(32), default="HISTORICAL DATA")
    created_at = Column(DateTime, default=datetime.utcnow)

    observations = relationship("SatelliteObservation", back_populates="location", cascade="all, delete-orphan")
    analyses = relationship("EnvironmentalAnalysis", back_populates="location", cascade="all, delete-orphan")
    risk_assessments = relationship("RiskAssessment", back_populates="location", cascade="all, delete-orphan")
    alerts = relationship("EnvironmentalAlert", back_populates="location", cascade="all, delete-orphan")
    reports = relationship("GeneratedReport", back_populates="location", cascade="all, delete-orphan")


class SatelliteObservation(Base):
    __tablename__ = "satellite_observations"

    id = Column(Integer, primary_key=True, index=True)
    location_id = Column(Integer, ForeignKey("monitoring_locations.id", ondelete="CASCADE"), nullable=False)
    scene_id = Column(String(255), nullable=False, index=True)
    satellite_name = Column(String(128), default="Sentinel-2 L2A")
    provider = Column(String(128), default="Copernicus / Earth Search STAC")
    acquisition_date = Column(Date, nullable=False)
    cloud_cover_pct = Column(Float, nullable=True)
    spatial_resolution_m = Column(Float, default=10.0)
    bands_available = Column(JSON, nullable=True)
    bbox = Column(JSON, nullable=True)
    preview_url = Column(Text, nullable=True)
    stac_item_url = Column(Text, nullable=True)
    data_category = Column(String(32), nullable=False)
    raw_metadata = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    location = relationship("MonitoringLocation", back_populates="observations")


class EnvironmentalAnalysis(Base):
    __tablename__ = "environmental_analyses"

    id = Column(Integer, primary_key=True, index=True)
    location_id = Column(Integer, ForeignKey("monitoring_locations.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    date_before = Column(Date, nullable=False)
    date_after = Column(Date, nullable=False)
    analysis_type = Column(String(64), nullable=False)
    mean_ndvi_before = Column(Float, nullable=True)
    mean_ndvi_after = Column(Float, nullable=True)
    ndvi_change_pct = Column(Float, nullable=True)
    vegetation_loss_sq_km = Column(Float, nullable=True)
    urban_expansion_sq_km = Column(Float, nullable=True)
    water_change_sq_km = Column(Float, nullable=True)
    affected_area_sq_km = Column(Float, nullable=True)
    severity = Column(String(32), nullable=True)
    confidence_score = Column(Float, nullable=True)
    land_cover_breakdown = Column(JSON, nullable=True)
    explanation_summary = Column(Text, nullable=True)
    explanation_facts = Column(JSON, nullable=True)
    possible_causes = Column(JSON, nullable=True)
    data_category = Column(String(32), nullable=False)
    spatial_resolution_m = Column(Float, default=10.0)
    created_at = Column(DateTime, default=datetime.utcnow)

    location = relationship("MonitoringLocation", back_populates="analyses")
    user = relationship("User", back_populates="analyses")
    reports = relationship("GeneratedReport", back_populates="analysis")


class RiskAssessment(Base):
    __tablename__ = "risk_assessments"

    id = Column(Integer, primary_key=True, index=True)
    location_id = Column(Integer, ForeignKey("monitoring_locations.id", ondelete="CASCADE"), nullable=False)
    overall_risk_level = Column(String(32), nullable=False)
    risk_score = Column(Float, nullable=False)
    deforestation_risk = Column(Float, nullable=True)
    urban_pressure_risk = Column(Float, nullable=True)
    water_stress_risk = Column(Float, nullable=True)
    flood_susceptibility_level = Column(String(32), nullable=True)
    flood_susceptibility_score = Column(Float, nullable=True)
    historical_trend_slope = Column(Float, nullable=True)
    model_confidence = Column(Float, nullable=True)
    supporting_indicators = Column(JSON, nullable=True)
    limitations = Column(Text, nullable=True)
    data_category = Column(String(32), nullable=False)
    assessed_at = Column(DateTime, default=datetime.utcnow)

    location = relationship("MonitoringLocation", back_populates="risk_assessments")


class EnvironmentalAlert(Base):
    __tablename__ = "environmental_alerts"

    id = Column(Integer, primary_key=True, index=True)
    location_id = Column(Integer, ForeignKey("monitoring_locations.id", ondelete="CASCADE"), nullable=False)
    category = Column(String(64), nullable=False, index=True)
    severity = Column(String(32), nullable=False)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    affected_area_sq_km = Column(Float, nullable=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    confidence_score = Column(Float, nullable=True)
    status = Column(String(32), default="active", index=True)
    reviewed_by = Column(String(255), nullable=True)
    reviewed_at = Column(DateTime, nullable=True)
    data_category = Column(String(32), nullable=False)
    source_name = Column(String(128), nullable=True)
    detected_at = Column(DateTime, default=datetime.utcnow)

    location = relationship("MonitoringLocation", back_populates="alerts")


class GeneratedReport(Base):
    __tablename__ = "generated_reports"

    id = Column(Integer, primary_key=True, index=True)
    report_code = Column(String(64), unique=True, index=True, nullable=False)
    location_id = Column(Integer, ForeignKey("monitoring_locations.id", ondelete="CASCADE"), nullable=False)
    analysis_id = Column(Integer, ForeignKey("environmental_analyses.id", ondelete="SET NULL"), nullable=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(255), nullable=False)
    observation_start = Column(Date, nullable=False)
    observation_end = Column(Date, nullable=False)
    file_path = Column(Text, nullable=False)
    file_size_bytes = Column(Integer, nullable=True)
    summary = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    location = relationship("MonitoringLocation", back_populates="reports")
    analysis = relationship("EnvironmentalAnalysis", back_populates="reports")
    user = relationship("User", back_populates="reports")
