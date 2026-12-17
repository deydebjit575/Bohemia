from datetime import date
import numpy as np
from fastapi.testclient import TestClient
from app.main import app
from app.ml.spectral_engine import compute_spectral_indices, process_change_detection


def test_ndvi_uses_multispectral_nir_and_red_only():
    cube = {
        "B02": np.full((8, 8), 0.04, dtype=np.float32),
        "B03": np.full((8, 8), 0.06, dtype=np.float32),
        "B04": np.full((8, 8), 0.05, dtype=np.float32),
        "B08": np.full((8, 8), 0.45, dtype=np.float32),
        "B11": np.full((8, 8), 0.14, dtype=np.float32),
    }
    indices = compute_spectral_indices(cube)
    expected_ndvi = (0.45 - 0.05) / (0.45 + 0.05)
    assert np.allclose(indices["NDVI"], expected_ndvi, atol=1e-4)


def test_spectral_change_pipeline_outputs_valid_metrics():
    res = process_change_detection(
        lat=22.5867,
        lon=88.4750,
        area_sq_km=68.4,
        primary_focus="Urban Expansion",
        date_before=date(2024, 1, 15),
        date_after=date(2025, 11, 20),
    )
    assert -1.0 <= res["mean_ndvi_before"] <= 1.0
    assert -1.0 <= res["mean_ndvi_after"] <= 1.0
    assert res["image_before_rgb"].startswith("data:image/png;base64,")
    assert res["image_change_overlay"].startswith("data:image/png;base64,")
    assert len(res["land_cover_breakdown"]) == 5


def test_api_endpoints_and_automated_layers_end_to_end():
    with TestClient(app) as client:
        health = client.get("/health")
        assert health.status_code == 200
        assert health.json()["service"] == "TERRASCOPE AI"

        demo_auth = client.post("/api/v1/auth/demo-login")
        assert demo_auth.status_code == 200
        assert "access_token" in demo_auth.json()

        locs = client.get("/api/v1/locations")
        assert locs.status_code == 200
        items = locs.json()
        assert len(items) >= 8
        wb_items = [x for x in items if x["state"] == "West Bengal"]
        assert len(wb_items) >= 5

        overview = client.get("/api/v1/dashboard/overview")
        assert overview.status_code == 200
        ov_json = overview.json()
        assert "total_monitored_area" in ov_json["cards"]
        assert "forest_coverage_pct" in ov_json["cards"]
        assert "recent_observations" in ov_json

        # Verify all 5 automated raster/vector map layers
        for lyr in ["vegetation", "deforestation", "water", "urban", "flood"]:
            lyr_resp = client.post(
                "/api/v1/layers/generate",
                json={
                    "location_id": items[0]["id"],
                    "layer_type": lyr,
                    "date_before": "2024-02-15",
                    "date_after": "2025-11-20",
                },
            )
            assert lyr_resp.status_code == 200
            lj = lyr_resp.json()
            assert lj["raster_data_url"].startswith("data:image/png;base64,")
            assert len(lj["bounds"]) == 2
            assert len(lj["legend"]) >= 2
            assert "statistics" in lj
            assert lj["explanation"]
            if lyr == "flood":
                assert "NOT real-time active floodwater" in (lj["disclaimer"] or "")

        alerts = client.get("/api/v1/alerts")
        assert alerts.status_code == 200
        assert len(alerts.json()) >= 5

        first_alert_id = alerts.json()[0]["id"]
        rev = client.patch(
            f"/api/v1/alerts/{first_alert_id}/review",
            json={"status": "reviewed", "reviewer_name": "Test Officer"},
        )
        assert rev.status_code == 200
        assert rev.json()["status"] == "reviewed"

        # Run full satellite change analysis
        analysis_resp = client.post(
            "/api/v1/analysis/run",
            json={
                "location_id": items[0]["id"],
                "date_before": "2024-02-10",
                "date_after": "2025-11-15",
            },
        )
        assert analysis_resp.status_code == 200
        data = analysis_resp.json()
        assert "deforestation" in data
        assert "flood_susceptibility" in data
        assert "explanation" in data
        assert "NOT real-time active floodwater" in data["flood_susceptibility"]["disclaimer"]

        # Generate & download PDF report
        rep_resp = client.post(
            "/api/v1/reports/generate",
            json={
                "location_id": items[0]["id"],
                "date_before": "2024-02-10",
                "date_after": "2025-11-15",
            },
        )
        assert rep_resp.status_code == 200
        rep_data = rep_resp.json()
        dl = client.get(rep_data["download_url"])
        assert dl.status_code == 200
        assert dl.headers["content-type"] == "application/pdf"
        assert dl.content[:4] == b"%PDF"
