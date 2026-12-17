export type DataCategory = 'LIVE DATA' | 'HISTORICAL DATA' | 'DEMONSTRATION DATA'

export interface DataProvenance {
  data_category: DataCategory
  source_name: string
  observation_date?: string | null
  last_updated: string
  spatial_resolution_m?: number | null
  missing_data_warning?: string | null
}

export interface User {
  id: number
  email: string
  full_name: string
  organization: string
  role: string
  created_at: string
}

export interface LocationItem {
  id: number
  slug: string
  name: string
  district?: string | null
  state?: string | null
  country: string
  region_type: string
  latitude: number
  longitude: number
  boundary_geojson?: GeoJSON.Polygon | null
  area_sq_km: number
  elevation_m?: number | null
  primary_focus: string
  description?: string | null
  data_category: DataCategory
  latest_risk_level?: string | null
  latest_ndvi?: number | null
}

export interface GeocodeResult {
  display_name: string
  name: string
  district?: string | null
  state?: string | null
  country?: string | null
  latitude: number
  longitude: number
  boundingbox?: number[] | null
  data_category: DataCategory
  source_name: string
}

export interface SatelliteScene {
  scene_id: string
  satellite_name: string
  provider: string
  acquisition_date: string
  cloud_cover_pct?: number | null
  spatial_resolution_m: number
  bands_available: string[]
  bbox?: number[] | null
  preview_url?: string | null
  stac_item_url?: string | null
  data_category: DataCategory
}

export interface WeatherSnapshot {
  temperature_c?: number | null
  humidity_pct?: number | null
  precipitation_mm_today?: number | null
  precipitation_30d_mm?: number | null
  precipitation_90d_mm?: number | null
  wind_speed_kmh?: number | null
  elevation_m?: number | null
  rainfall_history: Array<{
    date: string
    precipitation_mm: number
    temp_mean_c?: number | null
  }>
  provenance: DataProvenance
}

export interface LandCoverClassMetric {
  class_name: string
  before_pct: number
  after_pct: number
  delta_pct: number
  area_after_sq_km: number
  color_hex: string
}

export interface ChangeAnalysisResponse {
  analysis_id?: number | null
  location: LocationItem
  date_before: string
  date_after: string
  scene_before_id: string
  scene_after_id: string
  provenance: DataProvenance
  image_before_rgb: string
  image_after_rgb: string
  image_ndvi_before: string
  image_ndvi_after: string
  image_change_overlay: string
  image_land_cover: string
  deforestation: {
    vegetation_loss_pct: number
    affected_area_sq_km: number
    affected_hectares: number
    centroid_lat: number
    centroid_lon: number
    severity: string
    confidence_score: number
    hotspot_clusters: number
  }
  urban_expansion: {
    newly_built_up_sq_km: number
    expansion_rate_pct: number
    settlement_clusters: number
    dominant_conversion: string
    mean_ndbi_before: number
    mean_ndbi_after: number
  }
  water_body: {
    water_area_before_sq_km: number
    water_area_after_sq_km: number
    water_change_sq_km: number
    water_change_pct: number
    trend_status: string
    mean_ndwi_before: number
    mean_ndwi_after: number
  }
  flood_susceptibility: {
    susceptibility_level: string
    susceptibility_score: number
    elevation_m: number
    rainfall_90d_mm: number
    impervious_surface_pct: number
    water_proximity_factor: number
    disclaimer: string
  }
  vegetation_health: {
    mean_ndvi_before: number
    mean_ndvi_after: number
    ndvi_change_pct: number
    healthy_vegetation_pct: number
    stressed_vegetation_pct: number
    degraded_vegetation_pct: number
    ndvi_formula: string
    bands_used: string
  }
  land_cover_breakdown: LandCoverClassMetric[]
  explanation: {
    headline: string
    narrative: string
    detected_facts: string[]
    possible_causes: string[]
    recommended_verification: string[]
    fire_hotspots_nearby: number
  }
  confidence_score: number
  ndvi_timeseries: Array<{ date: string; mean_ndvi: number }>
}

export type LayerType = 'vegetation' | 'deforestation' | 'water' | 'urban' | 'flood'

export interface AutomatedLayerLegendItem {
  label: string
  range: string
  color: string
  pct: number
  area_sq_km: number
}

export interface AutomatedLayerResponse {
  location_id: number
  location_name: string
  layer_type: LayerType
  analysis_label: string
  bounds: [[number, number], [number, number]]
  raster_data_url: string
  legend: AutomatedLayerLegendItem[]
  vector_features: GeoJSON.FeatureCollection
  statistics: {
    vegetation_coverage_pct: number
    forest_coverage_pct: number
    mean_ndvi_before: number
    mean_ndvi_after: number
    min_ndvi_after: number
    max_ndvi_after: number
    ndvi_change_pct: number
    water_area_before_sq_km: number
    water_area_after_sq_km: number
    built_up_sq_km: number
    affected_area_sq_km: number
    cloud_free_pct: number
    mean_elevation_m: number
    rainfall_90d_mm: number
    risk_classification: string
  }
  explanation: string
  disclaimer?: string | null
  provenance: {
    data_category: DataCategory
    source_name: string
    scene_before_id?: string | null
    scene_after_id?: string | null
    date_before: string
    date_after: string
    spatial_resolution_m: number
    cloud_cover_pct?: number | null
    dem_source?: string
    missing_data_warning?: string | null
  }
}

export interface PredictiveRiskResponse {
  location_id: number
  location_name: string
  overall_risk_level: string
  risk_score: number
  deforestation_risk: number
  urban_pressure_risk: number
  water_stress_risk: number
  flood_susceptibility_level: string
  flood_susceptibility_score: number
  historical_trend_slope: number
  trend_direction: string
  model_name: string
  model_confidence: number
  supporting_indicators: Array<{ name: string; value: string; status: string }>
  historical_series: Array<{ date: string; mean_ndvi: number }>
  limitations: string
  provenance: DataProvenance
}

export interface EnvironmentalAlert {
  id: number
  location_id: number
  location_name?: string | null
  category: string
  severity: string
  title: string
  description: string
  affected_area_sq_km?: number | null
  latitude: number
  longitude: number
  confidence_score?: number | null
  status: 'active' | 'reviewed' | 'resolved'
  reviewed_by?: string | null
  reviewed_at?: string | null
  data_category: DataCategory
  source_name?: string | null
  detected_at: string
}

export interface GeneratedReportItem {
  id: number
  report_code: string
  location_id: number
  location_name?: string | null
  title: string
  observation_start: string
  observation_end: string
  file_size_bytes?: number | null
  download_url: string
  created_at: string
}

export interface DashboardCardMetric {
  value: number
  unit?: string
  label: string
  subtext: string
  data_category: DataCategory
}

export interface DashboardOverview {
  cards: {
    total_monitored_area: DashboardCardMetric
    forest_coverage_pct: DashboardCardMetric
    water_body_coverage: DashboardCardMetric
    detected_changes_sq_km: DashboardCardMetric
    environmental_risk: DashboardCardMetric
  }
  vegetation_health_status: string
  mean_ndvi: number
  recent_observations: Array<{
    id: number
    location_id: number
    location_name: string
    scene_id: string
    satellite_name: string
    acquisition_date: string
    cloud_cover_pct?: number | null
    spatial_resolution_m: number
    data_category: DataCategory
  }>
  recent_alerts: Array<{
    id: number
    location_id: number
    location_name: string
    category: string
    severity: string
    title: string
    affected_area_sq_km?: number | null
    status: string
    data_category: DataCategory
    detected_at: string
  }>
  regional_trends: Array<{
    region: string
    ndvi_before: number
    ndvi_after: number
    risk_score: number
  }>
  meta: {
    total_satellite_scenes: number
    total_reports_generated: number
    last_updated: string
    data_sources: Array<{ name: string; status: string; category: DataCategory }>
  }
}
