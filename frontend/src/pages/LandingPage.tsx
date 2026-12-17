import React from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Activity,
  ArrowRight,
  BrainCircuit,
  Building2,
  Compass,
  Database,
  Droplets,
  FileBarChart2,
  Globe2,
  Layers,
  Satellite,
  ShieldAlert,
  Trees,
  Waves,
} from 'lucide-react'
import { DataBadge } from '../components/DataBadge'
import { EarthGlobe3D } from '../components/EarthGlobe3D'

const SAMPLE_TELEMETRY = [
  { label: 'Monitored Sectors (India)', value: '8 Regions', note: '6 in West Bengal' },
  { label: 'Spectral Resolution', value: '10 m / px', note: 'Sentinel-2 B04 & B08' },
  { label: 'Active Risk Watchlist', value: '5 Modules', note: 'Integrated AI Pipeline' },
  { label: 'Report Export Format', value: 'PDF + Geo', note: 'Authority-Ready Briefs' },
]

const CORE_MODULES = [
  {
    icon: Trees,
    title: 'Deforestation Detection',
    desc: 'Multi-date NIR/Red vegetation differencing detects canopy loss, cluster area in km², centroid coordinates, and severity.',
    accent: 'text-[#75B989] border-[#75B989]/35 bg-[#123B3A]',
  },
  {
    icon: Building2,
    title: 'Urban Expansion Monitoring',
    desc: 'NDBI built-up mapping tracks newly impervious land, settlement cluster growth, and peri-urban land-use conversion.',
    accent: 'text-[#F2B65D] border-[#F2B65D]/35 bg-[#F2B65D]/10',
  },
  {
    icon: Droplets,
    title: 'Water Body Change Detection',
    desc: 'NDWI surface-water masking quantifies wetland contraction, seasonal lake oscillation, and reservoir expansion.',
    accent: 'text-[#20C9C3] border-[#20C9C3]/35 bg-[#123B3A]',
  },
  {
    icon: Waves,
    title: 'Flood Susceptibility Analysis',
    desc: 'Gradient-boosted terrain model combines elevation, 90-day rainfall, and runoff ratios to score geographical susceptibility.',
    accent: 'text-[#20C9C3] border-[#20C9C3]/35 bg-[#182A38]',
  },
  {
    icon: Activity,
    title: 'Vegetation Health Monitoring',
    desc: 'True multispectral NDVI separates healthy, stressed, and degraded canopies across multi-month observation trajectories.',
    accent: 'text-[#75B989] border-[#75B989]/35 bg-[#123B3A]',
  },
  {
    icon: BrainCircuit,
    title: 'Explainable AI ("Why Did This Change?")',
    desc: 'Separates verified spectral measurements from possible physical causes and recommends field verification actions.',
    accent: 'text-[#F2B65D] border-[#F2B65D]/35 bg-[#182A38]',
  },
]

const WORKFLOW_STEPS = [
  { step: '01', title: 'Select Location', text: 'Search any Indian city, district, state, West Bengal hotspot, or lat/lon coordinates.' },
  { step: '02', title: 'Retrieve Satellite & Climate Feeds', text: 'Query Sentinel-2 STAC catalogs, Open-Meteo rainfall/elevation, and FIRMS fire buffers.' },
  { step: '03', title: 'Compute Multispectral Indices', text: 'Calculate NDVI = (NIR - RED)/(NIR + RED), NDWI, NDBI, and RandomForest land-cover maps.' },
  { step: '04', title: 'Explain & Export Intelligence', text: 'Inspect Why-Did-This-Change diagnostics, predictive risk trends, and download PDF reports.' },
]

export const LandingPage: React.FC = () => {
  return (
    <div className="relative overflow-hidden">
      {/* Hero Section */}
      <section id="hero" className="relative mx-auto max-w-7xl px-4 pt-12 pb-20 sm:px-6 lg:pt-20">
        {/* Subtle atmospheric teal/navy depth */}
        <div className="pointer-events-none absolute -top-24 right-0 h-96 w-96 rounded-full bg-[#123B3A]/45 blur-3xl" />
        <div className="pointer-events-none absolute top-40 -left-24 h-80 w-80 rounded-full bg-[#20C9C3]/8 blur-3xl" />

        <div className="grid items-center gap-10 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-[#20C9C3]/35 bg-[#123B3A] px-3.5 py-1.5 font-mono text-[11px] font-semibold tracking-widest text-[#20C9C3] uppercase">
              <Satellite className="h-3.5 w-3.5" />
              AI-POWERED EARTH OBSERVATION
            </div>

            <h1 className="font-display text-4xl font-bold leading-tight tracking-tight text-[#F1F5F3] sm:text-5xl lg:text-[52px]">
              Observe Earth.{' '}
              <span className="bg-gradient-to-r from-[#20C9C3] to-[#75B989] bg-clip-text text-transparent">
                Understand Change.
              </span>{' '}
              Predict Tomorrow.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#A7B8B5] sm:text-lg">
              Transforming satellite observations into intelligent environmental insights through
              AI-powered geospatial analysis.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-[#20C9C3] px-6 py-3 text-sm font-semibold text-[#0B1724] shadow-md transition hover:bg-[#34dcd6]"
              >
                Explore Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#platform"
                className="inline-flex items-center gap-2 rounded-xl border border-[#A7B8B5]/30 bg-[#182A38] px-6 py-3 text-sm font-semibold text-[#F1F5F3] transition hover:border-[#20C9C3] hover:text-[#20C9C3]"
              >
                Discover Technology
                <Compass className="h-4 w-4 text-[#20C9C3]" />
              </a>
            </div>

            {/* Labelled Sample Telemetry Strip */}
            <div className="pt-4">
              <div className="mb-2.5 flex items-center gap-2">
                <DataBadge category="DEMONSTRATION DATA" compact />
                <span className="text-xs text-[#A7B8B5]">
                  Sample platform profile (automated satellite layers inside Dashboard)
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {SAMPLE_TELEMETRY.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-[#A7B8B5]/15 bg-[#182A38] p-3"
                  >
                    <p className="text-[11px] text-[#A7B8B5]">{item.label}</p>
                    <p className="mt-0.5 font-display text-lg font-bold text-[#20C9C3]">{item.value}</p>
                    <p className="text-[10px] text-[#A7B8B5]">{item.note}</p>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>

          {/* Main 3D Interactive Earth & Orbiting Satellites */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.75, delay: 0.1 }}
            className="lg:col-span-6"
          >
            <EarthGlobe3D />
          </motion.div>
        </div>
      </section>

      {/* About TERRASCOPE AI */}
      <section id="about" className="border-t border-[#A7B8B5]/15 bg-[#0B1724]/70 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-[#20C9C3]">
                About TERRASCOPE AI
              </span>
              <h2 className="mt-2 font-display text-3xl font-bold text-[#F1F5F3]">
                Beyond Static Satellite Maps — Actionable Environmental Intelligence
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#A7B8B5] sm:text-base">
                Conventional geospatial portals stop at visual imagery. TERRASCOPE AI processes
                multispectral bands (NIR, Red, Green, SWIR), historical rainfall, and elevation
                models in one unified software platform to quantify land-cover transitions, explain
                observed anomalies, and flag emerging ecological risks across India and West Bengal.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-[#A7B8B5]/15 bg-[#182A38] p-4">
                <Globe2 className="h-5 w-5 text-[#20C9C3]" />
                <h3 className="mt-2.5 text-sm font-semibold text-[#F1F5F3]">100% Software Architecture</h3>
                <p className="mt-1 text-xs text-[#A7B8B5]">
                  Operates entirely on orbital Earth-observation catalogs and meteorological APIs — no physical field sensors needed.
                </p>
              </div>
              <div className="rounded-xl border border-[#A7B8B5]/15 bg-[#123B3A] p-4">
                <ShieldAlert className="h-5 w-5 text-[#75B989]" />
                <h3 className="mt-2.5 text-sm font-semibold text-[#F1F5F3]">Strict Data Transparency</h3>
                <p className="mt-1 text-xs text-[#A7B8B5]">
                  Every metric is tagged as LIVE DATA, HISTORICAL DATA, or DEMONSTRATION DATA with source and resolution metadata.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="platform" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="mb-10 max-w-2xl">
          <span className="font-mono text-xs uppercase tracking-widest text-[#20C9C3]">
            How It Works
          </span>
          <h2 className="mt-2 font-display text-3xl font-bold text-[#F1F5F3]">
            Four-Stage Geospatial Intelligence Pipeline
          </h2>
        </div>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map((w) => (
            <div
              key={w.step}
              className="rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-5 transition hover:border-[#20C9C3]/50"
            >
              <span className="font-mono text-xs font-bold text-[#20C9C3]">STEP {w.step}</span>
              <h3 className="mt-2 font-display text-lg font-semibold text-[#F1F5F3]">{w.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-[#A7B8B5]">{w.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Core Features & AI Intelligence Engine */}
      <section id="features" className="border-t border-[#A7B8B5]/15 bg-[#0B1724]/70 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-[#20C9C3]">
                Core Features &amp; AI Intelligence Engine
              </span>
              <h2 className="mt-2 font-display text-3xl font-bold text-[#F1F5F3]">
                Five Integrated Monitoring Modules + Explainable AI
              </h2>
            </div>
            <Link
              to="/analysis"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#20C9C3] hover:underline"
            >
              Launch Satellite Image Analyzer <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {CORE_MODULES.map((m) => (
              <div
                key={m.title}
                className="rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-5 transition hover:border-[#20C9C3]/45"
              >
                <div className={`inline-flex rounded-xl border p-2.5 ${m.accent}`}>
                  <m.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-lg font-semibold text-[#F1F5F3]">{m.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#A7B8B5]">{m.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Environmental Impact & Data Sources */}
      <section id="datasources" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-4">
            <span className="font-mono text-xs uppercase tracking-widest text-[#20C9C3]">
              Environmental Impact
            </span>
            <h2 className="font-display text-3xl font-bold text-[#F1F5F3]">
              Built for Conservation Teams, Planners &amp; Disaster Authorities
            </h2>
            <p className="text-sm leading-relaxed text-[#A7B8B5]">
              From mangrove conservation in the Sundarbans and wildlife corridors in Buxa to rapid
              urbanization along Kolkata&apos;s eastern fringe and flood susceptibility in Ghatal,
              TERRASCOPE AI produces verifiable geospatial briefs ready for decision-makers.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-[#20C9C3] px-5 py-2.5 text-sm font-semibold text-[#0B1724] hover:bg-[#34dcd6]"
              >
                <Layers className="h-4 w-4" /> Explore Live Map
              </Link>
              <Link
                to="/reports"
                className="inline-flex items-center gap-2 rounded-xl border border-[#A7B8B5]/30 bg-[#182A38] px-5 py-2.5 text-sm font-semibold text-[#F1F5F3] hover:border-[#20C9C3]"
              >
                <FileBarChart2 className="h-4 w-4 text-[#20C9C3]" /> View PDF Reports
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 grid gap-4 sm:grid-cols-2">
            {[
              {
                name: 'Sentinel-2 L2A & Copernicus STAC',
                cat: 'LIVE DATA' as const,
                desc: '10m–20m multispectral bands (B02, B03, B04, B08 NIR, B11 SWIR) queried via Element84 Earth Search STAC.',
              },
              {
                name: 'Open-Meteo Weather, Archive & DEM',
                cat: 'LIVE DATA' as const,
                desc: 'Real-time meteorological telemetry, 90-day historical rainfall accumulation, and terrain elevation.',
              },
              {
                name: 'OpenStreetMap & Nominatim',
                cat: 'LIVE DATA' as const,
                desc: 'Interactive vector basemaps and city, district, state, and coordinate geocoding across India.',
              },
              {
                name: 'NASA FIRMS Active Fire & Baseline Profiles',
                cat: 'DEMONSTRATION DATA' as const,
                desc: 'Thermal hotspot integration (live with NASA_FIRMS_MAP_KEY) plus calibrated multispectral fallback.',
              },
            ].map((src) => (
              <div
                key={src.name}
                className="rounded-2xl border border-[#A7B8B5]/15 bg-[#182A38] p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <Database className="h-4 w-4 shrink-0 text-[#20C9C3] mt-0.5" />
                  <DataBadge category={src.cat} compact />
                </div>
                <h3 className="mt-3 text-sm font-semibold text-[#F1F5F3]">{src.name}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#A7B8B5]">{src.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-[#A7B8B5]/15 bg-[#0B1724] py-8 text-center text-xs text-[#A7B8B5]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-6">
          <span className="font-semibold text-[#F1F5F3]">
            TERRASCOPE AI — Observe Earth. Understand Change. Predict Tomorrow.
          </span>
          <span>100% Software-Based Environmental Intelligence Platform</span>
        </div>
      </footer>
    </div>
  )
}
