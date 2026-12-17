import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Calendar,
  Droplets,
  Globe2,
  Satellite,
  Search,
  Trees,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '../api/client'
import { DataBadge } from '../components/DataBadge'
import { IntelligentInfoPanel } from '../components/IntelligentInfoPanel'
import { InteractiveMap } from '../components/InteractiveMap'
import type {
  AutomatedLayerResponse,
  DashboardOverview,
  GeocodeResult,
  LayerType,
  LocationItem,
  WeatherSnapshot,
} from '../types/api'

export const DashboardPage: React.FC = () => {
  const [overview, setOverview] = useState<DashboardOverview | null>(null)
  const [locations, setLocations] = useState<LocationItem[]>([])
  const [selectedLoc, setSelectedLoc] = useState<LocationItem | null>(null)
  const [activeLayer, setActiveLayer] = useState<LayerType>('vegetation')
  const [dateBefore, setDateBefore] = useState('2024-02-15')
  const [dateAfter, setDateAfter] = useState('2025-11-20')

  const [layerData, setLayerData] = useState<AutomatedLayerResponse | null>(null)
  const [loadingLayer, setLoadingLayer] = useState(false)
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null)
  const [selectedHotspot, setSelectedHotspot] = useState<Record<string, any> | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<GeocodeResult[]>([])
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([api.getDashboardOverview(), api.getLocations()])
      .then(([ov, locs]) => {
        setOverview(ov)
        setLocations(locs)
        if (locs.length > 0) setSelectedLoc(locs[0])
      })
      .catch((e) => setError(e.message || 'Failed to load dashboard telemetry.'))
  }, [])

  // Automatically execute backend raster/vector pipeline when region, layer, or dates change
  useEffect(() => {
    if (!selectedLoc) return
    setSelectedHotspot(null)
    setLoadingLayer(true)
    setError(null)
    Promise.all([
      api.generateLayer({
        location_id: selectedLoc.id,
        layer_type: activeLayer,
        date_before: dateBefore,
        date_after: dateAfter,
      }),
      api.getWeather(selectedLoc.id),
    ])
      .then(([lyr, w]) => {
        setLayerData(lyr)
        setWeather(w)
      })
      .catch((err) => setError(err.message || 'Failed to compute automated environmental layer.'))
      .finally(() => setLoadingLayer(false))
  }, [selectedLoc?.id, activeLayer, dateBefore, dateAfter])

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (searchQuery.trim().length < 2) return
    setSearching(true)
    setError(null)
    try {
      const res = await api.searchPlaces(searchQuery.trim())
      setSearchResults(res)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSearching(false)
    }
  }

  const handleSelectGeocode = async (geo: GeocodeResult) => {
    setSearching(true)
    try {
      const created = await api.createOrSelectCustomLocation({
        name: geo.name,
        district: geo.district,
        state: geo.state,
        country: geo.country,
        latitude: geo.latitude,
        longitude: geo.longitude,
      })
      setLocations((prev) => (prev.some((p) => p.id === created.id) ? prev : [created, ...prev]))
      setSelectedLoc(created)
      setSearchResults([])
      setSearchQuery('')
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSearching(false)
    }
  }

  const cards = overview?.cards

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6">
      {/* Top Bar: Title, Date Comparison, Geographical Search */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-widest text-[#20C9C3]">
            Automated Geospatial Intelligence
          </span>
          <h1 className="mt-0.5 font-display text-2xl font-bold text-[#F1F5F3] sm:text-3xl">
            Earth Observation Dashboard
          </h1>
          <p className="mt-1 text-xs text-[#A7B8B5] sm:text-sm">
            Data-driven Sentinel-2 raster layers, automated NDVI/NDWI/NDBI statistics, and AI explanations
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Date Comparison Controls */}
          <div className="flex items-center gap-2 rounded-xl border border-[#A7B8B5]/20 bg-[#182A38] px-3 py-1.5 text-xs">
            <Calendar className="h-3.5 w-3.5 text-[#20C9C3]" />
            <input
              type="date"
              value={dateBefore}
              onChange={(e) => setDateBefore(e.target.value)}
              aria-label="Earlier observation date"
              className="bg-transparent text-[#F1F5F3] focus:outline-none"
            />
            <span className="text-[#A7B8B5]">→</span>
            <input
              type="date"
              value={dateAfter}
              onChange={(e) => setDateAfter(e.target.value)}
              aria-label="Later observation date"
              className="bg-transparent text-[#F1F5F3] focus:outline-none"
            />
          </div>

          {/* Search */}
          <form onSubmit={handleSearch} className="relative w-full sm:w-[340px]">
            <div className="flex items-center overflow-hidden rounded-xl border border-[#A7B8B5]/25 bg-[#182A38] focus-within:border-[#20C9C3]">
              <Search className="ml-3 h-4 w-4 text-[#A7B8B5]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search city, district, state, or lat,lon..."
                className="w-full bg-transparent px-2.5 py-2 text-xs text-[#F1F5F3] placeholder-[#A7B8B5]/70 focus:outline-none"
              />
              <button
                type="submit"
                disabled={searching}
                className="bg-[#20C9C3] px-3.5 py-2 text-xs font-semibold text-[#0B1724] transition hover:bg-[#34dcd6] disabled:opacity-50"
              >
                {searching ? '...' : 'Locate'}
              </button>
            </div>

            {searchResults.length > 0 && (
              <div className="absolute right-0 left-0 z-[500] mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-[#A7B8B5]/25 bg-[#0B1724] p-1.5 shadow-2xl">
                {searchResults.map((res, idx) => (
                  <button
                    key={`${res.latitude}-${res.longitude}-${idx}`}
                    type="button"
                    onClick={() => handleSelectGeocode(res)}
                    className="flex w-full items-start justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition hover:bg-[#182A38]"
                  >
                    <div>
                      <p className="font-semibold text-[#F1F5F3]">{res.name}</p>
                      <p className="text-[11px] text-[#A7B8B5] line-clamp-1">{res.display_name}</p>
                    </div>
                    <DataBadge category={res.data_category} compact />
                  </button>
                ))}
              </div>
            )}
          </form>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#E76F65]/45 bg-[#E76F65]/15 px-4 py-3 text-sm text-[#F1F5F3]">
          {error}
        </div>
      )}

      {/* 5 Core Overview KPI Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { icon: Globe2, data: cards?.total_monitored_area, accent: 'text-[#20C9C3]' },
          { icon: Trees, data: cards?.forest_coverage_pct, accent: 'text-[#75B989]' },
          { icon: Droplets, data: cards?.water_body_coverage, accent: 'text-[#20C9C3]' },
          { icon: Activity, data: cards?.detected_changes_sq_km, accent: 'text-[#F2B65D]' },
          { icon: AlertTriangle, data: cards?.environmental_risk, accent: 'text-[#E76F65]' },
        ].map((card, i) => (
          <div
            key={i}
            className="flex flex-col justify-between rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-4 shadow-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <card.icon className={`h-4 w-4 ${card.accent}`} />
              {card.data && <DataBadge category={card.data.data_category} compact />}
            </div>
            <div className="mt-3">
              <p className={`font-display text-2xl font-bold ${card.accent}`}>
                {card.data ? `${card.data.value} ${card.data.unit || ''}` : '—'}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-[#F1F5F3]">
                {card.data?.label || 'Loading...'}
              </p>
              <p className="mt-1 text-[11px] text-[#A7B8B5]">{card.data?.subtext}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Automatic Map Engine + Intelligent Information Panel */}
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-8 space-y-3">
          <InteractiveMap
            locations={locations}
            selectedLocation={selectedLoc}
            activeLayer={activeLayer}
            layerData={layerData}
            loadingLayer={loadingLayer}
            onSelectLocation={(loc) => setSelectedLoc(loc)}
            onChangeLayer={setActiveLayer}
            onSelectHotspot={(props) => setSelectedHotspot(props)}
          />

          {/* Quick Region Selector Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#A7B8B5]">Monitored Regions:</span>
            {locations.map((loc) => (
              <button
                key={loc.id}
                onClick={() => setSelectedLoc(loc)}
                className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                  selectedLoc?.id === loc.id
                    ? 'border-[#20C9C3]/60 bg-[#123B3A] font-semibold text-[#20C9C3]'
                    : 'border-[#A7B8B5]/20 bg-[#182A38] text-[#A7B8B5] hover:border-[#20C9C3]/40 hover:text-[#F1F5F3]'
                }`}
              >
                {loc.name}
              </button>
            ))}
          </div>
        </div>

        <div className="xl:col-span-4">
          <IntelligentInfoPanel
            location={selectedLoc}
            layerData={layerData}
            loadingLayer={loadingLayer}
            weather={weather}
            selectedHotspot={selectedHotspot}
          />
        </div>
      </div>

      {/* Bottom Intelligence Grid: Trend Charts + Recent Observations + Active Alerts */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Historical Environmental Trend Chart */}
        <div className="lg:col-span-6 rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#F1F5F3]">
              Regional NDVI Shift (Previous vs. Latest)
            </h2>
            <DataBadge category="DEMONSTRATION DATA" compact />
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview?.regional_trends || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#A7B8B522" />
                <XAxis dataKey="region" tick={{ fontSize: 10, fill: '#A7B8B5' }} />
                <YAxis domain={[0, 1]} tick={{ fontSize: 10, fill: '#A7B8B5' }} width={34} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B1724',
                    borderColor: '#20C9C3',
                    color: '#F1F5F3',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="ndvi_before" name="Previous NDVI" fill="#123B3A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="ndvi_after" name="Latest NDVI" fill="#75B989" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 30-Day Precipitation Chart for Selected Region */}
        <div className="lg:col-span-6 rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#F1F5F3]">
              30-Day Precipitation History — {selectedLoc?.name || 'Region'}
            </h2>
            {weather && <DataBadge category={weather.provenance.data_category} compact />}
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weather?.rainfall_history || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#A7B8B522" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 9, fill: '#A7B8B5' }}
                  tickFormatter={(d: string) => d.slice(5)}
                />
                <YAxis tick={{ fontSize: 10, fill: '#A7B8B5' }} width={34} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B1724',
                    borderColor: '#20C9C3',
                    color: '#F1F5F3',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="precipitation_mm" name="Rainfall (mm)" fill="#20C9C3" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Satellite Observations + Recent Environmental Alerts */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#F1F5F3]">
              <Satellite className="h-4 w-4 text-[#20C9C3]" />
              Recent Satellite Observations
            </h2>
            <Link to="/analysis" className="text-xs font-medium text-[#20C9C3] hover:underline">
              Inspect Scenes →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#A7B8B5]/15 text-[11px] text-[#A7B8B5]">
                <tr>
                  <th className="py-2 pr-3">Region</th>
                  <th className="py-2 pr-3">Scene ID</th>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Cloud</th>
                  <th className="py-2">Category</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#A7B8B5]/10">
                {(overview?.recent_observations || []).slice(0, 5).map((obs) => (
                  <tr key={obs.id}>
                    <td className="py-2.5 pr-3 font-medium text-[#F1F5F3]">{obs.location_name}</td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-[#A7B8B5]">
                      {obs.scene_id.slice(0, 24)}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[#20C9C3]">{obs.acquisition_date}</td>
                    <td className="py-2.5 pr-3 text-[#A7B8B5]">
                      {obs.cloud_cover_pct != null ? `${obs.cloud_cover_pct}%` : '—'}
                    </td>
                    <td className="py-2.5">
                      <DataBadge category={obs.data_category} compact />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#F1F5F3]">
              <AlertTriangle className="h-4 w-4 text-[#F2B65D]" />
              Recent Environmental Alerts
            </h2>
            <Link
              to="/alerts"
              className="flex items-center gap-1 text-xs font-medium text-[#20C9C3] hover:underline"
            >
              Alert Center <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="space-y-2.5">
            {(overview?.recent_alerts || []).map((al) => (
              <div
                key={al.id}
                className="rounded-xl border border-[#A7B8B5]/15 bg-[#0B1724] p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono text-[10px] font-semibold uppercase ${
                      al.severity === 'Critical'
                        ? 'text-[#E76F65]'
                        : al.severity === 'High'
                        ? 'text-[#F2B65D]'
                        : 'text-[#20C9C3]'
                    }`}
                  >
                    {al.severity} · {al.category}
                  </span>
                  <span className="text-[10px] uppercase text-[#A7B8B5]">{al.status}</span>
                </div>
                <p className="mt-1 font-semibold text-[#F1F5F3]">{al.title}</p>
                <p className="mt-0.5 text-[11px] text-[#A7B8B5]">
                  {al.location_name} · {al.affected_area_sq_km ?? '—'} km²
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
