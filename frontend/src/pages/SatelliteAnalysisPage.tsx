import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Activity,
  BrainCircuit,
  Calendar,
  Download,
  Eye,
  Flame,
  Layers,
  Loader2,
  Satellite,
  Search,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '../api/client'
import { BeforeAfterSlider } from '../components/BeforeAfterSlider'
import { DataBadge } from '../components/DataBadge'
import type {
  ChangeAnalysisResponse,
  GeocodeResult,
  LocationItem,
  SatelliteScene,
} from '../types/api'

type ViewMode = 'rgb' | 'ndvi' | 'overlay' | 'landcover'

export const SatelliteAnalysisPage: React.FC = () => {
  const [searchParams] = useSearchParams()
  const initialLocId = Number(searchParams.get('locationId')) || 0

  const [locations, setLocations] = useState<LocationItem[]>([])
  const [selectedLocId, setSelectedLocId] = useState<number>(initialLocId)
  const [dateBefore, setDateBefore] = useState('2024-02-15')
  const [dateAfter, setDateAfter] = useState('2025-11-20')
  const [scenes, setScenes] = useState<SatelliteScene[]>([])
  const [scenesWarning, setScenesWarning] = useState<string | null>(null)
  const [loadingScenes, setLoadingScenes] = useState(false)
  const [running, setRunning] = useState(false)
  const [analysis, setAnalysis] = useState<ChangeAnalysisResponse | null>(null)
  const [viewMode, setViewMode] = useState<ViewMode>('rgb')
  const [searchQ, setSearchQ] = useState('')
  const [searchResults, setSearchResults] = useState<GeocodeResult[]>([])
  const [exportingPdf, setExportingPdf] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.getLocations().then((locs) => {
      setLocations(locs)
      if (!selectedLocId && locs.length > 0) {
        setSelectedLocId(locs[0].id)
      }
    })
  }, [])

  useEffect(() => {
    if (!selectedLocId) return
    setLoadingScenes(true)
    api
      .getSatelliteScenes(selectedLocId, dateBefore, dateAfter)
      .then((res) => {
        setScenes(res.scenes)
        setScenesWarning(res.provenance?.missing_data_warning || null)
      })
      .catch(() => {})
      .finally(() => setLoadingScenes(false))
  }, [selectedLocId])

  const handleRunAnalysis = async (locId = selectedLocId) => {
    if (!locId) return
    setRunning(true)
    setError(null)
    try {
      const res = await api.runAnalysis({
        location_id: locId,
        date_before: dateBefore,
        date_after: dateAfter,
        scene_before_id: scenes[scenes.length - 1]?.scene_id,
        scene_after_id: scenes[0]?.scene_id,
      })
      setAnalysis(res)
    } catch (err: any) {
      setError(err.message || 'Analysis failed')
    } finally {
      setRunning(false)
    }
  }

  useEffect(() => {
    if (selectedLocId && !analysis) {
      handleRunAnalysis(selectedLocId)
    }
  }, [selectedLocId])

  const handlePlaceSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (searchQ.trim().length < 2) return
    try {
      const res = await api.searchPlaces(searchQ.trim())
      setSearchResults(res)
    } catch {}
  }

  const handlePickPlace = async (geo: GeocodeResult) => {
    const loc = await api.createOrSelectCustomLocation({
      name: geo.name,
      district: geo.district,
      state: geo.state,
      country: geo.country,
      latitude: geo.latitude,
      longitude: geo.longitude,
    })
    setLocations((prev) => (prev.some((p) => p.id === loc.id) ? prev : [loc, ...prev]))
    setSelectedLocId(loc.id)
    setSearchResults([])
    setSearchQ('')
    await handleRunAnalysis(loc.id)
  }

  const handleExportPdf = async () => {
    if (!selectedLocId) return
    setExportingPdf(true)
    try {
      const rep = await api.generateReport({
        location_id: selectedLocId,
        date_before: dateBefore,
        date_after: dateAfter,
      })
      window.open(api.getReportDownloadUrl(rep.id), '_blank')
    } catch (err: any) {
      setError(err.message)
    } finally {
      setExportingPdf(false)
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="font-mono text-xs uppercase tracking-widest text-[#20C9C3]">
            Multispectral Earth Observation Engine
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#F1F5F3] sm:text-3xl">
            Satellite Image &amp; Change Detection Analysis
          </h1>
          <p className="mt-1 text-sm text-[#A7B8B5]">
            Computes NDVI = (NIR - RED) / (NIR + RED), NDWI, NDBI &amp; RandomForest land-cover classification
          </p>
        </div>

        {/* Location quick search */}
        <form onSubmit={handlePlaceSearch} className="relative w-full lg:w-80">
          <div className="flex items-center overflow-hidden rounded-xl border border-[#A7B8B5]/25 bg-[#182A38] focus-within:border-[#20C9C3]">
            <Search className="ml-3 h-4 w-4 text-[#A7B8B5]" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Search city / district / lat,lon..."
              className="w-full bg-transparent px-2.5 py-2 text-xs text-[#F1F5F3] placeholder-[#A7B8B5]/70 focus:outline-none"
            />
            <button
              type="submit"
              className="bg-[#20C9C3] px-3 py-2 text-xs font-semibold text-[#0B1724] hover:bg-[#34dcd6]"
            >
              Find
            </button>
          </div>
          {searchResults.length > 0 && (
            <div className="absolute right-0 left-0 z-30 mt-1 max-h-56 overflow-y-auto rounded-xl border border-[#A7B8B5]/25 bg-[#0B1724] p-1 shadow-2xl">
              {searchResults.map((r, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => handlePickPlace(r)}
                  className="block w-full rounded-lg px-3 py-2 text-left text-xs text-[#F1F5F3] hover:bg-[#182A38]"
                >
                  <span className="font-semibold">{r.name}</span>
                  <span className="block truncate text-[11px] text-[#A7B8B5]">{r.display_name}</span>
                </button>
              ))}
            </div>
          )}
        </form>
      </div>

      {/* Controls Bar */}
      <div className="grid gap-3 rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <div className="lg:col-span-2">
          <label className="mb-1.5 block text-xs font-medium text-[#A7B8B5]">
            Monitoring Region
          </label>
          <select
            value={selectedLocId}
            onChange={(e) => setSelectedLocId(Number(e.target.value))}
            className="w-full rounded-xl border border-[#A7B8B5]/25 bg-[#0B1724] px-3 py-2.5 text-sm text-[#F1F5F3] focus:border-[#20C9C3] focus:outline-none"
          >
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name} ({loc.state || loc.country})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1 text-xs font-medium text-[#A7B8B5]">
            <Calendar className="h-3.5 w-3.5 text-[#20C9C3]" /> Earlier Observation
          </label>
          <input
            type="date"
            value={dateBefore}
            onChange={(e) => setDateBefore(e.target.value)}
            className="w-full rounded-xl border border-[#A7B8B5]/25 bg-[#0B1724] px-3 py-2 text-sm text-[#F1F5F3] focus:border-[#20C9C3] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1 text-xs font-medium text-[#A7B8B5]">
            <Calendar className="h-3.5 w-3.5 text-[#75B989]" /> Later Observation
          </label>
          <input
            type="date"
            value={dateAfter}
            onChange={(e) => setDateAfter(e.target.value)}
            className="w-full rounded-xl border border-[#A7B8B5]/25 bg-[#0B1724] px-3 py-2 text-sm text-[#F1F5F3] focus:border-[#20C9C3] focus:outline-none"
          />
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => handleRunAnalysis()}
            disabled={running}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#20C9C3] px-4 py-2.5 text-sm font-semibold text-[#0B1724] transition hover:bg-[#34dcd6] disabled:opacity-60"
          >
            {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Satellite className="h-4 w-4" />}
            {running ? 'Processing...' : 'Run Detection'}
          </button>
          <button
            onClick={handleExportPdf}
            disabled={exportingPdf || !analysis}
            title="Generate & Download PDF Report"
            className="flex items-center justify-center rounded-xl border border-[#20C9C3]/40 bg-[#123B3A] px-3 py-2.5 text-[#20C9C3] transition hover:border-[#20C9C3] disabled:opacity-40"
          >
            {exportingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#E76F65]/45 bg-[#E76F65]/15 px-4 py-3 text-sm text-[#F1F5F3]">
          {error}
        </div>
      )}

      {/* Available Sentinel-2 STAC Scenes Strip */}
      <div className="rounded-2xl border border-[#A7B8B5]/15 bg-[#0B1724] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Satellite className="h-4 w-4 text-[#20C9C3]" />
            <h2 className="text-sm font-semibold text-[#F1F5F3]">
              Available Sentinel-2 L2A Scenes (STAC Catalog)
            </h2>
          </div>
          {loadingScenes ? (
            <span className="text-xs text-[#A7B8B5]">Querying Element84 Earth Search STAC...</span>
          ) : scenes[0] ? (
            <DataBadge category={scenes[0].data_category} compact />
          ) : null}
        </div>
        {scenesWarning && (
          <p className="mt-1.5 text-xs text-[#F2B65D]">{scenesWarning}</p>
        )}
        <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
          {scenes.slice(0, 6).map((sc) => (
            <div
              key={sc.scene_id}
              className="min-w-[220px] rounded-xl border border-[#A7B8B5]/15 bg-[#182A38] p-2.5 text-xs"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono font-semibold text-[#20C9C3]">{sc.acquisition_date}</span>
                <span className="text-[11px] text-[#A7B8B5]">Cloud: {sc.cloud_cover_pct ?? '—'}%</span>
              </div>
              <p className="mt-1 truncate font-mono text-[10px] text-[#A7B8B5]">{sc.scene_id}</p>
              <p className="mt-1 text-[10px] text-[#75B989]">{sc.spatial_resolution_m}m · {sc.bands_available.length} bands</p>
            </div>
          ))}
        </div>
      </div>

      {analysis && (
        <>
          {/* Provenance Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#A7B8B5]/15 bg-[#123B3A] px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <DataBadge category={analysis.provenance.data_category} />
              <span className="text-[#F1F5F3]">
                Source: <strong>{analysis.provenance.source_name}</strong>
              </span>
              <span className="font-mono text-[#A7B8B5]">
                Res: {analysis.provenance.spatial_resolution_m}m
              </span>
            </div>
            <span className="font-mono text-[#20C9C3]">
              Analysis Confidence: {Math.round(analysis.confidence_score * 100)}%
            </span>
          </div>

          {analysis.provenance.missing_data_warning && (
            <p className="rounded-xl border border-[#F2B65D]/35 bg-[#F2B65D]/10 px-4 py-2 text-xs text-[#F2B65D]">
              {analysis.provenance.missing_data_warning}
            </p>
          )}

          {/* Before / After Comparison + Multispectral Views */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-6 rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-[#F1F5F3]">
                  <Eye className="h-4 w-4 text-[#20C9C3]" />
                  Before &amp; After Slider
                </h2>
                <div className="flex rounded-lg border border-[#A7B8B5]/20 bg-[#0B1724] p-0.5 text-xs">
                  <button
                    onClick={() => setViewMode('rgb')}
                    className={`rounded-md px-2.5 py-1 transition ${
                      viewMode === 'rgb' ? 'bg-[#20C9C3] text-[#0B1724] font-semibold' : 'text-[#A7B8B5]'
                    }`}
                  >
                    True Color
                  </button>
                  <button
                    onClick={() => setViewMode('ndvi')}
                    className={`rounded-md px-2.5 py-1 transition ${
                      viewMode === 'ndvi' ? 'bg-[#20C9C3] text-[#0B1724] font-semibold' : 'text-[#A7B8B5]'
                    }`}
                  >
                    NDVI Band Map
                  </button>
                  <button
                    onClick={() => setViewMode('overlay')}
                    className={`rounded-md px-2.5 py-1 transition ${
                      viewMode === 'overlay' ? 'bg-[#20C9C3] text-[#0B1724] font-semibold' : 'text-[#A7B8B5]'
                    }`}
                  >
                    Change Overlay
                  </button>
                  <button
                    onClick={() => setViewMode('landcover')}
                    className={`rounded-md px-2.5 py-1 transition ${
                      viewMode === 'landcover' ? 'bg-[#20C9C3] text-[#0B1724] font-semibold' : 'text-[#A7B8B5]'
                    }`}
                  >
                    Land Cover
                  </button>
                </div>
              </div>

              {viewMode === 'rgb' && (
                <BeforeAfterSlider
                  beforeSrc={analysis.image_before_rgb}
                  afterSrc={analysis.image_after_rgb}
                  beforeLabel={`Earlier (${analysis.date_before})`}
                  afterLabel={`Later (${analysis.date_after})`}
                />
              )}
              {viewMode === 'ndvi' && (
                <BeforeAfterSlider
                  beforeSrc={analysis.image_ndvi_before}
                  afterSrc={analysis.image_ndvi_after}
                  beforeLabel={`NDVI Before (${analysis.vegetation_health.mean_ndvi_before})`}
                  afterLabel={`NDVI After (${analysis.vegetation_health.mean_ndvi_after})`}
                />
              )}
              {viewMode === 'overlay' && (
                <div className="space-y-2.5">
                  <img
                    src={analysis.image_change_overlay}
                    alt="Detected environmental change overlay"
                    className="aspect-square w-full rounded-xl border border-[#A7B8B5]/20 object-cover"
                  />
                  <div className="flex flex-wrap gap-4 text-xs text-[#F1F5F3]">
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#E76F65]" /> Vegetation Loss
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#F2B65D]" /> Urban Expansion
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#20C9C3]" /> Water Body Shift
                    </span>
                  </div>
                </div>
              )}
              {viewMode === 'landcover' && (
                <div className="space-y-2.5">
                  <img
                    src={analysis.image_land_cover}
                    alt="RandomForest Land Cover Classification"
                    className="aspect-square w-full rounded-xl border border-[#A7B8B5]/20 object-cover"
                  />
                  <div className="flex flex-wrap gap-3 text-xs text-[#F1F5F3]">
                    {analysis.land_cover_breakdown.map((lc) => (
                      <span key={lc.class_name} className="flex items-center gap-1.5">
                        <span
                          className="h-2.5 w-2.5 rounded-sm"
                          style={{ backgroundColor: lc.color_hex }}
                        />
                        {lc.class_name} ({lc.after_pct}%)
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right Column: 5 Modules Quantitative Summary + Charts */}
            <div className="lg:col-span-6 space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[#A7B8B5]/15 bg-[#182A38] p-3.5">
                  <p className="text-[11px] text-[#A7B8B5]">NDVI Change</p>
                  <p
                    className={`mt-1 font-display text-xl font-bold ${
                      analysis.vegetation_health.ndvi_change_pct < 0
                        ? 'text-[#E76F65]'
                        : 'text-[#75B989]'
                    }`}
                  >
                    {analysis.vegetation_health.ndvi_change_pct > 0 ? '+' : ''}
                    {analysis.vegetation_health.ndvi_change_pct}%
                  </p>
                  <p className="text-[10px] font-mono text-[#A7B8B5]">
                    {analysis.vegetation_health.mean_ndvi_before} →{' '}
                    {analysis.vegetation_health.mean_ndvi_after}
                  </p>
                </div>

                <div className="rounded-xl border border-[#A7B8B5]/15 bg-[#182A38] p-3.5">
                  <p className="text-[11px] text-[#A7B8B5]">Deforestation Loss</p>
                  <p className="mt-1 font-display text-xl font-bold text-[#E76F65]">
                    {analysis.deforestation.affected_area_sq_km} km²
                  </p>
                  <p className="text-[10px] text-[#A7B8B5]">
                    {analysis.deforestation.severity} · {analysis.deforestation.hotspot_clusters} cluster(s)
                  </p>
                </div>

                <div className="rounded-xl border border-[#A7B8B5]/15 bg-[#182A38] p-3.5">
                  <p className="text-[11px] text-[#A7B8B5]">Urban Gain</p>
                  <p className="mt-1 font-display text-xl font-bold text-[#F2B65D]">
                    +{analysis.urban_expansion.newly_built_up_sq_km} km²
                  </p>
                  <p className="text-[10px] text-[#A7B8B5]">
                    +{analysis.urban_expansion.expansion_rate_pct}% built-up
                  </p>
                </div>

                <div className="rounded-xl border border-[#A7B8B5]/15 bg-[#182A38] p-3.5">
                  <p className="text-[11px] text-[#A7B8B5]">Water Body Delta</p>
                  <p className="mt-1 font-display text-xl font-bold text-[#20C9C3]">
                    {analysis.water_body.water_change_sq_km > 0 ? '+' : ''}
                    {analysis.water_body.water_change_sq_km} km²
                  </p>
                  <p className="text-[10px] text-[#A7B8B5]">{analysis.water_body.trend_status}</p>
                </div>

                <div className="rounded-xl border border-[#A7B8B5]/15 bg-[#182A38] p-3.5">
                  <p className="text-[11px] text-[#A7B8B5]">Flood Susceptibility</p>
                  <p className="mt-1 font-display text-xl font-bold text-[#F2B65D]">
                    {analysis.flood_susceptibility.susceptibility_level}
                  </p>
                  <p className="text-[10px] text-[#A7B8B5]">
                    Score {analysis.flood_susceptibility.susceptibility_score}/100
                  </p>
                </div>

                <div className="rounded-xl border border-[#A7B8B5]/15 bg-[#123B3A] p-3.5">
                  <p className="text-[11px] text-[#A7B8B5]">Healthy Vegetation</p>
                  <p className="mt-1 font-display text-xl font-bold text-[#75B989]">
                    {analysis.vegetation_health.healthy_vegetation_pct}%
                  </p>
                  <p className="text-[10px] text-[#A7B8B5]">
                    Stressed: {analysis.vegetation_health.stressed_vegetation_pct}%
                  </p>
                </div>
              </div>

              {/* Land Cover Breakdown Bar Chart */}
              <div className="rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-4">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#F1F5F3]">
                  <Layers className="h-4 w-4 text-[#20C9C3]" />
                  RandomForest Land-Cover Shift (Before vs. After %)
                </h3>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analysis.land_cover_breakdown}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#A7B8B522" />
                      <XAxis
                        dataKey="class_name"
                        tick={{ fontSize: 10, fill: '#A7B8B5' }}
                        tickFormatter={(v: string) => v.split('/')[0].trim().slice(0, 11)}
                      />
                      <YAxis tick={{ fontSize: 10, fill: '#A7B8B5' }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0B1724',
                          borderColor: '#20C9C3',
                          color: '#F1F5F3',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px', color: '#F1F5F3' }} />
                      <Bar dataKey="before_pct" name="Before (%)" fill="#123B3A" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="after_pct" name="After (%)" fill="#20C9C3" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* NDVI Trajectory */}
              <div className="rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-4">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-[#F1F5F3]">
                    <Activity className="h-4 w-4 text-[#75B989]" />
                    Multispectral NDVI Trajectory
                  </h3>
                  <span className="font-mono text-[10px] text-[#75B989]">
                    {analysis.vegetation_health.bands_used}
                  </span>
                </div>
                <div className="h-40 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={analysis.ndvi_timeseries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#A7B8B522" />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#A7B8B5' }} />
                      <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10, fill: '#A7B8B5' }} width={38} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0B1724',
                          borderColor: '#75B989',
                          color: '#F1F5F3',
                          fontSize: '12px',
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="mean_ndvi"
                        name="Mean NDVI"
                        stroke="#75B989"
                        strokeWidth={2.5}
                        dot={{ r: 3.5, fill: '#20C9C3' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>

          {/* Explainable AI: WHY DID THIS CHANGE? */}
          <div className="rounded-2xl border border-[#20C9C3]/35 bg-[#182A38] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="rounded-xl border border-[#20C9C3]/40 bg-[#123B3A] p-2">
                  <BrainCircuit className="h-5 w-5 text-[#20C9C3]" />
                </div>
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-widest text-[#20C9C3]">
                    Explainable AI Module
                  </span>
                  <h2 className="font-display text-xl font-bold text-[#F1F5F3]">
                    WHY DID THIS CHANGE? — {analysis.explanation.headline}
                  </h2>
                </div>
              </div>
              <span className="flex items-center gap-1.5 rounded-lg border border-[#A7B8B5]/20 bg-[#0B1724] px-3 py-1 font-mono text-xs text-[#F1F5F3]">
                <Flame className="h-3.5 w-3.5 text-[#F2B65D]" />
                FIRMS Thermal Hotspots: {analysis.explanation.fire_hotspots_nearby}
              </span>
            </div>

            <p className="text-sm leading-relaxed text-[#F1F5F3]">{analysis.explanation.narrative}</p>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-[#75B989]/30 bg-[#123B3A]/85 p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#75B989]">
                  Detected Quantitative Facts
                </h3>
                <ul className="mt-2.5 space-y-2 text-xs text-[#F1F5F3]">
                  {analysis.explanation.detected_facts.map((f, i) => (
                    <li key={i} className="leading-relaxed">
                      • {f}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-[#F2B65D]/30 bg-[#0B1724] p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#F2B65D]">
                  Possible Contributing Causes
                </h3>
                <ul className="mt-2.5 space-y-2 text-xs text-[#A7B8B5]">
                  {analysis.explanation.possible_causes.map((c, i) => (
                    <li key={i} className="leading-relaxed">
                      • {c}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-[#20C9C3]/30 bg-[#0B1724] p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#20C9C3]">
                  Recommended Verification
                </h3>
                <ul className="mt-2.5 space-y-2 text-xs text-[#A7B8B5]">
                  {analysis.explanation.recommended_verification.map((v, i) => (
                    <li key={i} className="leading-relaxed">
                      • {v}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Flood Susceptibility Scientific Disclaimer */}
            <div className="rounded-xl border border-[#F2B65D]/35 bg-[#F2B65D]/10 px-4 py-2.5 text-xs text-[#F2B65D]">
              <strong>Flood Susceptibility Note:</strong> {analysis.flood_susceptibility.disclaimer}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
