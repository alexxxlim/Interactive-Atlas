import { useEffect, useRef } from 'react'
import { geoJSON, latLng, latLngBounds, map, tileLayer } from 'leaflet'
import type { LatLngBounds, Map as LeafletMap, PathOptions, Polygon as LeafletPolygon } from 'leaflet'
import type { AtlasMode } from '../controls/AtlasControls'
import type { AtlasData, Indicator, Region, RegionGeometry, RegionPair, Regions, RegionValues } from '../data/atlasFiles'
import { formatValue } from '../data/formatValue'
import 'leaflet/dist/leaflet.css'
import './atlas-map.css'

const scaleColors = ['--color-map-1', '--color-map-2', '--color-map-3', '--color-map-4', '--color-map-5']

type Domain = { min: number; max: number }
type MapProps = {
  mode: AtlasMode
  data?: AtlasData
  indicator?: Indicator
  pair?: RegionPair
  year?: number
  statusMessage?: string
}

type RegionLayer = { region: Region; polygon: LeafletPolygon }
type RegionMap = { map: LeafletMap; bounds: LatLngBounds; layers: Map<string, RegionLayer> }

function valueRange(values?: RegionValues): Domain | undefined {
  const reported = [...(values?.values() ?? [])].filter(value => value !== null)
  if (reported.length) return { min: Math.min(...reported), max: Math.max(...reported) }
}

function fillColor(value: number | null | undefined, min?: number, max?: number) {
  if (value == null || min === undefined || max === undefined) return '--color-map-missing'
  if (min === max) return scaleColors[2]
  const fraction = Math.max(0, Math.min(1, (value - min) / (max - min)))
  return scaleColors[Math.min(scaleColors.length - 1, Math.floor(fraction * scaleColors.length))]
}

function tooltipContent(region: Region, indicator: Indicator | undefined, year: number, value: number | null | undefined) {
  const content = document.createElement('div')
  const name = document.createElement('strong')
  name.textContent = region.region_name
  content.append(name)
  if (indicator) {
    const reading = document.createElement('span')
    const units = value == null ? '' : ` ${indicator.unit}`
    reading.textContent = `${formatValue(value)}${units} · ${year}`
    content.append(reading)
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
          <div className="map-legend-swatches" aria-hidden="true">
            {(domain.min === domain.max ? [scaleColors[2]] : scaleColors).map(color => (
              <span key={color} style={{ backgroundColor: `var(${color})` }} />
            ))}
          </div>
        </div>
      )}
      <span className="map-legend-missing"><i aria-hidden="true" />Нет данных</span>
    </div>
  )
}

function MapViewport({ regions, mode, year, indicator, values, domain, pair }: {
  regions: Regions
  mode: AtlasMode
  year: number
  indicator?: Indicator
  values?: RegionValues
  domain?: Domain
  pair?: RegionPair
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<RegionMap>(null)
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
    const group = geoJSON<Region, RegionGeometry>(regions, {
      // Rejoin the parts of Chukotka on the display side of the antimeridian.
      coordsToLatLng: ([lng, lat]) => latLng(lat, lng < 0 ? lng + 360 : lng),
      onEachFeature: (feature, layer) => {
        const polygon = layer as LeafletPolygon
        polygon.bindTooltip(tooltipContent(feature.properties, undefined, 0, undefined), { className: 'atlas-tooltip' })
        layers.set(feature.properties.region_code, { region: feature.properties, polygon })
      },
    }).addTo(leafletMap)

    mapRef.current = { map: leafletMap, bounds: group.getBounds(), layers }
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
        ? { color: outline, weight: 1, fillColor: color(fillColor(value, min, max)), fillOpacity: 0.8 }
        : {
          color: selectedColor ? color(selectedColor) : outline,
          weight: selectedColor ? 2 : 1,
          fillColor: color(selectedColor ?? '--color-map-muted'),
          fillOpacity: selectedColor ? 0.76 : 0.35,
        }
      polygon.setStyle(style)
      const tooltip = tooltipContent(region, indicator, year, value)
      polygon.setTooltipContent(tooltip)
      if (selectedColor) polygon.bringToFront()
      const path = polygon.getElement()
      if (path) {
        path.setAttribute('data-region-code', region.region_code)
        path.setAttribute('aria-label', [...tooltip.children].map(item => item.textContent).join(', '))
        if (selectedColor) path.setAttribute('tabindex', '0')
        else path.removeAttribute('tabindex')
      }
    }
  }, [regions, mode, year, indicator, values, min, max, firstCode, secondCode])

  return <div ref={containerRef} className="map-viewport" role="region" aria-label="Интерактивная карта регионов" />
}

export function AtlasMap({ mode, data, indicator, pair, year, statusMessage }: MapProps) {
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
        <MapViewport regions={data.regions} mode={mode} year={year} indicator={indicator} values={values} domain={domain} pair={pair} />
      ) : <div className="map-placeholder"><p className="map-message" role="status">{statusMessage ?? 'Данные готовятся'}</p></div>}
    </section>
  )
}
