import React, { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { Layers, Loader2, Map as MapIcon, Satellite, Sliders } from 'lucide-react'
import type { AutomatedLayerResponse, LayerType, LocationItem } from '../types/api'

export type MonitoringLayer = LayerType

interface Props {
  locations: LocationItem[]
  selectedLocation: LocationItem | null
  activeLayer: LayerType
  layerData: AutomatedLayerResponse | null
  loadingLayer: boolean
  onSelectLocation: (loc: LocationItem) => void
  onChangeLayer: (layer: LayerType) => void
  onSelectHotspot?: (featureProps: Record<string, any>) => void
  heightClass?: string
}

const LAYER_OPTIONS: Array<{ id: LayerType; label: string; dot: string }> = [
  { id: 'vegetation', label: 'Vegetation Coverage', dot: '#75B989' },
  { id: 'deforestation', label: 'Deforestation Detection', dot: '#E76F65' },
  { id: 'water', label: 'Water-Body Monitor', dot: '#20C9C3' },
  { id: 'urban', label: 'Urban Expansion', dot: '#F2B65D' },
  { id: 'flood', label: 'Flood Susceptibility', dot: '#5B9BD5' },
]

export const InteractiveMap: React.FC<Props> = ({
  locations,
  selectedLocation,
  activeLayer,
  layerData,
  loadingLayer,
  onSelectLocation,
  onChangeLayer,
  onSelectHotspot,
  heightClass = 'h-[540px]',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markersGroupRef = useRef<L.LayerGroup | null>(null)
  const rasterOverlayRef = useRef<L.ImageOverlay | null>(null)
  const vectorLayerRef = useRef<L.GeoJSON | null>(null)
  const osmTileRef = useRef<L.TileLayer | null>(null)
  const satTileRef = useRef<L.TileLayer | null>(null)

  const [basemap, setBasemap] = useState<'satellite' | 'osm'>('satellite')
  const [opacity, setOpacity] = useState<number>(0.82)

  // Initialize Leaflet Map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = L.map(containerRef.current, {
      center: [23.2, 88.2],
      zoom: 6,
      zoomControl: true,
    })

    const satLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
        maxZoom: 18,
      }
    )

    const osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19,
    })

    satLayer.addTo(map)
    osmTileRef.current = osmLayer
    satTileRef.current = satLayer
    markersGroupRef.current = L.layerGroup().addTo(map)
    mapRef.current = map

    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  // Basemap switching
  useEffect(() => {
    const map = mapRef.current
    if (!map || !osmTileRef.current || !satTileRef.current) return
    if (basemap === 'satellite') {
      if (map.hasLayer(osmTileRef.current)) map.removeLayer(osmTileRef.current)
      if (!map.hasLayer(satTileRef.current)) satTileRef.current.addTo(map)
    } else {
      if (map.hasLayer(satTileRef.current)) map.removeLayer(satTileRef.current)
      if (!map.hasLayer(osmTileRef.current)) osmTileRef.current.addTo(map)
    }
  }, [basemap])

  // Render region markers & outlines (all clickable to select region)
  useEffect(() => {
    const map = mapRef.current
    const group = markersGroupRef.current
    if (!map || !group) return

    group.clearLayers()

    locations.forEach((loc) => {
      const isSelected = selectedLocation?.id === loc.id
      if (loc.boundary_geojson) {
        L.geoJSON(loc.boundary_geojson as any, {
          style: {
            color: isSelected ? '#20C9C3' : '#A7B8B5',
            weight: isSelected ? 2 : 1,
            dashArray: isSelected ? undefined : '4 4',
            fillOpacity: isSelected ? 0.04 : 0.02,
          },
        })
          .on('click', () => onSelectLocation(loc))
          .addTo(group)
      }

      const marker = L.circleMarker([loc.latitude, loc.longitude], {
        radius: isSelected ? 8 : 6,
        color: '#F1F5F3',
        weight: isSelected ? 2.5 : 1.5,
        fillColor: isSelected ? '#20C9C3' : '#123B3A',
        fillOpacity: 1,
      })

      marker.bindTooltip(
        `<div class="text-xs"><strong>${loc.name}</strong><br/>${loc.state || 'India'} · Click to run automated layer</div>`,
        { direction: 'top', offset: [0, -6] }
      )
      marker.on('click', () => onSelectLocation(loc))
      marker.addTo(group)
    })
  }, [locations, selectedLocation?.id, onSelectLocation])

  // Automatically load & render data-driven RGBA raster overlay + vector hotspots from backend
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    if (rasterOverlayRef.current) {
      map.removeLayer(rasterOverlayRef.current)
      rasterOverlayRef.current = null
    }
    if (vectorLayerRef.current) {
      map.removeLayer(vectorLayerRef.current)
      vectorLayerRef.current = null
    }

    if (!layerData) return

    const bounds = L.latLngBounds(layerData.bounds[0], layerData.bounds[1])
    const overlay = L.imageOverlay(layerData.raster_data_url, bounds, {
      opacity,
      interactive: true,
    }).addTo(map)
    rasterOverlayRef.current = overlay

    if (layerData.vector_features?.features?.length) {
      const vec = L.geoJSON(layerData.vector_features as any, {
        style: (feat) => ({
          color: feat?.properties?.color || '#20C9C3',
          weight: 1.8,
          fillOpacity: 0.08,
        }),
        onEachFeature: (feat, lyr) => {
          const p = feat.properties || {}
          lyr.bindTooltip(
            `<div class="text-xs"><strong>${p.name || 'Detected Cluster'}</strong><br/>Area: ${p.area_sq_km ?? '—'} km² · ${p.severity || ''}</div>`,
            { sticky: true }
          )
          lyr.on('click', () => {
            if (onSelectHotspot) onSelectHotspot(p)
          })
        },
      }).addTo(map)
      vectorLayerRef.current = vec
    }
  }, [layerData])

  // Live opacity updates without re-fetching raster
  useEffect(() => {
    if (rasterOverlayRef.current) {
      rasterOverlayRef.current.setOpacity(opacity)
    }
  }, [opacity])

  // Smooth zoom to selected region
  useEffect(() => {
    const map = mapRef.current
    if (!map || !selectedLocation) return
    map.flyTo([selectedLocation.latitude, selectedLocation.longitude], 11, {
      duration: 0.85,
    })
  }, [selectedLocation?.id])

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#A7B8B5]/20 bg-[#0B1724] shadow-xl">
      {/* Top Layer & Opacity Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#A7B8B5]/15 bg-[#0B1724] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 flex items-center gap-1 text-xs font-medium text-[#A7B8B5]">
            <Layers className="h-3.5 w-3.5 text-[#20C9C3]" />
            Auto Layer:
          </span>
          {LAYER_OPTIONS.map((opt) => {
            const active = activeLayer === opt.id
            return (
              <button
                key={opt.id}
                onClick={() => onChangeLayer(opt.id)}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? 'border border-[#20C9C3]/60 bg-[#123B3A] text-[#F1F5F3]'
                    : 'border border-[#A7B8B5]/15 bg-[#182A38] text-[#A7B8B5] hover:border-[#20C9C3]/40 hover:text-[#F1F5F3]'
                }`}
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: opt.dot }} />
                {opt.label}
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-3">
          {/* Opacity Control */}
          <label className="hidden items-center gap-2 text-[11px] text-[#A7B8B5] sm:flex">
            <Sliders className="h-3.5 w-3.5 text-[#20C9C3]" />
            <span>Opacity</span>
            <input
              type="range"
              min={0.15}
              max={1}
              step={0.05}
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
              className="w-20 accent-[#20C9C3]"
            />
            <span className="w-7 font-mono text-[#F1F5F3]">{Math.round(opacity * 100)}%</span>
          </label>

          {/* Basemap Switcher */}
          <div className="flex items-center rounded-lg border border-[#A7B8B5]/20 bg-[#182A38] p-0.5 text-xs">
            <button
              onClick={() => setBasemap('satellite')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                basemap === 'satellite'
                  ? 'bg-[#20C9C3] font-semibold text-[#0B1724]'
                  : 'text-[#A7B8B5] hover:text-[#F1F5F3]'
              }`}
            >
              <Satellite className="h-3 w-3" />
              Satellite
            </button>
            <button
              onClick={() => setBasemap('osm')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                basemap === 'osm'
                  ? 'bg-[#20C9C3] font-semibold text-[#0B1724]'
                  : 'text-[#A7B8B5] hover:text-[#F1F5F3]'
              }`}
            >
              <MapIcon className="h-3 w-3" />
              OSM
            </button>
          </div>
        </div>
      </div>

      {/* Map Viewport + Automated Processing Overlay + Dynamic Legend */}
      <div className="relative">
        <div ref={containerRef} className={`w-full ${heightClass}`} />

        {loadingLayer && (
          <div className="pointer-events-none absolute top-3 right-3 z-[400] flex items-center gap-2 rounded-xl border border-[#20C9C3]/40 bg-[#0B1724]/90 px-3 py-2 text-xs text-[#20C9C3] shadow-lg backdrop-blur">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Computing automated raster layer...
          </div>
        )}

        {/* Dynamic Auto-Generated Legend */}
        {layerData?.legend && layerData.legend.length > 0 && (
          <div className="absolute bottom-4 left-3 z-[400] max-w-[270px] rounded-xl border border-[#A7B8B5]/25 bg-[#0B1724]/92 p-3 text-[11px] shadow-xl backdrop-blur">
            <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-[#A7B8B5]/15 pb-1">
              <span className="font-semibold text-[#F1F5F3]">{layerData.analysis_label}</span>
            </div>
            <div className="space-y-1.5">
              {layerData.legend.map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 overflow-hidden">
                    <span
                      className="h-3 w-3 shrink-0 rounded-sm border border-white/15"
                      style={{ backgroundColor: item.color }}
                    />
                    <div className="truncate">
                      <p className="truncate font-medium text-[#F1F5F3]">{item.label}</p>
                      <p className="text-[10px] text-[#A7B8B5]">{item.range}</p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono">
                    <p className="text-[#F1F5F3]">{item.pct}%</p>
                    <p className="text-[10px] text-[#A7B8B5]">{item.area_sq_km} km²</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#A7B8B5]/15 bg-[#0B1724] px-3.5 py-2 text-[11px] text-[#A7B8B5]">
        <span>
          Source:{' '}
          <strong className="text-[#F1F5F3]">
            {layerData?.provenance?.source_name || 'Select a region'}
          </strong>
          {layerData?.provenance?.date_after ? ` · Obs: ${layerData.provenance.date_after}` : ''}
        </span>
        <span className="font-mono">
          {layerData
            ? `Cloud-free: ${layerData.statistics.cloud_free_pct}% · Res: ${layerData.provenance.spatial_resolution_m}m`
            : 'Automatic raster & vector engine'}
        </span>
      </div>
    </div>
  )
}
