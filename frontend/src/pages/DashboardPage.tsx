import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CloudRain,
  Compass,
  Droplets,
  FileText,
  MapPin,
  Satellite,
  Search,
  Sparkles,
  Thermometer,
  Trees,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '../api/client'
import { DataBadge } from '../components/DataBadge'
import { InteractiveMap, type MonitoringLayer } from '../components/InteractiveMap'
import type {
  DashboardOverview,
  GeocodeResult,
  LocationItem,
  PredictiveRiskResponse,
  WeatherSnapshot,
} from '../types/api'

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate()
  const [overview, setOverview] = useState<DashboardOverview | null>(null)
  const [locations, setLocations] = useState<LocationItem[]>([])
  const [selectedLoc, setSelectedLoc] = useState<LocationItem | null>(null)
  const [activeLayer, setActiveLayer] = useState<MonitoringLayer>('vegetation')
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null)
  const [risk, setRisk] = useState<PredictiveRiskResponse | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<GeocodeResult[]>([])
  const [searching, setSearching] = useState(false)
  const [loadingRegion, setLoadingRegion] = useState(false)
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

  useEffect(() => {
    if (!selectedLoc) return
    setLoadingRegion(true)
    Promise.all([api.getWeather(selectedLoc.id), api.getPredictiveRisk(selectedLoc.id)])
      .then(([w, r]) => {
        setWeather(w)
        setRisk(r)
      })
      .catch(() => {})
      .finally(() => setLoadingRegion(false))
  }, [selectedLoc?.id])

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
      setLocations((prev) => {
        const exists = prev.some((p) => p.id === created.id)
        return exists ? prev : [created, ...prev]
      })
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
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Header + Geographical Search */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F1F5F3] sm:text-3xl">
            Environmental Intelligence Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#A7B8B5]">
            Interactive multi-layer satellite monitoring across India &amp; West Bengal demonstration corridors
          </p>
        </div>

        <form onSubmit={handleSearch} className="relative w-full lg:w-[440px]">
          <div className="flex items-center overflow-hidden rounded-xl border border-[#A7B8B5]/25 bg-[#182A38] focus-within:border-[#20C9C3]">
            <Search className="ml-3 h-4 w-4 text-[#A7B8B5]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search city, district, state, or lat,lon (e.g. Siliguri or 22.57, 88.36)"
              className="w-full bg-transparent px-3 py-2.5 text-sm text-[#F1F5F3] placeholder-[#A7B8B5]/70 focus:outline-none"
            />
            <button
              type="submit"
              disabled={searching}
              className="bg-[#20C9C3] px-4 py-2.5 text-xs font-semibold text-[#0B1724] transition hover:bg-[#34dcd6] disabled:opacity-50"
            >
              {searching ? 'Searching...' : 'Locate'}
            </button>
          </div>

          {searchResults.length > 0 && (
            <div className="absolute right-0 left-0 z-30 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-[#A7B8B5]/25 bg-[#0B1724] p-1.5 shadow-2xl">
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

      {error && (
        <div className="rounded-xl border border-[#E76F65]/45 bg-[#E76F65]/15 px-4 py-3 text-sm text-[#F1F5F3]">
          {error}
        </div>
      )}

      {/* 5 Overview KPI Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        {[
          {
            icon: MapPin,
            data: cards?.monitored_locations,
            accent: 'text-[#20C9C3]',
          },
          {
            icon: Trees,
            data: cards?.vegetation_changes,
            accent: 'text-[#75B989]',
          },
          {
            icon: Building2,
            data: cards?.urban_expansion_sq_km,
            accent: 'text-[#F2B65D]',
          },
          {
            icon: Droplets,
            data: cards?.water_body_changes_sq_km,
            accent: 'text-[#20C9C3]',
          },
          {
            icon: AlertTriangle,
            data: cards?.environmental_risk_alerts,
            accent: 'text-[#E76F65]',
          },
        ].map((card, i) => (
          <div
            key={i}
            className="flex flex-col justify-between rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <card.icon className={`h-4 w-4 ${card.accent}`} />
              {card.data && <DataBadge category={card.data.data_category} compact />}
            </div>
            <div className="mt-3">
              <p className={`font-display text-2xl font-bold ${card.accent}`}>
                {card.data ? card.data.value : '—'}
              </p>
              <p className="mt-0.5 text-xs font-medium text-[#F1F5F3]">
                {card.data?.label || 'Loading metric...'}
              </p>
              <p className="mt-1 text-[11px] text-[#A7B8B5]">{card.data?.subtext}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Main Map + Selected Region Inspector */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-3">
          <InteractiveMap
            locations={locations}
            selectedLocation={selectedLoc}
            activeLayer={activeLayer}
            onSelectLocation={(loc) => setSelectedLoc(loc)}
            onChangeLayer={setActiveLayer}
          />

          {/* Quick West Bengal & India Region Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#A7B8B5]">Monitored Sectors:</span>
            {locations.map((loc) => (
              <button
                key={loc.id}
                onClick={() => setSelectedLoc(loc)}
                className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                  selectedLoc?.id === loc.id
                    ? 'border-[#20C9C3]/60 bg-[#123B3A] text-[#20C9C3] font-medium'
                    : 'border-[#A7B8B5]/20 bg-[#182A38] text-[#A7B8B5] hover:border-[#20C9C3]/40 hover:text-[#F1F5F3]'
                }`}
              >
                {loc.name}
              </button>
            ))}
          </div>
        </div>

        {/* Region Telemetry & Actions Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          {selectedLoc ? (
            <div className="rounded-2xl border border-[#A7B8B5]/20 bg-[#0B1724] p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#20C9C3]">
                    {selectedLoc.region_type}
                  </span>
                  <h2 className="mt-0.5 font-display text-lg font-bold text-[#F1F5F3]">
                    {selectedLoc.name}
                  </h2>
                  <p className="text-xs text-[#A7B8B5]">
                    {selectedLoc.district ? `${selectedLoc.district}, ` : ''}
                    {selectedLoc.state}, {selectedLoc.country}
                  </p>
                </div>
                <DataBadge category={selectedLoc.data_category} compact />
              </div>

              <p className="text-xs leading-relaxed text-[#A7B8B5]">{selectedLoc.description}</p>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl border border-[#A7B8B5]/15 bg-[#182A38] p-2.5">
                  <span className="text-[#A7B8B5]">Coordinates</span>
                  <p className="mt-0.5 font-mono text-[#F1F5F3]">
                    {selectedLoc.latitude.toFixed(3)}°N, {selectedLoc.longitude.toFixed(3)}°E
                  </p>
                </div>
                <div className="rounded-xl border border-[#A7B8B5]/15 bg-[#182A38] p-2.5">
                  <span className="text-[#A7B8B5]">AOI Footprint</span>
                  <p className="mt-0.5 font-mono text-[#F1F5F3]">
                    {selectedLoc.area_sq_km} km² · {weather?.elevation_m ?? selectedLoc.elevation_m ?? '—'} m
                  </p>
                </div>
              </div>

              {/* Live Weather Telemetry */}
              <div className="rounded-xl border border-[#A7B8B5]/15 bg-[#182A38] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#F1F5F3]">Meteorological Telemetry</span>
                  {weather && <DataBadge category={weather.provenance.data_category} compact />}
                </div>
                {loadingRegion ? (
                  <p className="text-xs text-[#A7B8B5]">Syncing Open-Meteo &amp; AI risk model...</p>
                ) : weather ? (
                  <>
                    <div className="grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="rounded-lg bg-[#101C2C] p-2">
                        <Thermometer className="mx-auto h-3.5 w-3.5 text-[#F2B65D]" />
                        <p className="mt-1 font-mono font-semibold text-[#F1F5F3]">
                          {weather.temperature_c ?? '—'}°C
                        </p>
                        <p className="text-[10px] text-[#A7B8B5]">Temp</p>
                      </div>
                      <div className="rounded-lg bg-[#101C2C] p-2">
                        <CloudRain className="mx-auto h-3.5 w-3.5 text-[#20C9C3]" />
                        <p className="mt-1 font-mono font-semibold text-[#F1F5F3]">
                          {weather.precipitation_30d_mm ?? '—'} mm
                        </p>
                        <p className="text-[10px] text-[#A7B8B5]">30d Rain</p>
                      </div>
                      <div className="rounded-lg bg-[#101C2C] p-2">
                        <Compass className="mx-auto h-3.5 w-3.5 text-[#75B989]" />
                        <p className="mt-1 font-mono font-semibold text-[#F1F5F3]">
                          {weather.elevation_m ?? '—'} m
                        </p>
                        <p className="text-[10px] text-[#A7B8B5]">Elevation</p>
                      </div>
                    </div>
                    {weather.provenance.missing_data_warning && (
                      <p className="text-[11px] text-[#F2B65D]">
                        {weather.provenance.missing_data_warning}
                      </p>
                    )}
                  </>
                ) : null}
              </div>

              {/* Risk Snapshot + Trajectory Mini Chart */}
              {risk && (
                <div className="rounded-xl border border-[#A7B8B5]/15 bg-[#123B3A] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#F1F5F3]">
                      Predictive Risk &amp; NDVI Trend
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${
                        risk.overall_risk_level === 'High'
                          ? 'bg-[#E76F65]/20 text-[#E76F65]'
                          : 'bg-[#F2B65D]/20 text-[#F2B65D]'
                      }`}
                    >
                      {risk.overall_risk_level} ({risk.risk_score}/100)
                    </span>
                  </div>
                  <div className="h-28 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={risk.historical_series}>
                        <defs>
                          <linearGradient id="dashNdvi" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#75B989" stopOpacity={0.4} />
                            <stop offset="95%" stopColor="#75B989" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#A7B8B522" />
                        <XAxis dataKey="date" tick={{ fontSize: 9, fill: '#A7B8B5' }} hide />
                        <YAxis domain={['auto', 'auto']} tick={{ fontSize: 9, fill: '#A7B8B5' }} width={32} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#182A38',
                            borderColor: '#20C9C3',
                            color: '#F1F5F3',
                            fontSize: '11px',
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="mean_ndvi"
                          stroke="#75B989"
                          fill="url(#dashNdvi)"
                          strokeWidth={2}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="grid grid-cols-1 gap-2 pt-1">
                <button
                  onClick={() => navigate(`/analysis?locationId=${selectedLoc.id}`)}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#20C9C3] px-4 py-2.5 text-xs font-semibold text-[#0B1724] transition hover:bg-[#34dcd6]"
                >
                  <Satellite className="h-4 w-4" />
                  Run Satellite Change Analysis
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to={`/risk?locationId=${selectedLoc.id}`}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-[#20C9C3]/35 bg-[#123B3A] px-3 py-2 text-xs font-medium text-[#20C9C3] hover:border-[#20C9C3]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Why Did This Change?
                  </Link>
                  <Link
                    to={`/reports?locationId=${selectedLoc.id}`}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-[#A7B8B5]/25 bg-[#182A38] px-3 py-2 text-xs font-medium text-[#F1F5F3] hover:border-[#20C9C3]"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#20C9C3]" />
                    PDF Report
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-6 text-center text-sm text-[#A7B8B5]">
              Select a region on the map to view environmental telemetry.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
