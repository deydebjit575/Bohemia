-- TERRASCOPE AI PostgreSQL + PostGIS Schema
-- Enables PostGIS extension and creates the 7 core geospatial tables.

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    organization VARCHAR(255) DEFAULT 'Environmental Research Unit',
    role VARCHAR(64) DEFAULT 'analyst',
    hashed_password VARCHAR(255) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS monitoring_locations (
    id SERIAL PRIMARY KEY,
    slug VARCHAR(128) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    district VARCHAR(128),
    state VARCHAR(128),
    country VARCHAR(128) DEFAULT 'India',
    region_type VARCHAR(64) NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    geom GEOMETRY(Point, 4326),
    boundary_geom GEOMETRY(Polygon, 4326),
    boundary_geojson JSONB,
    area_sq_km DOUBLE PRECISION NOT NULL,
    elevation_m DOUBLE PRECISION,
    primary_focus VARCHAR(64) NOT NULL,
    description TEXT,
    data_category VARCHAR(32) DEFAULT 'HISTORICAL DATA',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_monitoring_locations_geom
    ON monitoring_locations USING GIST (geom);

CREATE TABLE IF NOT EXISTS satellite_observations (
    id SERIAL PRIMARY KEY,
    location_id INTEGER REFERENCES monitoring_locations(id) ON DELETE CASCADE,
    scene_id VARCHAR(255) NOT NULL,
    satellite_name VARCHAR(128) DEFAULT 'Sentinel-2 L2A',
    provider VARCHAR(128) DEFAULT 'Copernicus / Earth Search STAC',
    acquisition_date DATE NOT NULL,
    cloud_cover_pct DOUBLE PRECISION,
    spatial_resolution_m DOUBLE PRECISION DEFAULT 10.0,
    bands_available JSONB,
    bbox JSONB,
    preview_url TEXT,
    stac_item_url TEXT,
    data_category VARCHAR(32) NOT NULL,
    raw_metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS environmental_analyses (
    id SERIAL PRIMARY KEY,
    location_id INTEGER REFERENCES monitoring_locations(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    date_before DATE NOT NULL,
    date_after DATE NOT NULL,
    analysis_type VARCHAR(64) NOT NULL,
    mean_ndvi_before DOUBLE PRECISION,
    mean_ndvi_after DOUBLE PRECISION,
    ndvi_change_pct DOUBLE PRECISION,
    vegetation_loss_sq_km DOUBLE PRECISION,
    urban_expansion_sq_km DOUBLE PRECISION,
    water_change_sq_km DOUBLE PRECISION,
    affected_area_sq_km DOUBLE PRECISION,
    severity VARCHAR(32),
    confidence_score DOUBLE PRECISION,
    land_cover_breakdown JSONB,
    explanation_summary TEXT,
    explanation_facts JSONB,
    possible_causes JSONB,
    data_category VARCHAR(32) NOT NULL,
    spatial_resolution_m DOUBLE PRECISION DEFAULT 10.0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS risk_assessments (
    id SERIAL PRIMARY KEY,
    location_id INTEGER REFERENCES monitoring_locations(id) ON DELETE CASCADE,
    overall_risk_level VARCHAR(32) NOT NULL,
    risk_score DOUBLE PRECISION NOT NULL,
    deforestation_risk DOUBLE PRECISION,
    urban_pressure_risk DOUBLE PRECISION,
    water_stress_risk DOUBLE PRECISION,
    flood_susceptibility_level VARCHAR(32),
    flood_susceptibility_score DOUBLE PRECISION,
    historical_trend_slope DOUBLE PRECISION,
    model_confidence DOUBLE PRECISION,
    supporting_indicators JSONB,
    limitations TEXT,
    data_category VARCHAR(32) NOT NULL,
    assessed_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS environmental_alerts (
    id SERIAL PRIMARY KEY,
    location_id INTEGER REFERENCES monitoring_locations(id) ON DELETE CASCADE,
    category VARCHAR(64) NOT NULL,
    severity VARCHAR(32) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    affected_area_sq_km DOUBLE PRECISION,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    geom GEOMETRY(Point, 4326),
    confidence_score DOUBLE PRECISION,
    status VARCHAR(32) DEFAULT 'active',
    reviewed_by VARCHAR(255),
    reviewed_at TIMESTAMPTZ,
    data_category VARCHAR(32) NOT NULL,
    source_name VARCHAR(128),
    detected_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS generated_reports (
    id SERIAL PRIMARY KEY,
    report_code VARCHAR(64) UNIQUE NOT NULL,
    location_id INTEGER REFERENCES monitoring_locations(id) ON DELETE CASCADE,
    analysis_id INTEGER REFERENCES environmental_analyses(id) ON DELETE SET NULL,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    observation_start DATE NOT NULL,
    observation_end DATE NOT NULL,
    file_path TEXT NOT NULL,
    file_size_bytes INTEGER,
    summary JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
