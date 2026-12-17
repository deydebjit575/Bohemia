import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Calendar, Download, FileText, Loader2, Sparkles } from 'lucide-react'
import { api } from '../api/client'
import type { GeneratedReportItem, LocationItem } from '../types/api'

export const ReportsPage: React.FC = () => {
  const [searchParams] = useSearchParams()
  const initialLocId = Number(searchParams.get('locationId')) || 0

  const [locations, setLocations] = useState<LocationItem[]>([])
  const [selectedLocId, setSelectedLocId] = useState<number>(initialLocId)
  const [dateBefore, setDateBefore] = useState('2024-02-15')
  const [dateAfter, setDateAfter] = useState('2025-11-20')
  const [reports, setReports] = useState<GeneratedReportItem[]>([])
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([api.getLocations(), api.getReports()]).then(([locs, reps]) => {
      setLocations(locs)
      setReports(reps)
      if (!selectedLocId && locs.length > 0) setSelectedLocId(locs[0].id)
    })
  }, [])

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedLocId) return
    setGenerating(true)
    setError(null)
    try {
      const created = await api.generateReport({
        location_id: selectedLocId,
        date_before: dateBefore,
        date_after: dateAfter,
      })
      setReports((prev) => [created, ...prev])
    } catch (err: any) {
      setError(err.message || 'Failed to generate report')
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <div>
        <span className="font-mono text-xs uppercase tracking-widest text-[#20C9C3]">
          Authority-Ready Reporting
        </span>
        <h1 className="mt-1 font-display text-2xl font-bold text-[#F1F5F3] sm:text-3xl">
          Environmental Intelligence PDF Report Generator
        </h1>
        <p className="mt-1 text-sm text-[#A7B8B5]">
          Generates multi-page PDF intelligence briefs with spectral charts, risk scores, XAI explanations, and data provenance
        </p>
      </div>

      {/* Generator Form */}
      <form
        onSubmit={handleGenerate}
        className="grid gap-4 rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-5 sm:grid-cols-2 lg:grid-cols-4 lg:items-end"
      >
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#A7B8B5]">
            Target Region
          </label>
          <select
            value={selectedLocId}
            onChange={(e) => setSelectedLocId(Number(e.target.value))}
            className="w-full rounded-xl border border-[#A7B8B5]/25 bg-[#0B1724] px-3 py-2.5 text-sm text-[#F1F5F3] focus:border-[#20C9C3] focus:outline-none"
          >
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.state || l.country})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1 text-xs font-medium text-[#A7B8B5]">
            <Calendar className="h-3.5 w-3.5 text-[#20C9C3]" /> Observation Start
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
            <Calendar className="h-3.5 w-3.5 text-[#75B989]" /> Observation End
          </label>
          <input
            type="date"
            value={dateAfter}
            onChange={(e) => setDateAfter(e.target.value)}
            className="w-full rounded-xl border border-[#A7B8B5]/25 bg-[#0B1724] px-3 py-2 text-sm text-[#F1F5F3] focus:border-[#20C9C3] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={generating}
          className="flex items-center justify-center gap-2 rounded-xl bg-[#20C9C3] px-5 py-2.5 text-sm font-semibold text-[#0B1724] transition hover:bg-[#34dcd6] disabled:opacity-60"
        >
          {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {generating ? 'Compiling PDF...' : 'Generate PDF Report'}
        </button>
      </form>

      {error && (
        <div className="rounded-xl border border-[#E76F65]/45 bg-[#E76F65]/15 px-4 py-3 text-sm text-[#F1F5F3]">
          {error}
        </div>
      )}

      {/* Report Contents Checklist */}
      <div className="rounded-2xl border border-[#A7B8B5]/15 bg-[#123B3A] p-4 text-xs text-[#F1F5F3]">
        <span className="font-semibold text-[#20C9C3]">Each PDF Report Includes:</span> TERRASCOPE AI
        branding · Location &amp; coordinates · Satellite scene references · Vegetation, Urban, Water
        &amp; Flood modules · Embedded Matplotlib land-cover &amp; NDVI charts · Explainable AI
        summary · Recommended actions · Data sources, confidence &amp; limitations.
      </div>

      {/* Generated Reports Archive */}
      <div className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-[#F1F5F3]">Generated Reports Archive</h2>
        {reports.length === 0 ? (
          <div className="rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-8 text-center text-sm text-[#A7B8B5]">
            No PDF reports generated yet. Select a monitoring region above and click &ldquo;Generate PDF Report&rdquo;.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {reports.map((rep) => (
              <div
                key={rep.id}
                className="flex items-center justify-between gap-4 rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-4"
              >
                <div className="flex items-start gap-3">
                  <div className="rounded-xl border border-[#20C9C3]/30 bg-[#123B3A] p-2.5 text-[#20C9C3]">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="font-mono text-[10px] text-[#20C9C3]">{rep.report_code}</span>
                    <h3 className="text-sm font-semibold text-[#F1F5F3]">{rep.title}</h3>
                    <p className="mt-0.5 text-xs text-[#A7B8B5]">
                      Window: {rep.observation_start} → {rep.observation_end} ·{' '}
                      {rep.file_size_bytes ? `${Math.round(rep.file_size_bytes / 1024)} KB` : 'PDF'}
                    </p>
                  </div>
                </div>

                <a
                  href={api.getReportDownloadUrl(rep.id)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#20C9C3]/45 bg-[#123B3A] px-3.5 py-2 text-xs font-semibold text-[#20C9C3] transition hover:bg-[#20C9C3] hover:text-[#0B1724]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
