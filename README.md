# TERRASCOPE AI

> **"Observe Earth. Understand Change. Predict Tomorrow."**

**TERRASCOPE AI** is a 100% software-based, AI-powered satellite environmental intelligence and predictive monitoring platform built for national-level hackathon demonstration. It transforms multispectral satellite observations, meteorological telemetry, and geospatial terrain data into actionable insights without requiring any hardware sensors (no Arduino, ESP32, Raspberry Pi, or physical IoT devices).

---

## Core Modules

1. **Deforestation Detection** — Multi-date `NDVI = (NIR - RED) / (NIR + RED)` differencing with OpenCV morphological filtering & connected-component clustering (vegetation loss %, area in km²/hectares, centroid coordinates, severity, and confidence).
2. **Urban Expansion Monitoring** — `NDBI = (SWIR - NIR) / (SWIR + NIR)` built-up extraction, newly impervious area calculation, settlement clustering, and land-use conversion tracking.
3. **Water Body Change Detection** — `NDWI = (GREEN - NIR) / (GREEN + NIR)` surface water masking to identify wetland contraction, seasonal shifts, and expansion.
4. **Flood Susceptibility Analysis** — Scikit-learn `GradientBoostingRegressor` combining elevation (DEM), 90-day historical rainfall, impervious surface ratio, and water proximity. *Explicitly distinguishes geographical flood susceptibility from real-time floodwater inundation detection.*
5. **Vegetation Health Monitoring** — True multispectral NDVI canopy vigor breakdown (healthy, stressed, degraded) + Scikit-learn `RandomForestClassifier` 5-class land-cover mapping.
6. **Predictive Environmental Risk & Explainable AI ("WHY DID THIS CHANGE?")** — Scikit-learn Ridge trend modeling with confidence bounds and limitations, paired with an XAI module that strictly separates detected quantitative facts from plausible environmental causes.
7. **Authority-Ready PDF Reports & Alert Management** — Multi-section ReportLab PDF reports with embedded Matplotlib spectral charts, plus filterable multi-category environmental alerts with review tracking.

---

## Technology Stack

- **Frontend:** React 18, TypeScript, Tailwind CSS, Framer Motion, Lucide Icons, Leaflet (OpenStreetMap + Esri Satellite Imagery), Recharts
- **Backend:** Python 3.12, FastAPI, Uvicorn, SQLAlchemy, ReportLab, Matplotlib
- **AI / ML & Image Processing:** NumPy, Pandas, OpenCV (`opencv-python-headless`), Scikit-learn (`RandomForestClassifier`, `GradientBoostingRegressor`, `Ridge`)
- **Database:** PostgreSQL + PostGIS (`docker-compose.yml` & `database/init_postgis.sql`) with zero-config SQLite fallback for immediate local execution
- **Satellite & Environmental Data Sources:**
  - **Element84 Earth Search STAC (`sentinel-2-l2a`)** — Live Sentinel-2 scene discovery (no API key required)
  - **Open-Meteo Forecast, Archive & Elevation APIs** — Live weather, 90-day rainfall, and DEM elevation (no API key required)
  - **OpenStreetMap Nominatim** — Live Indian & global geocoding (no API key required)
  - **NASA FIRMS Active Fire API** — Optional `NASA_FIRMS_MAP_KEY` with labelled fallback
  - **Copernicus Data Space Ecosystem (CDSE)** — Optional OAuth2 credentials in `.env`

---

## Data Transparency Standard

Every metric, map overlay, and API response in TERRASCOPE AI is explicitly tagged:
- **`LIVE DATA`** — Retrieved directly from active external APIs (Earth Search STAC, Open-Meteo, Nominatim, or NASA FIRMS when key is set).
- **`HISTORICAL DATA`** — Verified stored reference datasets.
- **`DEMONSTRATION DATA`** — Calibrated regional baselines or synthesized multispectral profiles when live optical rasters/keys are unavailable.

---

## Quick Start

### 1. Environment Configuration
```bash
cp .env.example .env
```
By default, `DATABASE_URL` uses local SQLite (`backend/terrascope.db`) so the platform runs immediately. To use **PostgreSQL + PostGIS**:
```bash
docker compose up -d postgis
# Then set DATABASE_URL=postgresql+psycopg2://terrascope:terrascope@localhost:5432/terrascope_db in .env
```

### 2. Backend Setup (FastAPI + AI/ML)
```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
API docs will be available at `http://localhost:8000/docs`.

### 3. Frontend Setup (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

### 4. Running Automated Tests
```bash
cd backend
.venv\Scripts\python -m pytest -v
```

---

## Pre-Seeded Demonstration Regions (India & West Bengal)
- **Sundarbans Mangrove Delta** (South 24 Parganas, West Bengal)
- **Buxa Tiger Reserve Corridor** (Alipurduar, West Bengal)
- **New Town – Rajarhat Urban Corridor** (North 24 Parganas, West Bengal)
- **East Kolkata Wetlands** (Kolkata, West Bengal)
- **Ghatal Shilabati Floodplain** (Paschim Medinipur, West Bengal)
- **Durgapur–Asansol Industrial Belt** (Paschim Bardhaman, West Bengal)
- **Kaziranga Brahmaputra Floodplain** (Assam)
- **Western Ghats — Wayanad Forest Fringe** (Kerala)
