/**
 * Время в прототипе: единственный источник «сейчас» — момент открытия страницы.
 * Модуль не создаёт даты сам и не содержит календарных констант: все сроки
 * вычисляются из переданного момента по правилам ниже.
 */

export const HOUR_MS = 60 * 60 * 1000
/** Цена подобранной позиции фиксируется на 24 часа. */
export const PRICE_VALID_HOURS = 24
/** После выставления счёта цены зафиксированы, оплатить счёт нужно в течение 48 часов. */
export const INVOICE_PAY_HOURS = 48

export function addHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * HOUR_MS)
}

/** Прибавляет рабочие дни (пн–пт). Праздники не учитываются. */
export function addWorkingDays(date: Date, days: number): Date {
  const result = new Date(date.getTime())
  let left = Math.max(0, Math.floor(days))

  while (left > 0) {
    result.setDate(result.getDate() + 1)
    const weekday = result.getDay()
    if (weekday !== 0 && weekday !== 6) left -= 1
  }

  return result
}

type DateTimePart = 'day' | 'month' | 'year' | 'hour' | 'minute'

function parts(date: Date, options: Intl.DateTimeFormatOptions): Record<DateTimePart, string> {
  const formatter = new Intl.DateTimeFormat('ru-RU', options)
  const result = { day: '', month: '', year: '', hour: '', minute: '' }

  for (const part of formatter.formatToParts(date)) {
    if (part.type === 'day' || part.type === 'month' || part.type === 'year' || part.type === 'hour' || part.type === 'minute') {
      result[part.type] = part.value
    }
  }

  return result
}

/** Время в формате ЧЧ:ММ. */
export function formatTime(date: Date): string {
  const p = parts(date, { hour: '2-digit', minute: '2-digit' })
  return `${p.hour}:${p.minute}`
}

/** Короткая дата ДД.ММ. */
export function formatShortDate(date: Date): string {
  const p = parts(date, { day: '2-digit', month: '2-digit' })
  return `${p.day}.${p.month}`
}

/** Короткие дата и время: ДД.ММ, ЧЧ:ММ. */
export function formatShortDateTime(date: Date): string {
  return `${formatShortDate(date)}, ${formatTime(date)}`
}

/** День и месяц прописью. */
export function formatDayMonth(date: Date): string {
  const p = parts(date, { day: 'numeric', month: 'long' })
  return `${p.day} ${p.month}`
}

/** День, месяц прописью и время. */
export function formatDayMonthTime(date: Date): string {
  return `${formatDayMonth(date)}, ${formatTime(date)}`
}

/** Дата с месяцем прописью и годом. */
export function formatDateLong(date: Date): string {
  const p = parts(date, { day: 'numeric', month: 'long', year: 'numeric' })
  return `${p.day} ${p.month} ${p.year}`
}

/** Диапазон дат с месяцем прописью; год добавляется только на границе лет. */
export function formatDayMonthRange(from: Date, to: Date): string {
  const a = parts(from, { day: 'numeric', month: 'long', year: 'numeric' })
  const b = parts(to, { day: 'numeric', month: 'long', year: 'numeric' })

  if (a.year === b.year && a.month === b.month) {
    return `${a.day}–${b.day} ${a.month}`
  }
  if (a.year === b.year) {
    return `${a.day} ${a.month} – ${b.day} ${b.month}`
  }
  return `${a.day} ${a.month} ${a.year} – ${b.day} ${b.month} ${b.year}`
}


