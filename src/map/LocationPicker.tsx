import 'leaflet/dist/leaflet.css'

import { Button, Group, Stack, Text } from '@mantine/core'
import { IconCurrentLocation } from '@tabler/icons-react'
import L from 'leaflet'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'
import { useEffect, useState } from 'react'
import { Circle, MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'

// Leaflet guesses where its marker images are from its CSS location and prefixes that
// path, which breaks once a bundler moves the files. Remove the guess and point it at the
// bundled images directly.
delete (L.Icon.Default.prototype as { _getIconUrl?: unknown })._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
})

export interface LatLng {
  latitude: number
  longitude: number
}

/** Central London, where the demo data lives. */
const DEFAULT_CENTER: [number, number] = [51.5072, -0.1276]

function ClickToPlace({ onPick }: { onPick: (point: LatLng) => void }) {
  useMapEvents({
    click: (event) => onPick({ latitude: event.latlng.lat, longitude: event.latlng.lng }),
  })
  return null
}

/**
 * Keeps the pin in view when it moves: zooms in on it, or with a radius, fits the whole
 * circle.
 */
function FollowValue({ value, radiusKm }: { value: LatLng | null; radiusKm?: number }) {
  const map = useMap()
  useEffect(() => {
    if (!value) return
    const center = L.latLng(value.latitude, value.longitude)
    if (radiusKm !== undefined)
      map.fitBounds(center.toBounds(radiusKm * 2000), { padding: [16, 16] })
    else map.setView(center, Math.max(map.getZoom(), 15))
  }, [map, value, radiusKm])
  return null
}

function round(n: number) {
  return Math.round(n * 1e6) / 1e6
}

/**
 * A map to choose a location: click to drop the pin, drag it to adjust, or use the
 * browser's location. Coordinates are rounded to about 10 cm.
 */
export function LocationPicker({
  value,
  onChange,
  error,
  height = 280,
  radiusKm,
  label = 'Location on the map',
}: {
  value: LatLng | null
  onChange: (point: LatLng) => void
  error?: string | null
  height?: number
  /** Draws a circle of this radius around the pin (e.g. a provider's service area). */
  radiusKm?: number
  label?: string
}) {
  const [locating, setLocating] = useState(false)
  const [locateError, setLocateError] = useState<string | null>(null)
  const pick = (point: LatLng) =>
    onChange({ latitude: round(point.latitude), longitude: round(point.longitude) })

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setLocateError("This browser can't share your location.")
      return
    }
    setLocating(true)
    setLocateError(null)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false)
        pick({ latitude: position.coords.latitude, longitude: position.coords.longitude })
      },
      () => {
        setLocating(false)
        setLocateError("Couldn't get your location. Click the map instead.")
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    )
  }

  return (
    <Stack gap={6}>
      <Group justify="space-between" wrap="nowrap">
        <Text size="sm" fw={500}>
          {label}
        </Text>
        <Button
          size="compact-sm"
          variant="subtle"
          leftSection={<IconCurrentLocation size={16} />}
          loading={locating}
          onClick={useMyLocation}
        >
          Use my location
        </Button>
      </Group>
      <div
        style={{
          height,
          borderRadius: 'var(--mantine-radius-md)',
          overflow: 'hidden',
          border: `1px solid ${error ? 'var(--mantine-color-error)' : 'var(--mantine-color-default-border)'}`,
        }}
      >
        <MapContainer
          center={value ? [value.latitude, value.longitude] : DEFAULT_CENTER}
          zoom={value ? 15 : 11}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <ClickToPlace onPick={pick} />
          <FollowValue value={value} radiusKm={radiusKm} />
          {value && radiusKm !== undefined && (
            <Circle
              center={[value.latitude, value.longitude]}
              radius={radiusKm * 1000}
              pathOptions={{
                color: 'var(--mantine-primary-color-filled)',
                weight: 2,
                fillOpacity: 0.12,
              }}
            />
          )}
          {value && (
            <Marker
              position={[value.latitude, value.longitude]}
              draggable
              eventHandlers={{
                dragend: (event) => {
                  const { lat, lng } = (event.target as L.Marker).getLatLng()
                  pick({ latitude: lat, longitude: lng })
                },
              }}
            />
          )}
        </MapContainer>
      </div>
      <Text size="xs" c={error || locateError ? 'red' : 'dimmed'}>
        {error ??
          locateError ??
          (value
            ? `Pinned at ${value.latitude.toFixed(5)}, ${value.longitude.toFixed(5)}. Drag the pin to adjust.`
            : 'Click the map where the service should happen.')}
      </Text>
    </Stack>
  )
}
