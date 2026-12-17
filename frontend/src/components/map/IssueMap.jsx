import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect } from 'react'
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import { Link } from 'react-router-dom'
import { CATEGORIES, getPriorityLevel } from '../../lib/constants'
import { DEFAULT_MAP_CENTER } from '../../lib/constants'

const pinIcon = (color) =>
  L.divIcon({
    className: '',
    html: `<span class="map-pin" style="--c:${color}"></span>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    popupAnchor: [0, -12],
  })

function Recenter({ center, zoom }) {
  const map = useMap()
  useEffect(() => {
    map.setView([center.lat, center.lng], zoom ?? map.getZoom(), { animate: true })
  }, [center.lat, center.lng, zoom, map])
  return null
}

function ClickToPick({ onPick }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) })
  return null
}

/**
 * OpenStreetMap view (dark-tinted via CSS).
 *  - `complaints`: renders priority-coloured pins with a popup linking to `detailsBase/:id`
 *  - `picker` + `value` + `onPick`: lets the user click or drag a single pin (report form)
 */
export default function IssueMap({ complaints = [], center = DEFAULT_MAP_CENTER, zoom = 12, detailsBase, picker = false, value, onPick, className = 'h-80' }) {
  return (
    <div className={`dark-map relative isolate overflow-hidden rounded-2xl ring-1 ring-white/10 ${className}`}>
      <MapContainer center={[center.lat, center.lng]} zoom={zoom} scrollWheelZoom={false} className="h-full w-full" attributionControl>
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Recenter center={center} zoom={picker && value ? 16 : undefined} />
        {picker && onPick && <ClickToPick onPick={onPick} />}
        {picker && value && (
          <Marker
            position={[value.lat, value.lng]}
            icon={pinIcon('#34d399')}
            draggable
            eventHandlers={{ dragend: (e) => onPick?.({ lat: e.target.getLatLng().lat, lng: e.target.getLatLng().lng }) }}
          />
        )}
        {complaints.map((c) => {
          const level = getPriorityLevel(c.priorityScore)
          return (
            <Marker key={c.id} position={[c.location.lat, c.location.lng]} icon={pinIcon(level.hex)} title={c.title}>
              <Popup>
                <p className="text-xs text-slate-400">{CATEGORIES[c.category].label} · {level.label} priority</p>
                <p className="mt-0.5 text-sm font-semibold text-white">{c.title}</p>
                {detailsBase && (
                  <Link to={`${detailsBase}/${c.id}`} className="mt-2 inline-block text-xs font-semibold text-emerald-300 underline underline-offset-2">
                    View details
                  </Link>
                )}
              </Popup>
            </Marker>
          )
        })}
      </MapContainer>
    </div>
  )
}
