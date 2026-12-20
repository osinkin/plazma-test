/**
 * Срок отгрузки: правила и форматирование.
 *
 * Модуль не создаёт даты сам и не содержит календарных констант: все сроки
 * вычисляются из момента оплаты, переданного параметром.
 * Праздники не учитываются: производственный календарь — это снова список дат.
 */

export interface ShippingEtaRange {
  minDays: number
  maxDays: number
}

/**
 * Разбирает срок отгрузки из order.json: «2-3 рабочих дня после оплаты» → {2, 3}.
 * Понимает диапазон и одиночное число дней.
 */
export function parseShippingEta(eta: string | null): ShippingEtaRange | null {
  if (!eta) return null

  const range = eta.match(/(\d+)\s*[-–—]\s*(\d+)/u)
  if (range) {
    const minDays = Number(range[1])
    const maxDays = Number(range[2])
    return minDays > 0 && maxDays >= minDays ? { minDays, maxDays } : null
  }

  const single = eta.match(/(\d+)/u)
  if (!single) return null

  const days = Number(single[1])
  return days > 0 ? { minDays: days, maxDays: days } : null
}

/** «2–3 рабочих дня», «5–7 рабочих дней», «1 рабочий день». */
export function formatWorkingDays(minDays: number, maxDays: number): string {
  const range = minDays === maxDays ? `${minDays}` : `${minDays}–${maxDays}`
  const last = maxDays % 10
  const lastTwo = maxDays % 100

  if (minDays === maxDays && last === 1 && lastTwo !== 11) return `${range} рабочий день`
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${range} рабочих дня`
  return `${range} рабочих дней`
}

export interface ShippingEtaGroup extends ShippingEtaRange {
  count: number
}

/** Группирует позиции по сроку отгрузки, сохраняя порядок появления. */
export function groupItemsByShippingEta<T extends { shippingEta: string | null }>(
  items: T[],
): ShippingEtaGroup[] {
  const groups = new Map<string, ShippingEtaGroup>()

  for (const item of items) {
    const parsed = parseShippingEta(item.shippingEta)
    if (!parsed) continue

    const key = `${parsed.minDays}-${parsed.maxDays}`
    const existing = groups.get(key)
    if (existing) existing.count += 1
    else groups.set(key, { ...parsed, count: 1 })
  }

  return [...groups.values()]
}

/** Короткая запись срока для колонки таблицы: «2-3 рабочих дня после оплаты» → «2–3 р. дня». */
export function formatShippingEta(eta: string | null): string | null {
  if (!eta) return null

  return eta
    .replace(/\s+после оплаты/giu, '')
    .replace(/рабочих дня/giu, 'р. дня')
    .replace(/рабочих дней/giu, 'р. дней')
    .replace(/рабочий день/giu, 'р. день')
    .replace(/(\d)-(\d)/gu, '$1–$2')
    .trim()
}
