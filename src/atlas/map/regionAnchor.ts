import type { Position } from 'geojson'
import type { PointTuple } from 'leaflet'
import type { RegionGeometry } from '../data/atlasFiles'

type MapPoint = { x: number; y: number }

function measurePolygon(rings: MapPoint[][]) {
  const origin = rings[0][0]
  let doubleArea = 0
  let weightedX = 0
  let weightedY = 0

  for (const [ringIndex, ring] of rings.entries()) {
    let ringArea = 0
    let ringX = 0
    let ringY = 0
    for (let index = 1; index < ring.length; index++) {
      const previous = ring[index - 1]
      const current = ring[index]
      const previousX = previous.x - origin.x
      const previousY = previous.y - origin.y
      const currentX = current.x - origin.x
      const currentY = current.y - origin.y
      const cross = previousX * currentY - currentX * previousY
      ringArea += cross
      ringX += (previousX + currentX) * cross
      ringY += (previousY + currentY) * cross
    }

    // Subtract holes regardless of their winding order.
    const sign = Math.sign(ringArea) * (ringIndex === 0 ? 1 : -1)
    doubleArea += ringArea * sign
    weightedX += ringX * sign
    weightedY += ringY * sign
  }

  if (doubleArea > 0) {
    return {
      doubleArea,
      center: {
        x: origin.x + weightedX / (3 * doubleArea),
        y: origin.y + weightedY / (3 * doubleArea),
      },
    }
  }
}

function edgeClearanceSquared(rings: MapPoint[][], [x, y]: PointTuple) {
  let clearance = Infinity
  for (const ring of rings) {
    for (let index = 1; index < ring.length; index++) {
      const start = ring[index - 1]
      const end = ring[index]
      const dx = end.x - start.x
      const dy = end.y - start.y
      const lengthSquared = dx * dx + dy * dy
      if (lengthSquared === 0) continue

      const fraction = ((x - start.x) * dx + (y - start.y) * dy) / lengthSquared
      const nearest = Math.min(1, Math.max(0, fraction))
      const offsetX = x - start.x - nearest * dx
      const offsetY = y - start.y - nearest * dy
      clearance = Math.min(clearance, offsetX * offsetX + offsetY * offsetY)
    }
  }
  return clearance
}

function interiorPoint(rings: MapPoint[][], center: MapPoint): PointTuple | undefined {
  const levels = [...new Set(rings.flatMap(ring => ring.map(point => point.y)))].sort((a, b) => a - b)
  const minY = levels[0]
  const maxY = levels[levels.length - 1]
  const centerY = center.y > minY && center.y < maxY ? center.y : (minY + maxY) / 2
  const levelIndex = levels.indexOf(centerY)
  // Use a nearby scanline if the centroid lies level with a vertex.
  const y = levelIndex === -1 ? centerY : (centerY + levels[levelIndex + 1]) / 2
  const crossings: number[] = []
  for (const ring of rings) {
    for (let index = 1; index < ring.length; index++) {
      const previous = ring[index - 1]
      const current = ring[index]
      if ((previous.y > y) !== (current.y > y)) {
        crossings.push(previous.x + (current.x - previous.x) * (y - previous.y) / (current.y - previous.y))
      }
    }
  }
  crossings.sort((a, b) => a - b)

  // Even-odd fill pairs intersections into interior spans, including around holes.
  let widest = 0
  let fallback: PointTuple | undefined
  for (let index = 1; index < crossings.length; index += 2) {
    const left = crossings[index - 1]
    const right = crossings[index]
    const midpoint: PointTuple = [(left + right) / 2, y]
    if (left < center.x && center.x < right) {
      const centroid: PointTuple = [center.x, y]
      // Move inward when the middle of this span gives twice the clearance.
      return edgeClearanceSquared(rings, centroid) >= edgeClearanceSquared(rings, midpoint) / 4
        ? centroid
        : midpoint
    }
    if (right - left > widest) {
      widest = right - left
      fallback = midpoint
    }
  }
  return fallback
}

export function getRegionAnchor(
  geometry: RegionGeometry,
  project: (position: Position) => MapPoint,
): PointTuple | undefined {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  let largest: { rings: MapPoint[][]; center: MapPoint; doubleArea: number } | undefined
  for (const polygon of polygons) {
    const rings = polygon.map(ring => ring.map(project))
    const measure = measurePolygon(rings)
    if (measure && (!largest || measure.doubleArea > largest.doubleArea)) largest = { rings, ...measure }
  }

  if (largest) return interiorPoint(largest.rings, largest.center)
}
