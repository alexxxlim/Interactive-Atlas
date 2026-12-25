import { useEffect, useRef, useState } from 'react'
import type { Dispatch, KeyboardEvent, SetStateAction } from 'react'
import type { Position } from 'geojson'
import { geoJSON, latLng, latLngBounds, map, tileLayer, tooltip } from 'leaflet'
import type { LatLng, LatLngBounds, Map as LeafletMap, LeafletMouseEvent, PathOptions, Polygon as LeafletPolygon, Tooltip } from 'leaflet'
import type { MapMode } from '../controls/AtlasControls'
import type { AtlasData, Indicator, Region, RegionGeometry, RegionPair, Regions, RegionValues } from '../data/atlasFiles'
import { formatValue } from '../data/formatValue'
import { getRegionAnchor } from './regionAnchor'
import 'leaflet/dist/leaflet.css'
import './atlas-map.css'

type Domain = { min: number; max: number }
type MapSelection = {
  selectedCode?: string
  setSelectedCode: Dispatch<SetStateAction<string | undefined>>
}

type MapProps = MapSelection & {
  mode: MapMode
  data?: AtlasData
  indicator?: Indicator
  pair?: RegionPair
  year?: number
  statusMessage?: string
}

type RegionLayer = { region: Region; polygon: LeafletPolygon; anchor?: LatLng }
type RegionMap = { map: LeafletMap; bounds: LatLngBounds; layers: Map<string, RegionLayer>; info: Tooltip }

function regionCodeFromTarget(target: EventTarget | null) {
  return target instanceof Element ? target.getAttribute('data-region-code') ?? undefined : undefined
}

function valueRange(values?: RegionValues): Domain | undefined {
  const reported = [...(values?.values() ?? [])].filter(value => value !== null)
  if (reported.length) return { min: Math.min(...reported), max: Math.max(...reported) }
}

function fillColor(value: number | null | undefined, min?: number, max?: number) {
  if (value == null || min === undefined || max === undefined) return 'var(--color-map-missing)'
  if (min === max) return 'var(--color-map-base)'
  const fraction = Math.max(0, Math.min(1, (value - min) / (max - min)))
  return fraction <= 0.5
    ? `color-mix(in srgb, var(--color-map-light), var(--color-map-base) ${fraction * 200}%)`
    : `color-mix(in srgb, var(--color-map-base), var(--color-map-dark) ${(fraction - 0.5) * 200}%)`
}

function tooltipReading(indicator: Indicator | undefined, year: number, value: number | null | undefined) {
  if (!indicator) return
  const units = value == null ? '' : ` ${indicator.unit}`
  return `${formatValue(value)}${units} · ${year}`
}

function tooltipContent(region: Region, reading?: string) {
  const content = document.createElement('div')
  const name = document.createElement('strong')
  name.textContent = region.region_name
  content.append(name)
  if (reading) {
    const text = document.createElement('span')
    text.textContent = reading
    content.append(text)
  }
  return content
}

function MapLegend({ domain, unit }: { domain?: Domain; unit: string }) {
  return (
    <div className="map-legend" aria-label="Шкала значений">
      {domain && (
        <div className="map-legend-scale">
          <div className="map-legend-values">
            <span>{formatValue(domain.min)}</span>
            <span>{unit}</span>
            {domain.min !== domain.max && <span>{formatValue(domain.max)}</span>}
          </div>
          <div className="map-legend-ramp" data-single-value={domain.min === domain.max} aria-hidden="true" />
        </div>
      )}
      <span className="map-legend-missing"><i aria-hidden="true" />Нет данных</span>
    </div>
  )
}

function MapViewport({ regions, mode, year, indicator, values, domain, pair, selectedCode, setSelectedCode }: MapSelection & {
  regions: Regions
  mode: MapMode
  year: number
  indicator?: Indicator
  values?: RegionValues
  domain?: Domain
  pair?: RegionPair
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<RegionMap>(null)
  const [hoveredCode, setHoveredCode] = useState<string>()
  const [focusedCode, setFocusedCode] = useState<string>()
  const overviewCode = mode === 'overview' ? selectedCode : undefined
  const infoCode = overviewCode ?? focusedCode ?? hoveredCode
  const firstCode = mode === 'comparison' ? pair?.[0].region_code : undefined
  const secondCode = mode === 'comparison' ? pair?.[1].region_code : undefined
  const min = domain?.min
  const max = domain?.max

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const leafletMap = map(container, { scrollWheelZoom: false, zoomSnap: 0.25, minZoom: 2, maxZoom: 18 })
    leafletMap.attributionControl.setPrefix(false)
    tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      maxZoom: 18,
    }).addTo(leafletMap)

    const layers = new Map<string, RegionLayer>()
    // Rejoin the parts of Chukotka on the display side of the antimeridian.
    const coordsToLatLng = ([lng, lat]: Position) => latLng(lat, lng < 0 ? lng + 360 : lng)
    const group = geoJSON<Region, RegionGeometry>(regions, {
      coordsToLatLng,
      onEachFeature: (feature, layer) => {
        const polygon = layer as LeafletPolygon
        // Keep small regions from collapsing at the country-wide zoom.
        polygon.options.smoothFactor = 0.5
        const code = feature.properties.region_code
        const point = getRegionAnchor(feature.geometry, position => leafletMap.project(coordsToLatLng(position), 0))
        const anchor = point && leafletMap.unproject(point, 0)
        polygon.on({
          mouseover: () => setHoveredCode(code),
          mouseout: () => setHoveredCode(current => current === code ? undefined : current),
        })
        layers.set(code, { region: feature.properties, polygon, anchor })
      },
    }).addTo(leafletMap)

    // Keep an explicitly opened tooltip on the map until the displayed region changes.
    const info = tooltip({ className: 'atlas-tooltip', permanent: true })
    leafletMap.on('dragstart', () => setHoveredCode(undefined))
    mapRef.current = { map: leafletMap, bounds: group.getBounds(), layers, info }
    const observer = new ResizeObserver(() => leafletMap.invalidateSize({ pan: false }))
    observer.observe(container)

    return () => {
      observer.disconnect()
      leafletMap.remove()
      mapRef.current = null
    }
  }, [regions])

  useEffect(() => {
    const current = mapRef.current
    if (!current) return
    const { map: leafletMap, bounds, layers } = current
    const pairBounds = latLngBounds([])
    for (const code of [firstCode, secondCode]) {
      const region = code ? layers.get(code) : undefined
      if (region) pairBounds.extend(region.polygon.getBounds())
    }
    leafletMap.invalidateSize({ pan: false })
    leafletMap.fitBounds(pairBounds.isValid() ? pairBounds : bounds, {
      padding: [20, 20],
      maxZoom: pairBounds.isValid() ? 6.5 : 4,
      animate: false,
    })
  }, [regions, firstCode, secondCode])

  useEffect(() => {
    const leafletMap = mapRef.current?.map
    if (!leafletMap) return

    function handleMapClick(event: LeafletMouseEvent) {
      const code = regionCodeFromTarget(event.originalEvent.target)
      setHoveredCode(code)
      setFocusedCode(undefined)
      if (mode === 'overview') setSelectedCode(current => current === code ? undefined : code)
    }

    leafletMap.on('click', handleMapClick)
    return () => { leafletMap.off('click', handleMapClick) }
  }, [regions, mode, setSelectedCode])

  useEffect(() => {
    const container = containerRef.current
    const current = mapRef.current
    if (!container || !current) return

    const palette = getComputedStyle(container)
    const color = (token: string) => palette.getPropertyValue(token).trim()
    const outline = color('--color-map-outline')

    for (const { region, polygon } of current.layers.values()) {
      const value = values?.get(region.region_code)
      const selectedColor = region.region_code === firstCode ? '--color-region-a'
        : region.region_code === secondCode ? '--color-region-b' : undefined
      const style: PathOptions = mode === 'overview'
        ? { color: outline, weight: 1, fillColor: fillColor(value, min, max), fillOpacity: 0.8 }
        : {
          color: selectedColor ? color(`${selectedColor}-stroke`) : outline,
          weight: selectedColor ? 2 : 1,
          fillColor: color(selectedColor ?? '--color-map-muted'),
          fillOpacity: selectedColor ? 0.76 : 0.35,
        }
      polygon.setStyle(style)
      if (selectedColor) polygon.bringToFront()
      const path = polygon.getElement()
      if (path) {
        const reading = tooltipReading(indicator, year, value)
        path.setAttribute('data-region-code', region.region_code)
        path.setAttribute('aria-label', reading ? `${region.region_name}, ${reading}` : region.region_name)
        if (mode === 'overview') {
          path.setAttribute('role', 'button')
          path.setAttribute('aria-pressed', String(region.region_code === overviewCode))
        } else {
          path.removeAttribute('role')
          path.removeAttribute('aria-pressed')
        }
        if (mode === 'overview' || selectedColor) path.setAttribute('tabindex', '0')
        else path.removeAttribute('tabindex')
      }
    }
  }, [regions, mode, year, indicator, values, min, max, firstCode, secondCode, overviewCode])

  useEffect(() => {
    const current = mapRef.current
    if (!current) return
    const { info, layers, map: leafletMap } = current
    const layer = infoCode ? layers.get(infoCode) : undefined
    if (layer) {
      const value = values?.get(layer.region.region_code)
      info.setContent(tooltipContent(layer.region, tooltipReading(indicator, year, value)))
        .setLatLng(layer.anchor ?? layer.polygon.getCenter())
        .openOn(leafletMap)
    } else {
      info.close()
    }
  }, [regions, infoCode, indicator, year, values])

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (mode !== 'overview') return
    if (event.key === 'Escape') {
      setSelectedCode(undefined)
      setFocusedCode(undefined)
      setHoveredCode(undefined)
      return
    }

    const code = regionCodeFromTarget(event.target)
    if (code && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault()
      if (!event.repeat) setSelectedCode(current => current === code ? undefined : code)
    }
  }

  return (
    <div
      ref={containerRef}
      className="map-viewport"
      role="region"
      aria-label="Интерактивная карта регионов"
      onFocus={event => {
        if (event.target.matches(':focus-visible')) setFocusedCode(regionCodeFromTarget(event.target))
      }}
      onBlur={() => setFocusedCode(undefined)}
      onKeyDown={handleKeyDown}
    />
  )
}

export function AtlasMap({ mode, data, indicator, pair, year, statusMessage, selectedCode, setSelectedCode }: MapProps) {
  const values = indicator && year !== undefined ? data?.values.get(indicator.id)?.get(year) : undefined
  const domain = mode === 'overview' ? valueRange(values) : undefined

  return (
    <section className="atlas-map" aria-labelledby="map-heading">
      <div className="atlas-map-header">
        <h2 id="map-heading">Карта регионов</h2>
        {mode === 'overview' && indicator && <MapLegend domain={domain} unit={indicator.unit} />}
        {mode === 'comparison' && pair && (
          <div className="map-legend-pair">
            {pair.map((region, index) => (
              <span key={region.region_code}><i className="region-dot" data-region={index} aria-hidden="true" />{region.region_name}</span>
            ))}
          </div>
        )}
      </div>
      {data && year !== undefined ? (
        <MapViewport regions={data.regions} mode={mode} year={year} indicator={indicator} values={values} domain={domain} pair={pair}
          selectedCode={selectedCode} setSelectedCode={setSelectedCode} />
      ) : <div className="map-placeholder"><p className="map-message" role="status">{statusMessage ?? 'Данные готовятся'}</p></div>}
    </section>
  )
}
