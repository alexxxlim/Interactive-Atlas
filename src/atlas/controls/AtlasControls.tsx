import { useId, type ReactNode } from 'react'
import type { Indicator, Region, RegionPair } from '../data/atlasFiles'

export type MapMode = 'overview' | 'comparison'
export type AtlasMode = MapMode | 'age-sex'

const modes: readonly [AtlasMode, string][] = [
  ['overview', 'Карта показателя'],
  ['comparison', 'Сравнение двух регионов'],
  ['age-sex', 'Половозрастная структура'],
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

type SelectFieldProps = {
  label: ReactNode
  value: string
  disabled?: boolean
  onChange: (value: string) => void
  children: ReactNode
}

function SelectField({ label, value, disabled, onChange, children }: SelectFieldProps) {
  const labelId = useId()
  return (
    <label className="control-field">
      <span className="field-name" id={labelId}>{label}</span>
      <select aria-labelledby={labelId} value={value} disabled={disabled} onChange={event => onChange(event.target.value)}>
        {children}
      </select>
    </label>
  )
}

type YearFieldProps = {
  years: number[]
  year?: number
  onYearChange: (year: number) => void
}

function YearField({ years, year, onYearChange }: YearFieldProps) {
  return (
    <SelectField label="Год" value={year?.toString() ?? ''} disabled={!years.length} onChange={value => onYearChange(Number(value))}>
      {!years.length && <option value="">—</option>}
      {years.map(option => <option key={option} value={option}>{option}</option>)}
    </SelectField>
  )
}

type AtlasControlsProps = YearFieldProps & {
  mode: MapMode
  indicators: Indicator[]
  indicatorId: string
  regions: Region[]
  pair?: RegionPair
  onIndicatorChange: (id: string) => void
  onRegionChange: (index: 0 | 1, code: string) => void
}

export function AtlasControls({
  mode, indicators, indicatorId, years, year, regions, pair,
  onIndicatorChange, onYearChange, onRegionChange,
}: AtlasControlsProps) {
  return (
    <aside className="control-panel" aria-labelledby="atlas-controls-heading">
      <h2 className="visually-hidden" id="atlas-controls-heading">Параметры</h2>
      {mode === 'comparison' && ([0, 1] as const).map(index => (
        <SelectField
          key={index}
          label={<><span className="region-dot" data-region={index} aria-hidden="true" />Регион {index + 1}</>}
          value={pair?.[index].region_code ?? ''}
          disabled={!pair}
          onChange={code => onRegionChange(index, code)}
        >
          {!pair && <option value="">—</option>}
          {regions.map(region => (
            <option key={region.region_code} value={region.region_code} disabled={region.region_code === pair?.[1 - index].region_code}>
              {region.region_name}
            </option>
          ))}
        </SelectField>
      ))}
      <SelectField label="Показатель" value={indicatorId} disabled={!indicators.length} onChange={onIndicatorChange}>
        {mode === 'comparison' ? <option value="">Все показатели</option> : !indicators.length && <option value="">—</option>}
        {indicators.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </SelectField>
      <YearField years={years} year={year} onYearChange={onYearChange} />
    </aside>
  )
}

type AgeSexControlsProps = YearFieldProps & {
  regions: Region[]
  region?: Region
  onRegionChange: (code: string) => void
}

export function AgeSexControls({ regions, region, years, year, onRegionChange, onYearChange }: AgeSexControlsProps) {
  return (
    <aside className="control-panel" aria-labelledby="atlas-controls-heading">
      <h2 className="visually-hidden" id="atlas-controls-heading">Параметры</h2>
      <SelectField label="Регион" value={region?.region_code ?? ''} disabled={!region} onChange={onRegionChange}>
        {!region && <option value="">—</option>}
        {regions.map(option => <option key={option.region_code} value={option.region_code}>{option.region_name}</option>)}
      </SelectField>
      <YearField years={years} year={year} onYearChange={onYearChange} />
    </aside>
  )
}
