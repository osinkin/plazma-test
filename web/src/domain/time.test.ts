import { describe, expect, it } from 'vitest'
import {
  addHours,
  addWorkingDays,
  formatDateLong,
  formatDayMonth,
  formatDayMonthRange,
  formatDayMonthTime,
  formatShortDate,
  formatShortDateTime,
  formatTime,
  INVOICE_PAY_HOURS,
  PRICE_VALID_HOURS,
} from './time'

// Локальное время: форматирование зависит от локального часового пояса.
const WED = new Date(2026, 2, 18, 9, 15) // среда, 18 марта 2026
const FRI = new Date(2026, 2, 20, 18, 45) // пятница, 20 марта 2026

describe('арифметика времени', () => {
  it('addHours прибавляет часы и не мутирует исходную дату', () => {
    const original = WED.getTime()
    expect(addHours(WED, PRICE_VALID_HOURS).getTime() - WED.getTime()).toBe(24 * 60 * 60 * 1000)
    expect(addHours(WED, INVOICE_PAY_HOURS).getTime() - WED.getTime()).toBe(48 * 60 * 60 * 1000)
    expect(WED.getTime()).toBe(original)
  })

  it('addWorkingDays пропускает выходные и переходит через месяц и год', () => {
    // Пятница + 1 рабочий день = понедельник.
    expect(addWorkingDays(FRI, 1).getDay()).toBe(1)
    expect(addWorkingDays(FRI, 1).getDate()).toBe(23)
    expect(addWorkingDays(FRI, 2).getDate()).toBe(24)

    // 0 рабочих дней — та же дата.
    expect(addWorkingDays(WED, 0).getTime()).toBe(WED.getTime())

    // Переход через месяц: 30 марта (пн) + 3 рабочих дня = 2 апреля (чт).
    const endOfMarch = new Date(2026, 2, 30, 12, 0)
    expect(addWorkingDays(endOfMarch, 3).getMonth()).toBe(3)
    expect(addWorkingDays(endOfMarch, 3).getDate()).toBe(2)

    // Переход через год: 31 декабря 2026 (чт) + 1 рабочий день = 1 января 2027 (пт).
    const newYear = new Date(2026, 11, 31, 12, 0)
    expect(addWorkingDays(newYear, 1).getFullYear()).toBe(2027)
    expect(addWorkingDays(newYear, 1).getMonth()).toBe(0)
    expect(addWorkingDays(newYear, 1).getDate()).toBe(1)
  })
})

describe('форматирование дат', () => {
  it('выводит время, короткую и длинную дату по-русски', () => {
    expect(formatTime(WED)).toBe('09:15')
    expect(formatShortDate(WED)).toBe('18.03')
    expect(formatShortDateTime(WED)).toBe('18.03, 09:15')
    expect(formatDayMonth(WED)).toBe('18 марта')
    expect(formatDayMonthTime(WED)).toBe('18 марта, 09:15')
    expect(formatDateLong(WED)).toBe('18 марта 2026')
  })

  it('formatDayMonthRange схлопывает один месяц и сохраняет разные', () => {
    expect(formatDayMonthRange(new Date(2026, 2, 23), new Date(2026, 2, 24))).toBe('23–24 марта')
    expect(formatDayMonthRange(new Date(2026, 2, 30), new Date(2026, 3, 2))).toBe(
      '30 марта – 2 апреля',
    )
    expect(formatDayMonthRange(new Date(2026, 11, 31), new Date(2027, 0, 2))).toBe(
      '31 декабря 2026 – 2 января 2027',
    )
  })
})
