import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Activity,
  BrainCircuit,
  Info,
  ShieldAlert,
  TrendingDown,
  Waves,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '../api/client'
import { DataBadge } from '../components/DataBadge'
import type { LocationItem, PredictiveRiskResponse } from '../types/api'

export const PredictiveRiskPage: React.FC = () => {
  const [searchParams] = useSearchParams()
  const initialId = Number(searchParams.get('locationId')) || 0

  const [locations, setLocations] = useState<LocationItem[]>([])
  const [selectedLocId, setSelectedLocId] = useState<number>(initialId)
  const [risk, setRisk] = useState<PredictiveRiskResponse | null>(null)
  const [history, setHistory] = useState<any[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    api.getLocations().then((locs) => {
      setLocations(locs)
      if (!selectedLocId && locs.length > 0) setSelectedLocId(locs[0].id)
    })
  }, [])

  useEffect(() => {
    if (!selectedLocId) return
    setLoading(true)
    Promise.all([
      api.getPredictiveRisk(selectedLocId),
      api.getAnalysisHistory(selectedLocId),
    ])
      .then(([r, h]) => {
        setRisk(r)
        setHistory(h)
      })
      .finally(() => setLoading(false))
  }, [selectedLocId])

  const domainScores = risk
    ? [
        { module: 'Deforestation Risk', score: risk.deforestation_risk },
        { module: 'Urban Pressure', score: risk.urban_pressure_risk },
        { module: 'Water Stress', score: risk.water_stress_risk },
        { module: 'Flood Susceptibility', score: risk.flood_susceptibility_score },
      ]
    : []

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="font-mono text-xs uppercase tracking-widest text-[#20C9C3]">
            Predictive AI &amp; Explainable Diagnostics
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#F1F5F3] sm:text-3xl">
            Predictive Environmental Risk &amp; &ldquo;Why Did This Change?&rdquo;
          </h1>
          <p className="mt-1 text-sm text-[#A7B8B5]">
            Machine-learning trajectory modeling with explicit confidence bounds &amp; methodological limitations
          </p>
        </div>

        <select
          value={selectedLocId}
          onChange={(e) => setSelectedLocId(Number(e.target.value))}
          className="rounded-xl border border-[#A7B8B5]/25 bg-[#182A38] px-4 py-2.5 text-sm text-[#F1F5F3] focus:border-[#20C9C3] focus:outline-none"
        >
          {locations.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name} ({l.state || l.country})
            </option>
          ))}
        </select>
      </div>

      {loading && (
        <div className="rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-8 text-center text-sm text-[#A7B8B5]">
          Running Scikit-learn Ridge Trend &amp; Flood Susceptibility evaluation...
        </div>
      )}

      {!loading && risk && (
        <>
          {/* Summary Banner */}
          <div className="grid gap-4 md:grid-cols-4">
            <div className="rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-5">
              <div className="flex items-center justify-between">
                <ShieldAlert
                  className={`h-5 w-5 ${
                    risk.overall_risk_level === 'High' ? 'text-[#E76F65]' : 'text-[#F2B65D]'
                  }`}
                />
                <DataBadge category={risk.provenance.data_category} compact />
              </div>
              <p className="mt-3 text-xs text-[#A7B8B5]">Overall Risk Classification</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#F1F5F3]">
                {risk.overall_risk_level}{' '}
                <span className="font-mono text-base text-[#20C9C3]">({risk.risk_score}/100)</span>
              </p>
            </div>

            <div className="rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-5">
              <TrendingDown className="h-5 w-5 text-[#F2B65D]" />
              <p className="mt-3 text-xs text-[#A7B8B5]">Historical Trend Direction</p>
              <p className="mt-1 font-display text-lg font-bold text-[#F2B65D]">
                {risk.trend_direction}
              </p>
              <p className="font-mono text-[11px] text-[#A7B8B5]">
                Slope: {risk.historical_trend_slope >= 0 ? '+' : ''}
                {risk.historical_trend_slope} / period
              </p>
            </div>

            <div className="rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-5">
              <Waves className="h-5 w-5 text-[#20C9C3]" />
              <p className="mt-3 text-xs text-[#A7B8B5]">Flood Susceptibility</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#20C9C3]">
                {risk.flood_susceptibility_level}
              </p>
              <p className="font-mono text-[11px] text-[#A7B8B5]">
                Index: {risk.flood_susceptibility_score} / 100
              </p>
            </div>

            <div className="rounded-2xl border border-[#A7B8B5]/15 bg-[#123B3A] p-5">
              <Activity className="h-5 w-5 text-[#75B989]" />
              <p className="mt-3 text-xs text-[#A7B8B5]">Model Confidence</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#75B989]">
                {Math.round(risk.model_confidence * 100)}%
              </p>
              <p className="truncate text-[11px] text-[#A7B8B5]">{risk.model_name}</p>
            </div>
          </div>

          {/* Charts + Supporting Indicators */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-6 rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-5">
              <h2 className="mb-4 text-sm font-semibold text-[#F1F5F3]">
                Multi-Domain Environmental Risk Scores (0–100)
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={domainScores} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#A7B8B522" />
                    <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#A7B8B5' }} />
                    <YAxis
                      type="category"
                      dataKey="module"
                      width={130}
                      tick={{ fontSize: 11, fill: '#F1F5F3' }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B1724',
                        borderColor: '#20C9C3',
                        color: '#F1F5F3',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="score" name="Risk Index" fill="#20C9C3" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-6 rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-5">
              <h2 className="mb-4 text-sm font-semibold text-[#F1F5F3]">
                Historical NDVI Trajectory (Regression Basis)
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={risk.historical_series}>
                    <defs>
                      <linearGradient id="riskNdviGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#75B989" stopOpacity={0.42} />
                        <stop offset="95%" stopColor="#75B989" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#A7B8B522" />
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#A7B8B5' }} />
                    <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10, fill: '#A7B8B5' }} width={40} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B1724',
                        borderColor: '#75B989',
                        color: '#F1F5F3',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="mean_ndvi"
                      name="Mean NDVI"
                      stroke="#75B989"
                      fill="url(#riskNdviGrad)"
                      strokeWidth={2.5}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Supporting Indicators & Limitations */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-5">
              <h2 className="mb-3 text-sm font-semibold text-[#F1F5F3]">Supporting Environmental Indicators</h2>
              <div className="divide-y divide-[#A7B8B5]/15">
                {risk.supporting_indicators.map((ind) => (
                  <div key={ind.name} className="flex items-center justify-between py-2.5 text-xs">
                    <span className="text-[#A7B8B5]">{ind.name}</span>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-semibold text-[#F1F5F3]">{ind.value}</span>
                      <span className="rounded-md border border-[#20C9C3]/35 bg-[#123B3A] px-2 py-0.5 text-[10px] text-[#20C9C3]">
                        {ind.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl border border-[#F2B65D]/35 bg-[#182A38] p-5 space-y-3">
              <div className="flex items-center gap-2 text-[#F2B65D]">
                <Info className="h-4 w-4" />
                <h2 className="text-sm font-semibold">Prediction Limitations &amp; Scientific Scope</h2>
              </div>
              <p className="text-xs leading-relaxed text-[#A7B8B5]">{risk.limitations}</p>
              <div className="rounded-xl border border-[#A7B8B5]/15 bg-[#0B1724] p-3 text-[11px] text-[#A7B8B5]">
                Source: {risk.provenance.source_name} · Last Updated: {risk.provenance.last_updated}
              </div>
            </div>
          </div>

          {/* Historical Explainable AI Records */}
          <div className="rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-5 space-y-3">
            <div className="flex items-center gap-2">
              <BrainCircuit className="h-5 w-5 text-[#20C9C3]" />
              <h2 className="font-display text-lg font-bold text-[#F1F5F3]">
                &ldquo;WHY DID THIS CHANGE?&rdquo; — Recorded Analytical Explanations
              </h2>
            </div>
            {history.length === 0 ? (
              <p className="text-xs text-[#A7B8B5]">
                No satellite change runs recorded for this region yet. Open Satellite Analysis to generate one.
              </p>
            ) : (
              <div className="space-y-3">
                {history.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[#A7B8B5]/15 bg-[#0B1724] p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-[#20C9C3]">
                        {item.date_before} → {item.date_after}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-[#123B3A] px-2 py-0.5 text-[10px] text-[#75B989]">
                          NDVI {item.ndvi_change_pct > 0 ? '+' : ''}
                          {item.ndvi_change_pct}%
                        </span>
                        <DataBadge category={item.data_category} compact />
                      </div>
                    </div>
                    <p className="mt-2 leading-relaxed text-[#A7B8B5]">{item.explanation_summary}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
