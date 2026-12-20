import { describe, expect, it } from 'vitest'
import { formatQuantity, formatRub } from './money'

describe('formatRub', () => {
  it('форматирует копейки в рубли с копейками и знаком валюты', () => {
    expect(formatRub(13178600)).toBe('131\u00A0786,00\u00A0₽')
  })

  it('не теряет копейки', () => {
    expect(formatRub(203800)).toBe('2\u00A0038,00\u00A0₽')
    expect(formatRub(90500)).toBe('905,00\u00A0₽')
  })

  it('показывает ноль как 0,00 ₽, а не пустую строку', () => {
    expect(formatRub(0)).toBe('0,00\u00A0₽')
  })
})

describe('formatQuantity', () => {
  it('склеивает количество и единицу измерения', () => {
    expect(formatQuantity(8, 'шт.')).toBe('8\u00A0шт.')
  })
})
