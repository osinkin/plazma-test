import rawOrder from '../data/order.json'
import type { ItemStatus, Order, OrderItem, RawOrderItem } from './types'

export const order = rawOrder as unknown as Order

function fromRawItem(raw: RawOrderItem): OrderItem {
  return {
    id: raw.id,
    clientName: raw.clientName,
    requestedQuantity: raw.quantity,
    quantity: raw.quantity,
    unit: raw.unit,
    supplierName: raw.supplierName,
    supplierSku: raw.supplierSku,
    unitPriceKopecks: raw.unitPriceKopecks,
    lineTotalKopecks: raw.lineTotalKopecks,
    shippingEta: raw.shippingEta,
    status: raw.status === 'matched' ? 'matched' : 'sourcing',
  }
}

/** Исходные позиции заявки: 9 подобранных и позиция 10 в подборе. */
export const baseItems: OrderItem[] = order.items.map(fromRawItem)

/** Позиция без предложения поставщика: только запрос покупателя. */
export function asRequestedOnly(item: OrderItem, status: ItemStatus = 'sourcing'): OrderItem {
  return {
    ...item,
    supplierName: null,
    supplierSku: null,
    unitPriceKopecks: null,
    lineTotalKopecks: null,
    shippingEta: null,
    status,
  }
}

/**
 * Учебная фикстура для состояния «Предложена замена»: аналог для позиции 10,
 * которого нет в order.json. Цена и наличие придуманы только для демонстрации:
 * 2 шт. по 1 245,00 ₽ вместо запрошенных 4 шт.
 */
export const replacementOffer = {
  supplierName: 'Тройник ПВХ канализационный DN160/110, 45°',
  supplierSku: 'DEMO-010',
  quantity: 2,
  unitPriceKopecks: 124500,
  lineTotalKopecks: 249000,
  shippingEta: '2–3 рабочих дня после оплаты',
} as const

/** Позиции как запросил покупатель: без данных подбора. */
export function requestedOnlyItems(status: ItemStatus = 'sourcing'): OrderItem[] {
  return baseItems.map((item) => asRequestedOnly(item, status))
}
