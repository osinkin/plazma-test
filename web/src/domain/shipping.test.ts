import { describe, expect, it } from 'vitest'
import { getFixtureModel } from './states'
import {
  formatShippingEta,
  formatWorkingDays,
  groupItemsByShippingEta,
  parseShippingEta,
} from './shipping'
import { addWorkingDays, formatDayMonthRange } from './time'

// Локальное время: форматирование зависит от локального часового пояса.
const FRI = new Date(2026, 2, 20, 18, 45) // пятница, 20 марта 2026

describe('сроки отгрузки из shippingEta', () => {
  it('parseShippingEta понимает диапазон и одиночное число дней', () => {
    expect(parseShippingEta('2-3 рабочих дня после оплаты')).toEqual({ minDays: 2, maxDays: 3 })
    expect(parseShippingEta('5-7 рабочих дней после оплаты')).toEqual({ minDays: 5, maxDays: 7 })
    expect(parseShippingEta('3 рабочих дня')).toEqual({ minDays: 3, maxDays: 3 })
    expect(parseShippingEta(null)).toBeNull()
    expect(parseShippingEta('уточним после оплаты')).toBeNull()
  })

  it('formatWorkingDays склоняет «рабочий день / дня / дней»', () => {
    expect(formatWorkingDays(1, 1)).toBe('1 рабочий день')
    expect(formatWorkingDays(2, 3)).toBe('2–3 рабочих дня')
    expect(formatWorkingDays(5, 7)).toBe('5–7 рабочих дней')
    expect(formatWorkingDays(11, 14)).toBe('11–14 рабочих дней')
    expect(formatWorkingDays(21, 22)).toBe('21–22 рабочих дня')
  })

  it('сокращает срок отгрузки для колонки таблицы', () => {
    expect(formatShippingEta('2-3 рабочих дня после оплаты')).toBe('2–3 р. дня')
    expect(formatShippingEta('2–3 рабочих дня после оплаты')).toBe('2–3 р. дня')
    expect(formatShippingEta('5-7 рабочих дней после оплаты')).toBe('5–7 р. дней')
    expect(formatShippingEta(null)).toBeNull()
    expect(formatShippingEta('уточняется')).toBe('уточняется')
  })

  it('группирует позиции по сроку отгрузки и сохраняет порядок', () => {
    const items = getFixtureModel('invoice_forming').items
    expect(groupItemsByShippingEta(items)).toEqual([
      { minDays: 2, maxDays: 3, count: 7 },
      { minDays: 5, maxDays: 7, count: 2 },
    ])
  })
})

describe('даты отгрузки от момента оплаты', () => {
  it('прибавляют рабочие дни к моменту оплаты', () => {
    // Пятница 20 марта: понедельник 23 — 1-й рабочий день, вторник 24 — 2-й.
    // + 2–3 рабочих дня = вторник 24 — среда 25 марта.
    const items = getFixtureModel('invoice_forming').items
    const groups = groupItemsByShippingEta(items)
    const ranges = groups.map((group) =>
      formatDayMonthRange(
        addWorkingDays(FRI, group.minDays),
        addWorkingDays(FRI, group.maxDays),
      ),
    )

    expect(ranges).toEqual(['24–25 марта', '27–31 марта'])
  })
})
