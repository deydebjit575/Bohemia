from datetime import date, datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


DataCategory = Literal["LIVE DATA", "HISTORICAL DATA", "DEMONSTRATION DATA"]
EMAIL_PATTERN = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"


class DataProvenance(BaseModel):
    data_category: DataCategory
    source_name: str
    observation_date: Optional[str] = None
    last_updated: str
    spatial_resolution_m: Optional[float] = None
    missing_data_warning: Optional[str] = None


# ---- Auth ----
class UserCreate(BaseModel):
    email: str = Field(..., pattern=EMAIL_PATTERN)
    full_name: str = Field(..., min_length=2, max_length=120)
    organization: str = "Environmental Intelligence Unit"
    password: str = Field(..., min_length=6, max_length=128)


class UserLogin(BaseModel):
    email: str = Field(..., pattern=EMAIL_PATTERN)
    password: str


class UserResponse(BaseModel):
    id: int
    email: str
    full_name: str
    organization: str
    role: str
    created_at: datetime

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


# ---- Locations & Geocode ----
class LocationResponse(BaseModel):
    id: int
    slug: str
    name: str
    district: Optional[str] = None
    state: Optional[str] = None
    country: str
    region_type: str
    latitude: float
    longitude: float
    boundary_geojson: Optional[Dict[str, Any]] = None
    area_sq_km: float
    elevation_m: Optional[float] = None
    primary_focus: str
    description: Optional[str] = None
    data_category: str
    latest_risk_level: Optional[str] = None
    latest_ndvi: Optional[float] = None

    class Config:
        from_attributes = True


class LocationCreateCustom(BaseModel):
    name: str = Field(..., min_length=2, max_length=200)
    district: Optional[str] = None
    state: Optional[str] = None
    country: str = "India"
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    area_sq_km: float = Field(default=64.0, gt=0.5, le=25000)
    primary_focus: str = "Vegetation Health"


class GeocodeResult(BaseModel):
    display_name: str
    name: str
    district: Optional[str] = None
    state: Optional[str] = None
    country: Optional[str] = None
    latitude: float
    longitude: float
    boundingbox: Optional[List[float]] = None
    data_category: DataCategory
    source_name: str


# ---- Satellite Scenes & Weather ----
class SatelliteSceneResponse(BaseModel):
    scene_id: str
    satellite_name: str
    provider: str
    acquisition_date: str
    cloud_cover_pct: Optional[float] = None
    spatial_resolution_m: float = 10.0
    bands_available: List[str]
    bbox: Optional[List[float]] = None
    preview_url: Optional[str] = None
    stac_item_url: Optional[str] = None
    data_category: DataCategory


class WeatherSnapshot(BaseModel):
    temperature_c: Optional[float] = None
    humidity_pct: Optional[float] = None
    precipitation_mm_today: Optional[float] = None
    precipitation_30d_mm: Optional[float] = None
    wind_speed_kmh: Optional[float] = None
    elevation_m: Optional[float] = None
    rainfall_history: List[Dict[str, Any]] = []
    provenance: DataProvenance


# ---- Satellite Image Analysis & 5 Modules ----
class ChangeAnalysisRequest(BaseModel):
    location_id: int
    date_before: date
    date_after: date
    scene_before_id: Optional[str] = None
    scene_after_id: Optional[str] = None


class LandCoverClassMetric(BaseModel):
    class_name: str
    before_pct: float
    after_pct: float
    delta_pct: float
    area_after_sq_km: float
    color_hex: str


class Module1Deforestation(BaseModel):
    vegetation_loss_pct: float
    affected_area_sq_km: float
    affected_hectares: float
    centroid_lat: float
    centroid_lon: float
    severity: str
    confidence_score: float
    hotspot_clusters: int


class Module2UrbanExpansion(BaseModel):
    newly_built_up_sq_km: float
    expansion_rate_pct: float
    settlement_clusters: int
    dominant_conversion: str
    mean_ndbi_before: float
    mean_ndbi_after: float


class Module3WaterBodyChange(BaseModel):
    water_area_before_sq_km: float
    water_area_after_sq_km: float
    water_change_sq_km: float
    water_change_pct: float
    trend_status: str
    mean_ndwi_before: float
    mean_ndwi_after: float


class Module4FloodSusceptibility(BaseModel):
    susceptibility_level: str
    susceptibility_score: float
    elevation_m: float
    rainfall_90d_mm: float
    impervious_surface_pct: float
    water_proximity_factor: float
    disclaimer: str


class Module5VegetationHealth(BaseModel):
    mean_ndvi_before: float
    mean_ndvi_after: float
    ndvi_change_pct: float
    healthy_vegetation_pct: float
    stressed_vegetation_pct: float
    degraded_vegetation_pct: float
    ndvi_formula: str = "NDVI = (NIR - RED) / (NIR + RED)"
    bands_used: str = "Sentinel-2 B08 (NIR, 842nm) & B04 (Red, 665nm)"


class ExplainableAIResult(BaseModel):
    headline: str
    narrative: str
    detected_facts: List[str]
    possible_causes: List[str]
    recommended_verification: List[str]
    fire_hotspots_nearby: int = 0


class ChangeAnalysisResponse(BaseModel):
    analysis_id: Optional[int] = None
    location: LocationResponse
    date_before: str
    date_after: str
    scene_before_id: str
    scene_after_id: str
    provenance: DataProvenance
    # Visual base64 data URLs generated from actual NumPy/OpenCV pipelines
    image_before_rgb: str
    image_after_rgb: str
    image_ndvi_before: str
    image_ndvi_after: str
    image_change_overlay: str
    image_land_cover: str
    # 5 Modules
    deforestation: Module1Deforestation
    urban_expansion: Module2UrbanExpansion
    water_body: Module3WaterBodyChange
    flood_susceptibility: Module4FloodSusceptibility
    vegetation_health: Module5VegetationHealth
    land_cover_breakdown: List[LandCoverClassMetric]
    # XAI
    explanation: ExplainableAIResult
    confidence_score: float
    ndvi_timeseries: List[Dict[str, Any]]


# ---- Predictive Risk ----
class PredictiveRiskResponse(BaseModel):
    location_id: int
    location_name: str
    overall_risk_level: str
    risk_score: float
    deforestation_risk: float
    urban_pressure_risk: float
    water_stress_risk: float
    flood_susceptibility_level: str
    flood_susceptibility_score: float
    historical_trend_slope: float
    trend_direction: str
    model_name: str
    model_confidence: float
    supporting_indicators: List[Dict[str, Any]]
    historical_series: List[Dict[str, Any]]
    limitations: str
    provenance: DataProvenance


# ---- Alerts ----
class AlertResponse(BaseModel):
    id: int
    location_id: int
    location_name: Optional[str] = None
    category: str
    severity: str
    title: str
    description: str
    affected_area_sq_km: Optional[float] = None
    latitude: float
    longitude: float
    confidence_score: Optional[float] = None
    status: str
    reviewed_by: Optional[str] = None
    reviewed_at: Optional[datetime] = None
    data_category: str
    source_name: Optional[str] = None
    detected_at: datetime

    class Config:
        from_attributes = True


class AlertReviewRequest(BaseModel):
    status: Literal["reviewed", "resolved", "active"] = "reviewed"
    reviewer_name: Optional[str] = None


# ---- Reports ----
class ReportGenerateRequest(BaseModel):
    location_id: int
    analysis_id: Optional[int] = None
    date_before: Optional[date] = None
    date_after: Optional[date] = None
    include_recommendations: bool = True


class ReportResponse(BaseModel):
    id: int
    report_code: str
    location_id: int
    location_name: Optional[str] = None
    title: str
    observation_start: date
    observation_end: date
    file_size_bytes: Optional[int] = None
    download_url: str
    created_at: datetime

    class Config:
        from_attributes = True
