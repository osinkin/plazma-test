import { describe, expect, it } from 'vitest'
import { asRequestedOnly, countMatched, order, orderView, sumLineTotals } from './order'

describe('данные заявки', () => {
  it('содержит 10 позиций, из них 9 подобраны', () => {
    expect(order.items).toHaveLength(10)
    expect(orderView.matchedCount).toBe(9)
    expect(orderView.pendingItems).toHaveLength(1)
  })

  it('итог по позициям совпадает с итогом в данных — 131 786,00 ₽', () => {
    expect(orderView.totalKopecks).toBe(13178600)
    expect(orderView.totalKopecks).toBe(order.totalKopecks)
  })

  it('каждая подобранная позиция считается как количество × цена', () => {
    for (const item of orderView.matchedItems) {
      expect(item.unitPriceKopecks).not.toBeNull()
      expect(item.lineTotalKopecks).toBe((item.unitPriceKopecks ?? 0) * item.quantity)
    }
  })

  it('неподобранная позиция не имеет цены, срока и товара поставщика', () => {
    const pending = orderView.pendingItems[0]

    expect(pending.id).toBe(10)
    expect(pending.clientName).toBe('Тройник DN160/110 45°')
    expect(pending.quantity).toBe(4)
    expect(pending.supplierName).toBeNull()
    expect(pending.supplierSku).toBeNull()
    expect(pending.unitPriceKopecks).toBeNull()
    expect(pending.lineTotalKopecks).toBeNull()
    expect(pending.shippingEta).toBeNull()
  })

  it('позиция без цены не увеличивает итог', () => {
    const withoutPending = sumLineTotals(orderView.matchedItems)
    expect(withoutPending).toBe(sumLineTotals(order.items))
  })
})

describe('asRequestedOnly', () => {
  it('оставляет запрос покупателя и убирает данные подбора', () => {
    const requested = asRequestedOnly(orderView.matchedItems[0])

    expect(requested.clientName).toBe('Труба НПВХ для наружной канализации SN4 Ду110, 3 м')
    expect(requested.supplierName).toBeNull()
    expect(requested.lineTotalKopecks).toBeNull()
    expect(requested.status).toBe('pending')
    expect(countMatched([requested])).toBe(0)
  })
})
