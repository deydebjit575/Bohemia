import React, { useEffect, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Filter,
  MapPin,
  Search,
} from 'lucide-react'
import { api } from '../api/client'
import { DataBadge } from '../components/DataBadge'
import { useAuth } from '../context/AuthContext'
import type { EnvironmentalAlert } from '../types/api'

const CATEGORIES = [
  'All',
  'Deforestation Alerts',
  'Urban Expansion Alerts',
  'Water Body Change Alerts',
  'Flood Susceptibility Alerts',
  'Vegetation Health Alerts',
]

export const AlertsPage: React.FC = () => {
  const { user } = useAuth()
  const [alerts, setAlerts] = useState<EnvironmentalAlert[]>([])
  const [selected, setSelected] = useState<EnvironmentalAlert | null>(null)
  const [category, setCategory] = useState('All')
  const [severity, setSeverity] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')
  const [searchQ, setSearchQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState<number | null>(null)

  const loadAlerts = async () => {
    setLoading(true)
    try {
      const items = await api.getAlerts({
        category,
        severity,
        status: statusFilter,
        q: searchQ.trim() || undefined,
      })
      setAlerts(items)
      if (items.length > 0 && (!selected || !items.some((x) => x.id === selected.id))) {
        setSelected(items[0])
      } else if (items.length === 0) {
        setSelected(null)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAlerts()
  }, [category, severity, statusFilter])

  const handleReview = async (alertId: number, newStatus: 'reviewed' | 'resolved' | 'active') => {
    setUpdatingId(alertId)
    try {
      const updated = await api.reviewAlert(alertId, newStatus, user?.full_name || 'Duty Officer')
      setAlerts((prev) => prev.map((a) => (a.id === alertId ? updated : a)))
      if (selected?.id === alertId) setSelected(updated)
    } finally {
      setUpdatingId(null)
    }
  }

  const severityBadge = (sev: string) => {
    if (sev === 'Critical') return 'bg-[#E76F65]/20 text-[#E76F65] border-[#E76F65]/45'
    if (sev === 'High') return 'bg-[#F2B65D]/20 text-[#F2B65D] border-[#F2B65D]/45'
    return 'bg-[#20C9C3]/15 text-[#20C9C3] border-[#20C9C3]/40'
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="font-mono text-xs uppercase tracking-widest text-[#20C9C3]">
            Environmental Alert Center
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#F1F5F3] sm:text-3xl">
            Multi-Category Environmental Risk Alerts
          </h1>
          <p className="mt-1 text-sm text-[#A7B8B5]">
            Filter, inspect spatial coordinates, and acknowledge active or historical environmental alerts
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            loadAlerts()
          }}
          className="flex items-center overflow-hidden rounded-xl border border-[#A7B8B5]/25 bg-[#182A38] focus-within:border-[#20C9C3]"
        >
          <Search className="ml-3 h-4 w-4 text-[#A7B8B5]" />
          <input
            type="text"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="Search alerts..."
            className="bg-transparent px-3 py-2 text-xs text-[#F1F5F3] placeholder-[#A7B8B5]/70 focus:outline-none"
          />
          <button
            type="submit"
            className="bg-[#20C9C3] px-3.5 py-2 text-xs font-semibold text-[#0B1724] hover:bg-[#34dcd6]"
          >
            Search
          </button>
        </form>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
              category === cat
                ? 'border-[#20C9C3] bg-[#20C9C3] text-[#0B1724] font-semibold'
                : 'border-[#A7B8B5]/20 bg-[#182A38] text-[#A7B8B5] hover:border-[#20C9C3]/50 hover:text-[#F1F5F3]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <span className="flex items-center gap-1 text-[#A7B8B5]">
          <Filter className="h-3.5 w-3.5 text-[#20C9C3]" /> Filters:
        </span>
        <select
          value={severity}
          onChange={(e) => setSeverity(e.target.value)}
          className="rounded-lg border border-[#A7B8B5]/25 bg-[#182A38] px-3 py-1.5 text-[#F1F5F3] focus:border-[#20C9C3] focus:outline-none"
        >
          <option value="All">All Severities</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Moderate">Moderate</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-[#A7B8B5]/25 bg-[#182A38] px-3 py-1.5 text-[#F1F5F3] focus:border-[#20C9C3] focus:outline-none"
        >
          <option value="All">Active &amp; Historical</option>
          <option value="active">Active Only</option>
          <option value="reviewed">Reviewed (Historical)</option>
          <option value="resolved">Resolved</option>
        </select>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Alert List */}
        <div className="lg:col-span-7 space-y-3">
          {loading ? (
            <div className="rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-8 text-center text-sm text-[#A7B8B5]">
              Loading environmental alerts...
            </div>
          ) : alerts.length === 0 ? (
            <div className="rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-8 text-center text-sm text-[#A7B8B5]">
              No environmental alerts match the selected filters.
            </div>
          ) : (
            alerts.map((al) => (
              <div
                key={al.id}
                onClick={() => setSelected(al)}
                className={`cursor-pointer rounded-2xl border p-4 transition ${
                  selected?.id === al.id
                    ? 'border-[#20C9C3]/70 bg-[#123B3A]'
                    : 'border-[#A7B8B5]/15 bg-[#182A38] hover:border-[#20C9C3]/40'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${severityBadge(
                        al.severity
                      )}`}
                    >
                      {al.severity}
                    </span>
                    <span className="text-[11px] font-medium text-[#20C9C3]">{al.category}</span>
                  </div>
                  <span
                    className={`flex items-center gap-1 font-mono text-[11px] ${
                      al.status === 'active' ? 'text-[#F2B65D]' : 'text-[#75B989]'
                    }`}
                  >
                    {al.status === 'active' ? (
                      <Clock className="h-3 w-3" />
                    ) : (
                      <CheckCircle2 className="h-3 w-3" />
                    )}
                    {al.status.toUpperCase()}
                  </span>
                </div>

                <h3 className="mt-2 font-display text-base font-semibold text-[#F1F5F3]">{al.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#A7B8B5] line-clamp-2">
                  {al.description}
                </p>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#A7B8B5]">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-[#20C9C3]" />
                    {al.location_name} · {al.affected_area_sq_km ?? '—'} km²
                  </span>
                  <DataBadge category={al.data_category} compact />
                </div>
              </div>
            ))
          )}
        </div>

        {/* Alert Detail Inspector */}
        <div className="lg:col-span-5">
          {selected ? (
            <div className="sticky top-20 rounded-2xl border border-[#A7B8B5]/20 bg-[#0B1724] p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#20C9C3]">
                    {selected.category}
                  </span>
                  <h2 className="mt-1 font-display text-lg font-bold text-[#F1F5F3]">
                    {selected.title}
                  </h2>
                </div>
                <DataBadge category={selected.data_category} compact />
              </div>

              <p className="text-xs leading-relaxed text-[#A7B8B5]">{selected.description}</p>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl border border-[#A7B8B5]/15 bg-[#182A38] p-3">
                  <span className="text-[#A7B8B5]">Affected Location</span>
                  <p className="mt-0.5 font-semibold text-[#F1F5F3]">{selected.location_name}</p>
                  <p className="font-mono text-[11px] text-[#20C9C3]">
                    {selected.latitude.toFixed(4)}°N, {selected.longitude.toFixed(4)}°E
                  </p>
                </div>
                <div className="rounded-xl border border-[#A7B8B5]/15 bg-[#182A38] p-3">
                  <span className="text-[#A7B8B5]">Impact &amp; Confidence</span>
                  <p className="mt-0.5 font-semibold text-[#F1F5F3]">
                    {selected.affected_area_sq_km ?? '—'} km² affected
                  </p>
                  <p className="font-mono text-[11px] text-[#75B989]">
                    {selected.confidence_score
                      ? `${Math.round(selected.confidence_score * 100)}% confidence`
                      : 'Verified'}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[#A7B8B5]/15 bg-[#182A38] p-3 text-xs text-[#A7B8B5] space-y-1">
                <p>
                  Source: <span className="text-[#F1F5F3]">{selected.source_name || 'TERRASCOPE Engine'}</span>
                </p>
                <p>
                  Detected: <span className="font-mono text-[#F1F5F3]">{new Date(selected.detected_at).toLocaleString()}</span>
                </p>
                {selected.reviewed_by && (
                  <p className="text-[#75B989]">
                    Reviewed by {selected.reviewed_by}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {selected.status === 'active' ? (
                  <button
                    onClick={() => handleReview(selected.id, 'reviewed')}
                    disabled={updatingId === selected.id}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#20C9C3] px-4 py-2.5 text-xs font-semibold text-[#0B1724] hover:bg-[#34dcd6] disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Mark as Reviewed
                  </button>
                ) : (
                  <button
                    onClick={() => handleReview(selected.id, 'active')}
                    disabled={updatingId === selected.id}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#F2B65D]/45 bg-[#F2B65D]/15 px-4 py-2.5 text-xs font-semibold text-[#F2B65D] hover:bg-[#F2B65D]/25"
                  >
                    <AlertTriangle className="h-4 w-4" />
                    Reopen Alert
                  </button>
                )}
                {selected.status !== 'resolved' && (
                  <button
                    onClick={() => handleReview(selected.id, 'resolved')}
                    disabled={updatingId === selected.id}
                    className="rounded-xl border border-[#A7B8B5]/30 bg-[#182A38] px-4 py-2.5 text-xs font-medium text-[#F1F5F3] hover:border-[#20C9C3]"
                  >
                    Resolve
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-8 text-center text-sm text-[#A7B8B5]">
              Select an alert to inspect details.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
