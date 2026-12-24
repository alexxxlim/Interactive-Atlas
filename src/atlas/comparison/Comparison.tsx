import { statusLabels, type AtlasStatus } from '../data/useAtlasStatus'

export function Comparison({ status }: { status: AtlasStatus }) {
  return (
    <section className="comparison" aria-labelledby="comparison-heading">
      <div className="comparison-header">
        <h2 id="comparison-heading">Сравнение показателей</h2>
      </div>
      <div className="comparison-message" role="status">{statusLabels[status]}</div>
    </section>
  )
}
