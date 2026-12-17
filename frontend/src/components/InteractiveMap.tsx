import React, { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { Layers, Map as MapIcon, Satellite } from 'lucide-react'
import type { LocationItem } from '../types/api'

export type MonitoringLayer =
  | 'vegetation'
  | 'deforestation'
  | 'urban'
  | 'water'
  | 'flood'

interface Props {
  locations: LocationItem[]
  selectedLocation: LocationItem | null
  activeLayer: MonitoringLayer
  onSelectLocation: (loc: LocationItem) => void
  onChangeLayer: (layer: MonitoringLayer) => void
  heightClass?: string
}

const LAYER_META: Record<
  MonitoringLayer,
  { label: string; color: string; description: string }
> = {
  vegetation: {
    label: 'Vegetation Coverage',
    color: '#75B989',
    description: 'NDVI canopy density & vegetation health index',
  },
  deforestation: {
    label: 'Deforestation',
    color: '#E76F65',
    description: 'Multi-date forest canopy loss clusters',
  },
  urban: {
    label: 'Urban Expansion',
    color: '#F2B65D',
    description: 'NDBI impervious built-up growth zones',
  },
  water: {
    label: 'Water Body Changes',
    color: '#20C9C3',
    description: 'NDWI surface water & wetland extent shifts',
  },
  flood: {
    label: 'Flood Susceptibility',
    color: '#5B9BD5',
    description: 'Terrain elevation & cumulative rainfall susceptibility',
  },
}

export const InteractiveMap: React.FC<Props> = ({
  locations,
  selectedLocation,
  activeLayer,
  onSelectLocation,
  onChangeLayer,
  heightClass = 'h-[520px]',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const layerGroupRef = useRef<L.LayerGroup | null>(null)
  const osmTileRef = useRef<L.TileLayer | null>(null)
  const satTileRef = useRef<L.TileLayer | null>(null)
  const [basemap, setBasemap] = useState<'satellite' | 'osm'>('satellite')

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

    const group = L.layerGroup().addTo(map)
    layerGroupRef.current = group
    mapRef.current = map

    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  // Toggle basemap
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

  // Render markers, boundaries, and environmental heat circles for active layer
  useEffect(() => {
    const map = mapRef.current
    const group = layerGroupRef.current
    if (!map || !group) return

    group.clearLayers()
    const layerColor = LAYER_META[activeLayer].color

    locations.forEach((loc) => {
      const isSelected = selectedLocation?.id === loc.id
      const focus = loc.primary_focus.toLowerCase()

      let intensity = 0.45
      if (activeLayer === 'deforestation' && focus.includes('deforest')) intensity = 0.85
      if (activeLayer === 'urban' && focus.includes('urban')) intensity = 0.85
      if (activeLayer === 'water' && (focus.includes('water') || focus.includes('wetland'))) intensity = 0.85
      if (activeLayer === 'flood' && (focus.includes('flood') || (loc.elevation_m ?? 50) < 20)) intensity = 0.88
      if (activeLayer === 'vegetation') intensity = Math.min(0.9, Math.max(0.35, loc.latest_ndvi ?? 0.55))

      const heatRadiusMeters = Math.max(4500, Math.sqrt(loc.area_sq_km) * 1150)
      L.circle([loc.latitude, loc.longitude], {
        radius: heatRadiusMeters,
        color: layerColor,
        weight: isSelected ? 2.5 : 1,
        opacity: isSelected ? 0.95 : 0.48,
        fillColor: layerColor,
        fillOpacity: intensity * (isSelected ? 0.34 : 0.2),
      })
        .on('click', () => onSelectLocation(loc))
        .addTo(group)

      if (loc.boundary_geojson) {
        L.geoJSON(loc.boundary_geojson as any, {
          style: {
            color: isSelected ? '#20C9C3' : layerColor,
            weight: isSelected ? 2.5 : 1.2,
            dashArray: isSelected ? undefined : '4 4',
            fillOpacity: isSelected ? 0.14 : 0.05,
          },
        })
          .on('click', () => onSelectLocation(loc))
          .addTo(group)
      }

      const marker = L.circleMarker([loc.latitude, loc.longitude], {
        radius: isSelected ? 9 : 6.5,
        color: '#F1F5F3',
        weight: isSelected ? 2.5 : 1.5,
        fillColor: isSelected ? '#20C9C3' : layerColor,
        fillOpacity: 1,
      })

      marker.bindTooltip(
        `<div class="text-xs"><strong>${loc.name}</strong><br/>${loc.state || 'India'} · Risk: ${
          loc.latest_risk_level || 'Moderate'
        }</div>`,
        { direction: 'top', offset: [0, -6] }
      )
      marker.on('click', () => onSelectLocation(loc))
      marker.addTo(group)
    })
  }, [locations, selectedLocation, activeLayer, onSelectLocation])

  // Fly to selected location
  useEffect(() => {
    const map = mapRef.current
    if (!map || !selectedLocation) return
    map.flyTo([selectedLocation.latitude, selectedLocation.longitude], 10, {
      duration: 0.9,
    })
  }, [selectedLocation?.id])

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#A7B8B5]/20 bg-[#0B1724] shadow-2xl">
      {/* Top Floating Layer Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#A7B8B5]/15 bg-[#0B1724] px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 flex items-center gap-1 text-xs font-medium text-[#A7B8B5]">
            <Layers className="h-3.5 w-3.5 text-[#20C9C3]" />
            Layer:
          </span>
          {(Object.keys(LAYER_META) as MonitoringLayer[]).map((key) => {
            const active = activeLayer === key
            return (
              <button
                key={key}
                onClick={() => onChangeLayer(key)}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? 'border border-[#20C9C3]/60 bg-[#123B3A] text-[#F1F5F3]'
                    : 'border border-[#A7B8B5]/20 bg-[#182A38] text-[#A7B8B5] hover:border-[#20C9C3]/40 hover:text-[#F1F5F3]'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: LAYER_META[key].color }}
                />
                {LAYER_META[key].label}
              </button>
            )
          })}
        </div>

        {/* Basemap Switcher */}
        <div className="flex items-center rounded-lg border border-[#A7B8B5]/20 bg-[#182A38] p-0.5 text-xs">
          <button
            onClick={() => setBasemap('satellite')}
            className={`flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
              basemap === 'satellite' ? 'bg-[#20C9C3] text-[#0B1724] font-semibold' : 'text-[#A7B8B5] hover:text-[#F1F5F3]'
            }`}
          >
            <Satellite className="h-3 w-3" />
            Satellite
          </button>
          <button
            onClick={() => setBasemap('osm')}
            className={`flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
              basemap === 'osm' ? 'bg-[#20C9C3] text-[#0B1724] font-semibold' : 'text-[#A7B8B5] hover:text-[#F1F5F3]'
            }`}
          >
            <MapIcon className="h-3 w-3" />
            OSM Map
          </button>
        </div>
      </div>

      {/* Map Canvas */}
      <div ref={containerRef} className={`w-full ${heightClass}`} />

      {/* Bottom Legend Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#A7B8B5]/15 bg-[#0B1724] px-3 py-2 text-[11px] text-[#A7B8B5]">
        <div className="flex items-center gap-2">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: LAYER_META[activeLayer].color }}
          />
          <span className="font-medium text-[#F1F5F3]">{LAYER_META[activeLayer].label}:</span>
          <span>{LAYER_META[activeLayer].description}</span>
        </div>
        <span className="font-mono text-[#A7B8B5]">
          Click any region marker or boundary to inspect environmental telemetry
        </span>
      </div>
    </div>
  )
}
