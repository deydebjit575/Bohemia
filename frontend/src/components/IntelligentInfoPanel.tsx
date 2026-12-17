import React from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowUpRight,
  BrainCircuit,
  Calendar,
  CloudRain,
  Compass,
  FileText,
  Info,
  Loader2,
  Satellite,
  ShieldAlert,
  Trees,
} from 'lucide-react'
import { DataBadge } from './DataBadge'
import type { AutomatedLayerResponse, LocationItem, WeatherSnapshot } from '../types/api'

interface Props {
  location: LocationItem | null
  layerData: AutomatedLayerResponse | null
  loadingLayer: boolean
  weather: WeatherSnapshot | null
  selectedHotspot: Record<string, any> | null
}

export const IntelligentInfoPanel: React.FC<Props> = ({
  location,
  layerData,
  loadingLayer,
  weather,
  selectedHotspot,
}) => {
  if (!location) {
    return (
      <div className="rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-6 text-center text-sm text-[#A7B8B5]">
        Select a monitored region on the map to launch automated satellite layer analysis.
      </div>
    )
  }

  const stats = layerData?.statistics
  const risk = stats?.risk_classification || location.latest_risk_level || 'Moderate'
  const riskStyles =
    risk === 'Critical' || risk === 'High'
      ? 'bg-[#E76F65]/20 text-[#E76F65] border-[#E76F65]/40'
      : risk === 'Moderate'
      ? 'bg-[#F2B65D]/20 text-[#F2B65D] border-[#F2B65D]/40'
      : 'bg-[#123B3A] text-[#75B989] border-[#75B989]/40'

  return (
    <div className="rounded-2xl border border-[#A7B8B5]/20 bg-[#0B1724] p-5 space-y-4 shadow-xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-[#A7B8B5]/15 pb-3">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#20C9C3]">
            Intelligent Information Panel
          </span>
          <h2 className="mt-0.5 font-display text-lg font-bold text-[#F1F5F3]">
            {location.name}
          </h2>
          <p className="text-xs text-[#A7B8B5]">
            {location.district ? `${location.district}, ` : ''}
            {location.state}, {location.country} · {location.latitude.toFixed(3)}°N,{' '}
            {location.longitude.toFixed(3)}°E
          </p>
        </div>
        {layerData && <DataBadge category={layerData.provenance.data_category} compact />}
      </div>

      {/* Selected Analysis Type & Observation Dates */}
      <div className="rounded-xl border border-[#A7B8B5]/15 bg-[#182A38] p-3 text-xs space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#A7B8B5]">Selected Analysis:</span>
          <span className="font-semibold text-[#20C9C3]">
            {layerData?.analysis_label || 'Loading...'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1 text-[#A7B8B5]">
            <Calendar className="h-3 w-3 text-[#20C9C3]" /> Observation Period:
          </span>
          <span className="font-mono text-[#F1F5F3]">
            {layerData ? `${layerData.provenance.date_before} → ${layerData.provenance.date_after}` : '—'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#A7B8B5]">Risk Classification:</span>
          <span className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${riskStyles}`}>
            {risk}
          </span>
        </div>
      </div>

      {/* Selected Vector Hotspot Callout */}
      {selectedHotspot && (
        <div className="rounded-xl border border-[#20C9C3]/45 bg-[#123B3A] p-3 text-xs">
          <p className="font-semibold text-[#20C9C3]">
            Selected Cluster: {selectedHotspot.name}
          </p>
          <p className="mt-0.5 text-[#F1F5F3]">
            Cluster Area: <span className="font-mono">{selectedHotspot.area_sq_km} km²</span> ·
            Severity: <span className="font-semibold">{selectedHotspot.severity}</span>
          </p>
        </div>
      )}

      {loadingLayer ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-[#A7B8B5]/15 bg-[#182A38] py-8 text-xs text-[#20C9C3]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Running multispectral pipeline &amp; generating layer statistics...
        </div>
      ) : stats ? (
        <>
          {/* Core Calculated Metrics Grid */}
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-[#A7B8B5]/15 bg-[#182A38] p-3">
              <div className="flex items-center gap-1 text-[#A7B8B5]">
                <Trees className="h-3.5 w-3.5 text-[#75B989]" />
                <span>Vegetation Coverage</span>
              </div>
              <p className="mt-1 font-display text-lg font-bold text-[#75B989]">
                {stats.vegetation_coverage_pct}%
              </p>
              <p className="text-[10px] text-[#A7B8B5]">
                Dense canopy: {stats.forest_coverage_pct}%
              </p>
            </div>

            <div className="rounded-xl border border-[#A7B8B5]/15 bg-[#182A38] p-3">
              <div className="flex items-center gap-1 text-[#A7B8B5]">
                <Activity className="h-3.5 w-3.5 text-[#20C9C3]" />
                <span>NDVI Statistics</span>
              </div>
              <p className="mt-1 font-display text-lg font-bold text-[#F1F5F3]">
                {stats.mean_ndvi_after}{' '}
                <span
                  className={`font-mono text-xs ${
                    stats.ndvi_change_pct < 0 ? 'text-[#E76F65]' : 'text-[#75B989]'
                  }`}
                >
                  ({stats.ndvi_change_pct >= 0 ? '+' : ''}
                  {stats.ndvi_change_pct}%)
                </span>
              </p>
              <p className="font-mono text-[10px] text-[#A7B8B5]">
                Prev: {stats.mean_ndvi_before} · [{stats.min_ndvi_after}, {stats.max_ndvi_after}]
              </p>
            </div>

            <div className="rounded-xl border border-[#A7B8B5]/15 bg-[#182A38] p-3">
              <div className="flex items-center gap-1 text-[#A7B8B5]">
                <ShieldAlert className="h-3.5 w-3.5 text-[#F2B65D]" />
                <span>Area Affected</span>
              </div>
              <p className="mt-1 font-display text-lg font-bold text-[#F2B65D]">
                {stats.affected_area_sq_km} km²
              </p>
              <p className="text-[10px] text-[#A7B8B5]">
                AOI Total: {location.area_sq_km} km²
              </p>
            </div>

            <div className="rounded-xl border border-[#A7B8B5]/15 bg-[#182A38] p-3">
              <div className="flex items-center gap-1 text-[#A7B8B5]">
                <CloudRain className="h-3.5 w-3.5 text-[#20C9C3]" />
                <span>Water &amp; Climate</span>
              </div>
              <p className="mt-1 font-display text-lg font-bold text-[#20C9C3]">
                {stats.water_area_after_sq_km} km²
              </p>
              <p className="text-[10px] text-[#A7B8B5]">
                Prev: {stats.water_area_before_sq_km} km² · 90d rain {stats.rainfall_90d_mm} mm
              </p>
            </div>
          </div>

          {/* Elevation & Live Weather Strip */}
          <div className="flex items-center justify-between rounded-xl border border-[#A7B8B5]/15 bg-[#182A38] px-3 py-2 text-[11px] text-[#A7B8B5]">
            <span className="flex items-center gap-1">
              <Compass className="h-3.5 w-3.5 text-[#75B989]" />
              Elev: <strong className="text-[#F1F5F3]">{stats.mean_elevation_m} m</strong>
            </span>
            <span>
              Built-up: <strong className="text-[#F1F5F3]">{stats.built_up_sq_km} km²</strong>
            </span>
            <span>
              Temp: <strong className="text-[#F1F5F3]">{weather?.temperature_c ?? '—'}°C</strong>
            </span>
          </div>

          {/* AI-Generated Grounded Explanation */}
          <div className="rounded-xl border border-[#20C9C3]/30 bg-[#123B3A]/75 p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#20C9C3]">
              <BrainCircuit className="h-4 w-4" />
              AI Environmental Explanation
            </div>
            <p className="text-xs leading-relaxed text-[#F1F5F3]">{layerData?.explanation}</p>
          </div>

          {layerData?.disclaimer && (
            <div className="flex items-start gap-2 rounded-xl border border-[#F2B65D]/35 bg-[#F2B65D]/10 p-3 text-[11px] text-[#F2B65D]">
              <Info className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{layerData.disclaimer}</span>
            </div>
          )}

          {layerData?.provenance.missing_data_warning && (
            <p className="text-[11px] text-[#F2B65D]">
              {layerData.provenance.missing_data_warning}
            </p>
          )}
        </>
      ) : null}

      {/* Deep-Dive Actions */}
      <div className="grid grid-cols-1 gap-2 pt-1">
        <Link
          to={`/analysis?locationId=${location.id}`}
          className="flex items-center justify-center gap-2 rounded-xl bg-[#20C9C3] px-4 py-2.5 text-xs font-semibold text-[#0B1724] transition hover:bg-[#34dcd6]"
        >
          <Satellite className="h-4 w-4" />
          Open Full Comparison &amp; Band Analysis
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
        <div className="grid grid-cols-2 gap-2">
          <Link
            to={`/risk?locationId=${location.id}`}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-[#A7B8B5]/25 bg-[#182A38] px-3 py-2 text-xs font-medium text-[#F1F5F3] hover:border-[#20C9C3]"
          >
            <Activity className="h-3.5 w-3.5 text-[#20C9C3]" />
            Predictive Risk
          </Link>
          <Link
            to={`/reports?locationId=${location.id}`}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-[#A7B8B5]/25 bg-[#182A38] px-3 py-2 text-xs font-medium text-[#F1F5F3] hover:border-[#20C9C3]"
          >
            <FileText className="h-3.5 w-3.5 text-[#20C9C3]" />
            Export PDF
          </Link>
        </div>
      </div>
    </div>
  )
}
