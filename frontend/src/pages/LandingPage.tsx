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
  Radar,
  Satellite,
  ShieldAlert,
  Trees,
  Waves,
} from 'lucide-react'
import { DataBadge } from '../components/DataBadge'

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

        <div className="grid items-center gap-12 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="lg:col-span-7 space-y-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-[#20C9C3]/35 bg-[#123B3A] px-3.5 py-1.5 text-xs font-medium text-[#20C9C3]">
              <Satellite className="h-3.5 w-3.5" />
              Software-Only Satellite Earth Observation &amp; Predictive AI
            </div>

            <h1 className="font-display text-4xl font-bold leading-tight tracking-tight text-[#F1F5F3] sm:text-5xl lg:text-[54px]">
              Observe Earth.{' '}
              <span className="bg-gradient-to-r from-[#20C9C3] to-[#75B989] bg-clip-text text-transparent">
                Understand Change.
              </span>{' '}
              Predict Tomorrow.
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-[#A7B8B5] sm:text-lg">
              Transforming satellite observations into intelligent environmental insights through AI,
              geospatial analytics, and predictive environmental monitoring. Zero hardware required.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-[#20C9C3] px-6 py-3 text-sm font-semibold text-[#0B1724] shadow-md transition hover:bg-[#34dcd6]"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#platform"
                className="inline-flex items-center gap-2 rounded-xl border border-[#A7B8B5]/30 bg-[#182A38] px-6 py-3 text-sm font-semibold text-[#F1F5F3] transition hover:border-[#20C9C3] hover:text-[#20C9C3]"
              >
                Explore Platform
                <Compass className="h-4 w-4 text-[#20C9C3]" />
              </a>
            </div>

            {/* Labelled Sample Telemetry Strip */}
            <div className="pt-4">
              <div className="mb-2.5 flex items-center gap-2">
                <DataBadge category="DEMONSTRATION DATA" compact />
                <span className="text-xs text-[#A7B8B5]">
                  Sample platform operational profile (live API feeds inside Dashboard)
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

          {/* Orbital & Geospatial Visualization */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.1 }}
            className="lg:col-span-5"
          >
            <div className="relative rounded-2xl border border-[#A7B8B5]/20 bg-[#182A38] p-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#A7B8B5]/15 pb-3">
                <div className="flex items-center gap-2">
                  <Radar className="h-4 w-4 text-[#20C9C3]" />
                  <span className="font-mono text-xs text-[#F1F5F3]">SENTINEL-2 ORBITAL TELEMETRY</span>
                </div>
                <DataBadge category="DEMONSTRATION DATA" compact />
              </div>

              {/* SVG Orbital Earth + West Bengal Geo Grid Visual */}
              <div className="relative my-4 flex items-center justify-center overflow-hidden rounded-xl border border-[#A7B8B5]/15 bg-[#0B1724] p-6">
                <svg viewBox="0 0 360 280" className="h-64 w-full">
                  <defs>
                    <radialGradient id="midnightEarth" cx="50%" cy="45%" r="55%">
                      <stop offset="0%" stopColor="#123B3A" stopOpacity="0.95" />
                      <stop offset="60%" stopColor="#182A38" stopOpacity="0.85" />
                      <stop offset="100%" stopColor="#0B1724" stopOpacity="0.98" />
                    </radialGradient>
                  </defs>
                  {/* Lat/Lon grid lines */}
                  <g stroke="#20C9C3" strokeWidth="0.6" strokeDasharray="3 3" opacity="0.22">
                    <line x1="20" y1="70" x2="340" y2="70" />
                    <line x1="20" y1="140" x2="340" y2="140" />
                    <line x1="20" y1="210" x2="340" y2="210" />
                    <line x1="90" y1="20" x2="90" y2="260" />
                    <line x1="180" y1="20" x2="180" y2="260" />
                    <line x1="270" y1="20" x2="270" y2="260" />
                  </g>
                  {/* Earth sphere */}
                  <circle cx="180" cy="140" r="88" fill="url(#midnightEarth)" stroke="#20C9C3" strokeWidth="1.2" strokeOpacity="0.55" />
                  {/* Landmass & vegetation contours */}
                  <path
                    d="M140 92 Q165 82 188 100 T215 135 Q205 168 182 188 Q162 170 152 145 Q134 118 140 92 Z"
                    fill="#75B989"
                    fillOpacity="0.26"
                    stroke="#75B989"
                    strokeWidth="1.2"
                  />
                  <path
                    d="M172 135 L196 130 L204 152 L180 162 Z"
                    fill="#20C9C3"
                    fillOpacity="0.24"
                    stroke="#20C9C3"
                    strokeWidth="1"
                  />
                  {/* Orbital ring */}
                  <ellipse
                    cx="180"
                    cy="140"
                    rx="132"
                    ry="46"
                    transform="rotate(-22 180 140)"
                    fill="none"
                    stroke="#20C9C3"
                    strokeWidth="1"
                    strokeDasharray="4 4"
                    opacity="0.5"
                  />
                  {/* Animated satellite node */}
                  <motion.g
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 16, ease: 'linear' }}
                    style={{ transformOrigin: '180px 140px' }}
                  >
                    <circle cx="295" cy="100" r="5" fill="#20C9C3" />
                    <circle cx="295" cy="100" r="10" fill="#20C9C3" fillOpacity="0.18" />
                  </motion.g>
                  {/* Hotspot markers */}
                  <circle cx="190" cy="142" r="4" fill="#F2B65D" />
                  <circle cx="176" cy="112" r="4" fill="#E76F65" />
                  <circle cx="186" cy="158" r="3.5" fill="#20C9C3" />
                  <text x="198" y="145" fill="#F1F5F3" fontSize="9" fontFamily="monospace">
                    WEST BENGAL AOI
                  </text>
                </svg>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg border border-[#A7B8B5]/15 bg-[#123B3A] p-2">
                  <p className="font-mono text-[10px] text-[#A7B8B5]">NDVI FORMULA</p>
                  <p className="mt-0.5 font-mono text-xs text-[#75B989]">(B08-B04)/(B08+B04)</p>
                </div>
                <div className="rounded-lg border border-[#A7B8B5]/15 bg-[#0B1724] p-2">
                  <p className="font-mono text-[10px] text-[#A7B8B5]">ML CLASSIFIER</p>
                  <p className="mt-0.5 font-mono text-xs text-[#20C9C3]">RandomForest 5-Class</p>
                </div>
                <div className="rounded-lg border border-[#A7B8B5]/15 bg-[#0B1724] p-2">
                  <p className="font-mono text-[10px] text-[#A7B8B5]">RISK ENGINE</p>
                  <p className="mt-0.5 font-mono text-xs text-[#F2B65D]">Ridge + GBoost</p>
                </div>
              </div>
            </div>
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
