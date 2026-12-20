import { describe, expect, it } from 'vitest'
import { asRequestedOnly, baseItems, order, replacementOffer, requestedOnlyItems } from './order'
import { countMatched, sumMatchedTotals } from './workflow'

describe('данные заявки', () => {
  it('в order.json 10 позиций: 9 matched и 1 pending', () => {
    expect(order.items).toHaveLength(10)
    expect(order.items.filter((item) => item.status === 'matched')).toHaveLength(9)
    expect(order.items.filter((item) => item.status === 'pending')).toHaveLength(1)
    expect(order.totalKopecks).toBe(13178600)
  })

  it('модель сохраняет запрошенное количество и переводит pending в «Подбирается»', () => {
    expect(baseItems).toHaveLength(10)

    for (const item of baseItems) {
      expect(item.requestedQuantity).toBe(item.quantity)
    }

    expect(countMatched(baseItems)).toBe(9)
    expect(baseItems.filter((item) => item.status === 'sourcing')).toHaveLength(1)
  })

  it('сумма подобранных позиций совпадает с итогом в данных — 131 786,00 ₽', () => {
    expect(sumMatchedTotals(baseItems)).toBe(13178600)
    expect(sumMatchedTotals(baseItems)).toBe(order.totalKopecks)
  })

  it('каждая подобранная позиция считается как количество × цена', () => {
    for (const item of baseItems.filter((entry) => entry.status === 'matched')) {
      expect(item.unitPriceKopecks).not.toBeNull()
      expect(item.lineTotalKopecks).toBe((item.unitPriceKopecks ?? 0) * item.quantity)
    }
  })

  it('позиция 10 не имеет цены, срока и товара поставщика', () => {
    const pending = baseItems.find((item) => item.id === 10)

    expect(pending).toBeDefined()
    expect(pending?.clientName).toBe('Тройник DN160/110 45°')
    expect(pending?.requestedQuantity).toBe(4)
    expect(pending?.quantity).toBe(4)
    expect(pending?.supplierName).toBeNull()
    expect(pending?.supplierSku).toBeNull()
    expect(pending?.unitPriceKopecks).toBeNull()
    expect(pending?.lineTotalKopecks).toBeNull()
    expect(pending?.shippingEta).toBeNull()
  })
})

describe('запрос покупателя без данных подбора', () => {
  it('asRequestedOnly оставляет запрос и убирает предложение поставщика', () => {
    const requested = asRequestedOnly(baseItems[0], 'sourcing')

    expect(requested.clientName).toBe('Труба НПВХ для наружной канализации SN4 Ду110, 3 м')
    expect(requested.requestedQuantity).toBe(8)
    expect(requested.quantity).toBe(8)
    expect(requested.supplierName).toBeNull()
    expect(requested.supplierSku).toBeNull()
    expect(requested.unitPriceKopecks).toBeNull()
    expect(requested.lineTotalKopecks).toBeNull()
    expect(requested.shippingEta).toBeNull()
    expect(requested.status).toBe('sourcing')
    expect(sumMatchedTotals([requested])).toBe(0)
  })

  it('requestedOnlyItems скрывает подбор во всех 10 позициях', () => {
    const requested = requestedOnlyItems('sourcing')

    expect(requested).toHaveLength(10)
    expect(countMatched(requested)).toBe(0)
    expect(sumMatchedTotals(requested)).toBe(0)
    expect(requested.every((item) => item.status === 'sourcing')).toBe(true)
    expect(requested.every((item) => item.supplierName === null)).toBe(true)
    expect(requested.every((item) => item.unitPriceKopecks === null)).toBe(true)
  })
})

describe('учебная замена для позиции 10', () => {
  it('предлагает аналог 2 шт. по 1 245,00 ₽ и не меняет исходные данные', () => {
    const item10 = baseItems.find((item) => item.id === 10)
    const baseTotal = sumMatchedTotals(baseItems)

    expect(replacementOffer.supplierSku).toBe('DEMO-010')
    expect(replacementOffer.supplierName).toContain('DN160/110')
    expect(replacementOffer.quantity).toBe(2)
    expect(replacementOffer.unitPriceKopecks).toBe(124500)
    expect(replacementOffer.lineTotalKopecks).toBe(249000)
    expect(replacementOffer.lineTotalKopecks).toBe(
      replacementOffer.unitPriceKopecks * replacementOffer.quantity,
    )

    // После принятия замены к итогу прибавится 2 × 1 245,00 ₽ = 2 490,00 ₽.
    expect(baseTotal + replacementOffer.lineTotalKopecks).toBe(13427600)
    expect(sumMatchedTotals(baseItems)).toBe(13178600)
    expect(item10?.status).toBe('sourcing')
    expect(item10?.unitPriceKopecks).toBeNull()
  })
})
