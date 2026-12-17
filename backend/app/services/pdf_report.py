import io
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict

os.environ.setdefault("MPLCONFIGDIR", str(Path(__file__).resolve().parent.parent.parent / "assets_cache" / "mpl"))
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    Image as RLImage,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)


def _make_chart_png(analysis_data: Dict[str, Any]) -> io.BytesIO:
    """Render a crisp dark-slate environmental summary chart using Matplotlib."""
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(9.2, 3.2), dpi=150)
    fig.patch.set_facecolor("#F8FAFC")

    # Left: Land Cover Before vs After
    lc = analysis_data.get("land_cover_breakdown", [])
    labels = [item["class_name"].split("/")[0].strip()[:14] for item in lc]
    before_vals = [item["before_pct"] for item in lc]
    after_vals = [item["after_pct"] for item in lc]
    x = range(len(labels))
    width = 0.36
    ax1.bar([i - width / 2 for i in x], before_vals, width, label="Before", color="#123B3A")
    ax1.bar([i + width / 2 for i in x], after_vals, width, label="After", color="#20C9C3")
    ax1.set_xticks(list(x))
    ax1.set_xticklabels(labels, rotation=22, ha="right", fontsize=7.5)
    ax1.set_ylabel("Share (%)", fontsize=8)
    ax1.set_title("Land Cover Distribution (%)", fontsize=9.5, fontweight="bold", color="#101C2C")
    ax1.legend(fontsize=7.5, frameon=False)
    ax1.grid(axis="y", linestyle="--", alpha=0.35)

    # Right: NDVI Trajectory
    ts = analysis_data.get("ndvi_timeseries", [])
    dates = [pt["date"][2:7] for pt in ts]
    ndvis = [pt["mean_ndvi"] for pt in ts]
    ax2.plot(dates, ndvis, marker="o", linewidth=2.2, color="#75B989")
    ax2.fill_between(dates, ndvis, min(ndvis) - 0.05 if ndvis else 0, color="#75B989", alpha=0.20)
    ax2.set_title("Mean NDVI Temporal Trajectory", fontsize=9.5, fontweight="bold", color="#101C2C")
    ax2.set_ylabel("NDVI", fontsize=8)
    ax2.tick_params(axis="x", labelsize=7.5)
    ax2.grid(True, linestyle="--", alpha=0.35)

    plt.tight_layout()
    buf = io.BytesIO()
    fig.savefig(buf, format="png", bbox_inches="tight")
    plt.close(fig)
    buf.seek(0)
    return buf


def generate_environmental_pdf(
    output_path: Path,
    report_code: str,
    location: Dict[str, Any],
    analysis: Dict[str, Any],
    risk: Dict[str, Any],
    weather: Dict[str, Any],
) -> int:
    """Create a professional multi-section TERRASCOPE AI PDF intelligence report."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    doc = SimpleDocTemplate(
        str(output_path),
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "TerraTitle",
        parent=styles["Heading1"],
        fontSize=18,
        textColor=colors.HexColor("#101C2C"),
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "TerraSub",
        parent=styles["Normal"],
        fontSize=9.5,
        textColor=colors.HexColor("#123B3A"),
        spaceAfter=10,
    )
    h2_style = ParagraphStyle(
        "TerraH2",
        parent=styles["Heading2"],
        fontSize=12,
        textColor=colors.HexColor("#0F172A"),
        spaceBefore=10,
        spaceAfter=5,
    )
    body_style = ParagraphStyle(
        "TerraBody",
        parent=styles["Normal"],
        fontSize=9.5,
        leading=13.5,
        textColor=colors.HexColor("#1E293B"),
    )
    small_style = ParagraphStyle(
        "TerraSmall",
        parent=styles["Normal"],
        fontSize=8.2,
        leading=11.5,
        textColor=colors.HexColor("#475569"),
    )

    story = []
    # Header Banner
    story.append(Paragraph("TERRASCOPE AI — ENVIRONMENTAL INTELLIGENCE REPORT", title_style))
    story.append(
        Paragraph(
            f"Observe Earth. Understand Change. Predict Tomorrow.  |  Report ID: <b>{report_code}</b>  |  "
            f"Generated: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}",
            subtitle_style,
        )
    )

    # Location & Observation Metadata Table
    meta_rows = [
        ["Monitored Region", f"{location['name']} ({location.get('district') or ''}, {location.get('state') or 'India'})",
         "Coordinates", f"{location['latitude']:.4f}°N, {location['longitude']:.4f}°E"],
        ["Observation Period", f"{analysis['date_before']} to {analysis['date_after']}",
         "Spatial Footprint", f"{location['area_sq_km']} km² (10m Sentinel-2 Res.)"],
        ["Data Classification", analysis["provenance"]["data_category"],
         "Analysis Confidence", f"{int(analysis['confidence_score'] * 100)}%"],
        ["Satellite References", f"{analysis['scene_before_id'][:26]} / {analysis['scene_after_id'][:26]}",
         "Elevation / 90d Rain", f"{weather.get('elevation_m', 'N/A')} m / {weather.get('precipitation_90d_mm', 'N/A')} mm"],
    ]
    meta_tbl = Table(meta_rows, colWidths=[34 * mm, 58 * mm, 34 * mm, 52 * mm])
    meta_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#ECFDF5")),
                ("BACKGROUND", (2, 0), (2, -1), colors.HexColor("#ECFDF5")),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.2),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(meta_tbl)
    story.append(Spacer(1, 8))

    # Detected Environmental Changes (5 Modules)
    story.append(Paragraph("1. Multi-Module Satellite Change Summary", h2_style))
    defor = analysis["deforestation"]
    urban = analysis["urban_expansion"]
    water = analysis["water_body"]
    flood = analysis["flood_susceptibility"]
    veg = analysis["vegetation_health"]

    mod_rows = [
        ["Module", "Key Quantitative Findings", "Status / Severity"],
        [
            "Deforestation Detection",
            f"Vegetation loss: {defor['vegetation_loss_pct']}% ({defor['affected_area_sq_km']} km² / {defor['affected_hectares']} ha) across {defor['hotspot_clusters']} cluster(s).",
            f"{defor['severity']} ({int(defor['confidence_score']*100)}% conf.)",
        ],
        [
            "Urban Expansion",
            f"Built-up growth: +{urban['newly_built_up_sq_km']} km² (+{urban['expansion_rate_pct']}%); NDBI {urban['mean_ndbi_before']} -> {urban['mean_ndbi_after']}.",
            f"{urban['settlement_clusters']} cluster(s)",
        ],
        [
            "Water Body Change",
            f"Water extent: {water['water_area_before_sq_km']} -> {water['water_area_after_sq_km']} km² (delta {water['water_change_sq_km']:+} km²).",
            water["trend_status"],
        ],
        [
            "Flood Susceptibility",
            f"Score {flood['susceptibility_score']}/100 (Elev: {flood['elevation_m']} m, 90d rain: {flood['rainfall_90d_mm']} mm, Impervious: {flood['impervious_surface_pct']}%).",
            f"{flood['susceptibility_level']} Susceptibility",
        ],
        [
            "Vegetation Health (NDVI)",
            f"Mean NDVI: {veg['mean_ndvi_before']} -> {veg['mean_ndvi_after']} ({veg['ndvi_change_pct']:+}%); Healthy: {veg['healthy_vegetation_pct']}%, Stressed: {veg['stressed_vegetation_pct']}%.",
            "NDVI = (NIR - RED)/(NIR + RED)",
        ],
    ]
    mod_tbl = Table(mod_rows, colWidths=[38 * mm, 102 * mm, 38 * mm])
    mod_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#101C2C")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.2),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(mod_tbl)
    story.append(Spacer(1, 8))

    # Supporting Charts
    story.append(Paragraph("2. Supporting Spectral & Land-Cover Visualizations", h2_style))
    chart_buf = _make_chart_png(analysis)
    story.append(RLImage(chart_buf, width=176 * mm, height=61 * mm))
    story.append(Spacer(1, 6))

    # Explainable AI & Risk Assessment
    story.append(Paragraph("3. Explainable AI Assessment — \"WHY DID THIS CHANGE?\"", h2_style))
    xai = analysis["explanation"]
    story.append(Paragraph(xai["narrative"], body_style))
    story.append(Spacer(1, 4))
    story.append(Paragraph("<b>Observed Facts:</b> " + " ".join(xai["detected_facts"]), small_style))
    story.append(Spacer(1, 3))
    story.append(Paragraph("<b>Possible Contributing Causes (Non-Exhaustive):</b> " + " ".join(xai["possible_causes"]), small_style))
    story.append(Spacer(1, 6))

    story.append(Paragraph("4. Predictive Environmental Risk & Recommended Actions", h2_style))
    story.append(
        Paragraph(
            f"Overall Predictive Risk Level: <b>{risk['overall_risk_level']}</b> (Score: {risk['risk_score']}/100, "
            f"Model Confidence: {int(risk['model_confidence']*100)}%, Trend: {risk['trend_direction']}).",
            body_style,
        )
    )
    story.append(Spacer(1, 4))
    for rec in xai["recommended_verification"]:
        story.append(Paragraph(f"• {rec}", small_style))

    # Data Sources & Limitations
    story.append(Paragraph("5. Data Sources, Transparency & Limitations", h2_style))
    story.append(
        Paragraph(
            "<b>Data Sources:</b> Copernicus Sentinel-2 L2A (Element84 Earth Search STAC), Open-Meteo Weather/Archive/Elevation APIs, "
            "OpenStreetMap Nominatim, and NASA FIRMS (when configured). Multispectral NDVI is strictly computed from B08 (NIR) and B04 (Red) bands.",
            small_style,
        )
    )
    story.append(Spacer(1, 3))
    story.append(
        Paragraph(
            f"<b>Limitations & Disclaimers:</b> {risk['limitations']} {flood['disclaimer']}",
            small_style,
        )
    )

    doc.build(story)
    return output_path.stat().st_size
