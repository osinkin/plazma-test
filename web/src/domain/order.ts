import rawOrder from '../data/order.json'
import type { Order, OrderItem } from './types'

export const order = rawOrder as unknown as Order

export function sumLineTotals(items: OrderItem[]): number {
  return items.reduce((sum, item) => sum + (item.lineTotalKopecks ?? 0), 0)
}

export function countMatched(items: OrderItem[]): number {
  return items.filter((item) => item.status === 'matched').length
}

/** Позиция, которую ещё не подобрали: показываем запрос покупателя, без цены и срока. */
export function asRequestedOnly(item: OrderItem): OrderItem {
  return {
    ...item,
    supplierName: null,
    supplierSku: null,
    unitPriceKopecks: null,
    lineTotalKopecks: null,
    shippingEta: null,
    status: 'pending',
  }
}

export const orderView = {
  number: order.number,
  invoiceNumber: order.invoice.number,
  items: order.items,
  matchedItems: order.items.filter((item) => item.status === 'matched'),
  pendingItems: order.items.filter((item) => item.status === 'pending'),
  totalKopecks: sumLineTotals(order.items),
  matchedCount: countMatched(order.items),
  totalCount: order.items.length,
}
