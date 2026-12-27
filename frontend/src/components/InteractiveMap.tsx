import { useEffect, useRef } from 'react'
import L from 'leaflet'
import type { Item } from '../types'
import { CAMPUS_CENTER } from '../lib/constants'

interface InteractiveMapProps {
  items?: Item[]
  selectedItemId?: number | null
  onSelectItem?: (item: Item) => void
  center?: [number, number]
  zoom?: number
  heightClass?: string
  radarCenter?: [number, number] | null
  radarRadiusKm?: number
  // Pin-picker mode for reporting flow
  pickerMode?: boolean
  pickedLocation?: [number, number] | null
  onPickLocation?: (lat: number, lng: number) => void
  // Optional pair highlight line for Smart Match comparison
  pairItems?: [Item, Item] | null
}

function pinSymbol(category: string): string {
  const c = category.toLowerCase()
  if (c === 'electronics') return 'E'
  if (c === 'wallets') return 'W'
  if (c === 'keys') return 'K'
  if (c === 'documents') return 'D'
  if (c === 'bags') return 'B'
  if (c === 'bottles') return 'H'
  if (c === 'eyewear') return 'G'
  return '•'
}

export function InteractiveMap({
  items = [],
  selectedItemId = null,
  onSelectItem,
  center = CAMPUS_CENTER,
  zoom = 16,
  heightClass = 'h-[480px]',
  radarCenter = null,
  radarRadiusKm = 0,
  pickerMode = false,
  pickedLocation = null,
  onPickLocation,
  pairItems = null,
}: InteractiveMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markersLayerRef = useRef<L.LayerGroup | null>(null)
  const overlayLayerRef = useRef<L.LayerGroup | null>(null)
  const pickerMarkerRef = useRef<L.Marker | null>(null)
  const onPickRef = useRef(onPickLocation)
  onPickRef.current = onPickLocation

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: false,
      scrollWheelZoom: true,
    })

    L.control.zoom({ position: 'bottomright' }).addTo(map)

    // OpenStreetMap standard tiles (zero API key required)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map)

    markersLayerRef.current = L.layerGroup().addTo(map)
    overlayLayerRef.current = L.layerGroup().addTo(map)

    if (pickerMode) {
      map.on('click', (evt: L.LeafletMouseEvent) => {
        onPickRef.current?.(evt.latlng.lat, evt.latlng.lng)
      })
    }

    mapRef.current = map

    // Fix sizing inside flex/tab containers
    const timer = window.setTimeout(() => map.invalidateSize(), 150)

    return () => {
      window.clearTimeout(timer)
      map.remove()
      mapRef.current = null
      markersLayerRef.current = null
      overlayLayerRef.current = null
      pickerMarkerRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickerMode])

  // Render Radar radius circle and optional match pair line
  useEffect(() => {
    const overlay = overlayLayerRef.current
    if (!overlay) return
    overlay.clearLayers()

    if (radarCenter && radarRadiusKm > 0) {
      L.circle(radarCenter, {
        radius: radarRadiusKm * 1000,
        color: '#0F766E',
        weight: 1.5,
        dashArray: '6 6',
        fillColor: '#14B8A6',
        fillOpacity: 0.08,
        interactive: false,
      }).addTo(overlay)
    }

    if (pairItems) {
      const [a, b] = pairItems
      L.polyline(
        [
          [a.latitude, a.longitude],
          [b.latitude, b.longitude],
        ],
        {
          color: '#0F766E',
          weight: 2.5,
          dashArray: '6 6',
          opacity: 0.85,
        },
      ).addTo(overlay)
    }
  }, [radarCenter, radarRadiusKm, pairItems])

  // Render item pins
  useEffect(() => {
    const layer = markersLayerRef.current
    const map = mapRef.current
    if (!layer || !map || pickerMode) return
    layer.clearLayers()

    items.forEach((item) => {
      const isSelected = item.id === selectedItemId
      const bg =
        item.status === 'Recovered'
          ? '#10B981'
          : item.report_type === 'lost'
            ? '#EA580C'
            : '#0F766E'
      const pulse = item.is_priority && item.status !== 'Recovered' ? 'findly-pin-pulse' : ''
      const colorStyle = item.report_type === 'lost' ? '#EA580C' : '#0F766E'

      const icon = L.divIcon({
        className: 'findly-pin',
        html: `<div class="findly-pin-inner ${pulse} ${isSelected ? 'selected' : ''}" style="background:${bg};color:${item.is_priority ? colorStyle : '#ffffff'}">
                 <span style="color:#ffffff;font-family:'Plus Jakarta Sans',sans-serif">${pinSymbol(item.category)}</span>
               </div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
        popupAnchor: [0, -18],
      })

      const marker = L.marker([item.latitude, item.longitude], { icon })
      const badgeColor =
        item.status === 'Recovered'
          ? 'background:#d1fae5;color:#065f46'
          : item.report_type === 'lost'
            ? 'background:#ffedd5;color:#c2410c'
            : 'background:#ccfbf1;color:#0f766e'

      marker.bindPopup(
        `<div style="padding:12px 14px;font-family:Inter,sans-serif">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px">
            <span style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;padding:2px 8px;border-radius:999px;${badgeColor}">${item.status}</span>
            <span style="font-size:11px;color:#64748b">${item.category}</span>
          </div>
          <div style="font-weight:600;font-size:13px;color:#0f172a;line-height:1.3;margin-bottom:4px">${escapeHtml(item.title)}</div>
          <div style="font-size:11.5px;color:#475569;margin-bottom:6px">${escapeHtml(item.location_name)}</div>
          ${item.match_count > 0 ? `<div style="font-size:11px;font-weight:600;color:#0f766e">⚡ ${item.match_count} potential match${item.match_count > 1 ? 'es' : ''}</div>` : ''}
        </div>`,
      )

      marker.on('click', () => onSelectItem?.(item))
      marker.addTo(layer)
    })

    if (pairItems) {
      const bounds = L.latLngBounds([
        [pairItems[0].latitude, pairItems[0].longitude],
        [pairItems[1].latitude, pairItems[1].longitude],
      ])
      map.fitBounds(bounds, { padding: [55, 55], maxZoom: 17 })
    }
  }, [items, selectedItemId, onSelectItem, pickerMode, pairItems])

  // Fly to selected item
  useEffect(() => {
    const map = mapRef.current
    if (!map || !selectedItemId || pairItems) return
    const item = items.find((i) => i.id === selectedItemId)
    if (item) {
      map.flyTo([item.latitude, item.longitude], Math.max(map.getZoom(), 16), { duration: 0.45 })
    }
  }, [selectedItemId, items, pairItems])

  // Picker marker
  useEffect(() => {
    const map = mapRef.current
    if (!map || !pickerMode) return
    if (!pickedLocation) {
      if (pickerMarkerRef.current) {
        pickerMarkerRef.current.remove()
        pickerMarkerRef.current = null
      }
      return
    }
    const [lat, lng] = pickedLocation
    const icon = L.divIcon({
      className: 'findly-pin',
      html: `<div class="findly-pin-inner findly-pin-pulse selected" style="background:#0F766E;color:#0F766E">
               <span style="color:#fff;font-size:14px">⌖</span>
             </div>`,
      iconSize: [34, 34],
      iconAnchor: [17, 17],
    })
    if (pickerMarkerRef.current) {
      pickerMarkerRef.current.setLatLng([lat, lng])
    } else {
      pickerMarkerRef.current = L.marker([lat, lng], { icon, draggable: true }).addTo(map)
      pickerMarkerRef.current.on('dragend', () => {
        const pos = pickerMarkerRef.current?.getLatLng()
        if (pos) onPickRef.current?.(pos.lat, pos.lng)
      })
    }
    map.panTo([lat, lng], { animate: true, duration: 0.35 })
  }, [pickerMode, pickedLocation])

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 ${heightClass}`}>
      <div ref={containerRef} className="w-full h-full z-0" />
      {pickerMode && (
        <div className="pointer-events-none absolute top-3 left-3 z-[400] rounded-full bg-white/95 backdrop-blur px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm border border-slate-200">
          Click on the map or drag pin to mark exact spot
        </div>
      )}
    </div>
  )
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}
