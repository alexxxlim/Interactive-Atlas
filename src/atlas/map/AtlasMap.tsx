import { statusLabels, type AtlasStatus } from '../data/useAtlasStatus'
import './atlas-map.css'

export function AtlasMap({ status }: { status: AtlasStatus }) {
  return (
    <section className="atlas-map" aria-labelledby="map-heading">
      <div className="atlas-map-header">
        <h2 id="map-heading">Карта регионов</h2>
      </div>
      <div className="map-placeholder">
        <div className="map-message" role="status">
          <p>{statusLabels[status]}</p>
        </div>
      </div>
    </section>
  )
}
