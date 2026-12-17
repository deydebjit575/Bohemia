from datetime import date, datetime, timedelta
from sqlalchemy.orm import Session
from .auth import hash_password
from .models import (
    EnvironmentalAlert,
    EnvironmentalAnalysis,
    MonitoringLocation,
    RiskAssessment,
    SatelliteObservation,
    User,
)


def _square_polygon(lat: float, lon: float, half_deg: float = 0.045) -> dict:
    return {
        "type": "Polygon",
        "coordinates": [
            [
                [round(lon - half_deg, 5), round(lat - half_deg, 5)],
                [round(lon + half_deg, 5), round(lat - half_deg, 5)],
                [round(lon + half_deg, 5), round(lat + half_deg, 5)],
                [round(lon - half_deg, 5), round(lat + half_deg, 5)],
                [round(lon - half_deg, 5), round(lat - half_deg, 5)],
            ]
        ],
    }


def seed_initial_data(db: Session) -> None:
    if db.query(User).count() == 0:
        demo_user = User(
            email="analyst@terrascope.ai",
            full_name="Dr. Ananya Sen",
            organization="TERRASCOPE Earth Observation Lab",
            role="Lead Geospatial Analyst",
            hashed_password=hash_password("Terrascope2026!"),
        )
        db.add(demo_user)
        db.flush()

    if db.query(MonitoringLocation).count() > 0:
        return

    locations_spec = [
        {
            "slug": "sundarbans-mangrove-delta",
            "name": "Sundarbans Mangrove Delta",
            "district": "South 24 Parganas",
            "state": "West Bengal",
            "country": "India",
            "region_type": "Coastal Mangrove Ecosystem",
            "latitude": 21.9497,
            "longitude": 89.1833,
            "area_sq_km": 142.5,
            "elevation_m": 2.4,
            "primary_focus": "Deforestation & Mangrove Health",
            "description": "Tidal halophytic mangrove forest delta monitored for canopy thinning, embankment erosion, and cyclone-driven salinity stress.",
            "data_category": "DEMONSTRATION DATA",
            "ndvi_b": 0.642,
            "ndvi_a": 0.594,
            "risk_level": "High",
            "risk_score": 74.2,
            "flood_level": "High",
            "flood_score": 84.5,
        },
        {
            "slug": "buxa-tiger-reserve",
            "name": "Buxa Tiger Reserve Corridor",
            "district": "Alipurduar",
            "state": "West Bengal",
            "country": "India",
            "region_type": "Sub-Himalayan Forest",
            "latitude": 26.6528,
            "longitude": 89.5801,
            "area_sq_km": 118.0,
            "elevation_m": 154.0,
            "primary_focus": "Deforestation Detection",
            "description": "Eastern Himalayan Terai-Duar savanna and moist deciduous forest belt tracked for fringe canopy clearing and corridor fragmentation.",
            "data_category": "DEMONSTRATION DATA",
            "ndvi_b": 0.718,
            "ndvi_a": 0.652,
            "risk_level": "High",
            "risk_score": 71.8,
            "flood_level": "Moderate",
            "flood_score": 52.0,
        },
        {
            "slug": "new-town-rajarhat-corridor",
            "name": "New Town – Rajarhat Urban Corridor",
            "district": "North 24 Parganas",
            "state": "West Bengal",
            "country": "India",
            "region_type": "Peri-Urban Growth Zone",
            "latitude": 22.5867,
            "longitude": 88.4750,
            "area_sq_km": 68.4,
            "elevation_m": 9.1,
            "primary_focus": "Urban Expansion",
            "description": "Rapidly urbanizing eastern metropolitan edge of Kolkata tracked for impervious surface expansion and peri-urban green loss.",
            "data_category": "DEMONSTRATION DATA",
            "ndvi_b": 0.365,
            "ndvi_a": 0.289,
            "risk_level": "Moderate",
            "risk_score": 63.5,
            "flood_level": "Moderate",
            "flood_score": 61.4,
        },
        {
            "slug": "east-kolkata-wetlands",
            "name": "East Kolkata Wetlands",
            "district": "Kolkata / South 24 Parganas",
            "state": "West Bengal",
            "country": "India",
            "region_type": "Ramsar Wetland Complex",
            "latitude": 22.5519,
            "longitude": 88.4452,
            "area_sq_km": 85.0,
            "elevation_m": 6.5,
            "primary_focus": "Water Body Change",
            "description": "Ramsar-designated peri-urban bheries and aquaculture wetlands monitored for surface water contraction and shoreline encroachment.",
            "data_category": "DEMONSTRATION DATA",
            "ndvi_b": 0.421,
            "ndvi_a": 0.388,
            "risk_level": "High",
            "risk_score": 72.4,
            "flood_level": "High",
            "flood_score": 78.0,
        },
        {
            "slug": "ghatal-floodplain-basin",
            "name": "Ghatal Shilabati Floodplain",
            "district": "Paschim Medinipur",
            "state": "West Bengal",
            "country": "India",
            "region_type": "Alluvial Floodplain",
            "latitude": 22.6686,
            "longitude": 87.7176,
            "area_sq_km": 96.0,
            "elevation_m": 11.2,
            "primary_focus": "Flood Susceptibility",
            "description": "Low-lying Shilabati-Kangsabati saucer-shaped floodplain evaluated for monsoon rainfall accumulation and drainage susceptibility.",
            "data_category": "DEMONSTRATION DATA",
            "ndvi_b": 0.495,
            "ndvi_a": 0.478,
            "risk_level": "High",
            "risk_score": 76.9,
            "flood_level": "High",
            "flood_score": 86.2,
        },
        {
            "slug": "durgapur-asansol-belt",
            "name": "Durgapur–Asansol Industrial Belt",
            "district": "Paschim Bardhaman",
            "state": "West Bengal",
            "country": "India",
            "region_type": "Industrial & Mining Corridor",
            "latitude": 23.5204,
            "longitude": 87.3119,
            "area_sq_km": 104.0,
            "elevation_m": 68.0,
            "primary_focus": "Urban & Vegetation Health",
            "description": "Damodar valley industrial corridor monitored for urban sprawl, open-cast mining disturbance, and dry-season vegetation stress.",
            "data_category": "DEMONSTRATION DATA",
            "ndvi_b": 0.412,
            "ndvi_a": 0.369,
            "risk_level": "Moderate",
            "risk_score": 58.6,
            "flood_level": "Low",
            "flood_score": 32.5,
        },
        {
            "slug": "kaziranga-brahmaputra-basin",
            "name": "Kaziranga Brahmaputra Floodplain",
            "district": "Golaghat",
            "state": "Assam",
            "country": "India",
            "region_type": "Riverine Grassland & Wetland",
            "latitude": 26.5775,
            "longitude": 93.1711,
            "area_sq_km": 160.0,
            "elevation_m": 74.0,
            "primary_focus": "Flood Susceptibility & Vegetation",
            "description": "Brahmaputra riverine grassland ecosystem monitored for seasonal channel shifting and riparian vegetation vigor.",
            "data_category": "DEMONSTRATION DATA",
            "ndvi_b": 0.610,
            "ndvi_a": 0.598,
            "risk_level": "Moderate",
            "risk_score": 61.0,
            "flood_level": "High",
            "flood_score": 79.4,
        },
        {
            "slug": "wayanad-ghats-fringe",
            "name": "Western Ghats — Wayanad Forest Fringe",
            "district": "Wayanad",
            "state": "Kerala",
            "country": "India",
            "region_type": "Montane Tropical Forest",
            "latitude": 11.6854,
            "longitude": 76.1320,
            "area_sq_km": 92.0,
            "elevation_m": 880.0,
            "primary_focus": "Deforestation & Vegetation Health",
            "description": "High-biodiversity Western Ghats escarpment monitored for canopy disturbance, plantation conversion, and steep-terrain runoff.",
            "data_category": "DEMONSTRATION DATA",
            "ndvi_b": 0.735,
            "ndvi_a": 0.692,
            "risk_level": "Moderate",
            "risk_score": 57.3,
            "flood_level": "Moderate",
            "flood_score": 49.5,
        },
    ]

    loc_objs = []
    for spec in locations_spec:
        loc = MonitoringLocation(
            slug=spec["slug"],
            name=spec["name"],
            district=spec["district"],
            state=spec["state"],
            country=spec["country"],
            region_type=spec["region_type"],
            latitude=spec["latitude"],
            longitude=spec["longitude"],
            boundary_geojson=_square_polygon(spec["latitude"], spec["longitude"]),
            area_sq_km=spec["area_sq_km"],
            elevation_m=spec["elevation_m"],
            primary_focus=spec["primary_focus"],
            description=spec["description"],
            data_category=spec["data_category"],
        )
        db.add(loc)
        db.flush()
        loc_objs.append((loc, spec))

        # Seed initial baseline analysis & risk assessment
        analysis = EnvironmentalAnalysis(
            location_id=loc.id,
            date_before=date.today() - timedelta(days=365),
            date_after=date.today() - timedelta(days=14),
            analysis_type="Multi-Module Baseline",
            mean_ndvi_before=spec["ndvi_b"],
            mean_ndvi_after=spec["ndvi_a"],
            ndvi_change_pct=round(((spec["ndvi_a"] - spec["ndvi_b"]) / spec["ndvi_b"]) * 100.0, 2),
            vegetation_loss_sq_km=round(spec["area_sq_km"] * 0.042, 2),
            urban_expansion_sq_km=round(spec["area_sq_km"] * (0.085 if "Urban" in spec["primary_focus"] else 0.015), 2),
            water_change_sq_km=round(-spec["area_sq_km"] * (0.038 if "Water" in spec["primary_focus"] else 0.008), 2),
            affected_area_sq_km=round(spec["area_sq_km"] * 0.06, 2),
            severity=spec["risk_level"],
            confidence_score=0.81,
            land_cover_breakdown=[],
            explanation_summary=f"Baseline multispectral comparison for {spec['name']} indicates measurable surface shifts aligned with {spec['primary_focus'].lower()}.",
            explanation_facts=[
                f"Mean NDVI shifted from {spec['ndvi_b']} to {spec['ndvi_a']}.",
                f"Region elevation averages {spec['elevation_m']} m across {spec['area_sq_km']} km².",
            ],
            possible_causes=[
                "Seasonal phenological variation and localized land-use transition.",
                "Require high-resolution optical verification for local enforcement.",
            ],
            data_category="DEMONSTRATION DATA",
            spatial_resolution_m=10.0,
        )
        db.add(analysis)

        risk = RiskAssessment(
            location_id=loc.id,
            overall_risk_level=spec["risk_level"],
            risk_score=spec["risk_score"],
            deforestation_risk=round(min(92.0, spec["risk_score"] * 0.92), 1),
            urban_pressure_risk=round(82.0 if "Urban" in spec["primary_focus"] else 38.0, 1),
            water_stress_risk=round(76.0 if "Water" in spec["primary_focus"] else 44.0, 1),
            flood_susceptibility_level=spec["flood_level"],
            flood_susceptibility_score=spec["flood_score"],
            historical_trend_slope=round((spec["ndvi_a"] - spec["ndvi_b"]) / 5.0, 5),
            model_confidence=0.79,
            supporting_indicators=[
                {"name": "Historical NDVI Shift", "value": f"{spec['ndvi_a'] - spec['ndvi_b']:+.3f}", "status": spec["risk_level"]},
                {"name": "Flood Susceptibility", "value": f"{spec['flood_score']}/100", "status": spec["flood_level"]},
            ],
            limitations="Seeded demonstration baseline; run live Satellite Analysis + Open-Meteo sync for updated scoring.",
            data_category="DEMONSTRATION DATA",
        )
        db.add(risk)

        # Seed baseline archive observation record
        db.add(
            SatelliteObservation(
                location_id=loc.id,
                scene_id=f"DEMO_S2A_{loc.slug.upper()[:10]}_{(date.today() - timedelta(days=14)).strftime('%Y%m%d')}",
                satellite_name="Sentinel-2 L2A",
                provider="Copernicus Archive Reference",
                acquisition_date=date.today() - timedelta(days=14),
                cloud_cover_pct=6.4,
                spatial_resolution_m=10.0,
                bands_available=["B02", "B03", "B04", "B08", "B11"],
                data_category="DEMONSTRATION DATA",
            )
        )

    # Seed Environmental Alerts across all 5 categories
    alerts_seed = [
        (
            loc_objs[1][0],
            "Deforestation Alerts",
            "High",
            "Canopy Loss Cluster Detected in Buxa Fringe Sector",
            "Multispectral NDVI differencing detected 4.9 km² of dense forest canopy reduction along the eastern buffer corridor.",
            4.92,
            0.84,
            "active",
            "TERRASCOPE Sentinel-2 NDVI Engine",
        ),
        (
            loc_objs[2][0],
            "Urban Expansion Alerts",
            "High",
            "Rapid Impervious Surface Growth in New Town Sector V–VI",
            "NDBI built-up index increased by +14.8% across 5.8 km² of formerly peri-urban cropland and open plots.",
            5.81,
            0.86,
            "active",
            "TERRASCOPE NDBI Classifier",
        ),
        (
            loc_objs[3][0],
            "Water Body Change Alerts",
            "Critical",
            "Surface Water Contraction in East Kolkata Ramsar Bheries",
            "NDWI water mask recorded a 3.23 km² reduction in open aquaculture pond extent compared to prior reference cycle.",
            3.23,
            0.82,
            "active",
            "TERRASCOPE NDWI Water Monitor",
        ),
        (
            loc_objs[4][0],
            "Flood Susceptibility Alerts",
            "High",
            "Elevated Monsoon Flood Susceptibility — Ghatal Basin",
            "Low basin elevation (11.2 m) combined with cumulative seasonal rainfall raises terrain flood susceptibility score to 86.2/100.",
            24.50,
            0.81,
            "active",
            "GradientBoosting Susceptibility + Open-Meteo",
        ),
        (
            loc_objs[0][0],
            "Vegetation Health Alerts",
            "Moderate",
            "Mangrove Canopy Stress Detected — Sundarbans South Block",
            "NDVI vigor dropped 7.5% across tidal mangrove fringes; potentially linked to salinity intrusion or seasonal leaf stress.",
            6.15,
            0.78,
            "active",
            "TERRASCOPE Vegetation Health Engine",
        ),
        (
            loc_objs[5][0],
            "Urban Expansion Alerts",
            "Moderate",
            "Industrial Corridor Footprint Expansion near Durgapur",
            "Built-up and barren extraction zones expanded by 2.4 km² along the Damodar valley transport spine.",
            2.40,
            0.79,
            "reviewed",
            "TERRASCOPE NDBI Classifier",
        ),
        (
            loc_objs[7][0],
            "Deforestation Alerts",
            "Moderate",
            "Escarpment Canopy Thinning — Wayanad Buffer Zone",
            "Localized vegetation decline observed over 2.1 km² on sloped terrain; field verification advised.",
            2.12,
            0.76,
            "reviewed",
            "TERRASCOPE Sentinel-2 NDVI Engine",
        ),
    ]

    for idx, (loc, cat, sev, title, desc, area, conf, status, src) in enumerate(alerts_seed):
        db.add(
            EnvironmentalAlert(
                location_id=loc.id,
                category=cat,
                severity=sev,
                title=title,
                description=desc,
                affected_area_sq_km=area,
                latitude=loc.latitude + (idx % 3 - 1) * 0.012,
                longitude=loc.longitude + (idx % 2 - 0.5) * 0.014,
                confidence_score=conf,
                status=status,
                reviewed_by="Dr. Ananya Sen" if status == "reviewed" else None,
                reviewed_at=datetime.utcnow() - timedelta(days=2) if status == "reviewed" else None,
                data_category="DEMONSTRATION DATA",
                source_name=src,
                detected_at=datetime.utcnow() - timedelta(hours=idx * 9 + 3),
            )
        )

    db.commit()
