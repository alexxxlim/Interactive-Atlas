const numberFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })

export function formatValue(value: number | null | undefined) {
  return value == null ? 'Нет данных' : numberFormat.format(value)
}
