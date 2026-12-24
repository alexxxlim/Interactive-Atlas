import type { ReactNode } from 'react'

export type AtlasMode = 'overview' | 'comparison'

const modes: readonly [AtlasMode, string][] = [
  ['overview', 'Карта показателя'],
  ['comparison', 'Сравнение двух регионов'],
]

export function ModeSelector({ mode, onChange }: { mode: AtlasMode; onChange: (mode: AtlasMode) => void }) {
  return (
    <fieldset className="mode-selector">
      <legend className="visually-hidden">Режим атласа</legend>
      {modes.map(([value, name]) => (
        <label key={value}>
          <input
            className="visually-hidden"
            type="radio"
            name="atlas-mode"
            checked={mode === value}
            onChange={() => onChange(value)}
          />
          <span>{name}</span>
        </label>
      ))}
    </fieldset>
  )
}

function PendingField({ label, option = '—' }: { label: ReactNode; option?: string }) {
  return (
    <label className="control-field">
      <span className="field-name">{label}</span>
      <select disabled><option>{option}</option></select>
    </label>
  )
}

export function AtlasControls({ mode }: { mode: AtlasMode }) {
  return (
    <aside className="control-panel" aria-labelledby="atlas-controls-heading">
      <h2 className="visually-hidden" id="atlas-controls-heading">Параметры</h2>
      {mode === 'comparison' && (
        <>
          <PendingField label={<><span className="region-dot" aria-hidden="true" />Регион 1</>} />
          <PendingField label={<><span className="region-dot" data-region="1" aria-hidden="true" />Регион 2</>} />
        </>
      )}
      <PendingField label="Показатель" option={mode === 'comparison' ? 'Все показатели' : undefined} />
      <PendingField label="Год" />
    </aside>
  )
}
