export type Currency = 'RUB'

/** Статусы позиции заявки — от подбора до удаления. */
export type ItemStatus =
  | 'sourcing'
  | 'matched'
  | 'not_found'
  | 'replacement'
  | 'removed_by_client'
  | 'removed_by_manager'

/** Статусы заявки — выводятся из статусов позиций и служебных флагов. */
export type OrderStatus =
  | 'new'
  | 'in_progress'
  | 'approval'
  | 'invoice_forming'
  | 'invoice_issued'
  | 'paid'
  | 'shipped'
  | 'closed'
  | 'cancelled'

/** Строка позиции в том виде, как она пришла из order.json. */
export interface RawOrderItem {
  id: number
  clientName: string
  supplierName: string | null
  supplierSku: string | null
  quantity: number
  unit: string
  unitPriceKopecks: number | null
  lineTotalKopecks: number | null
  shippingEta: string | null
  status: 'matched' | 'pending'
}

/** Позиция заявки в модели прототипа. */
export interface OrderItem {
  /** Номер позиции. */
  id: number
  /** Запрошено покупателем: название товара. Не меняется. */
  clientName: string
  /** Запрошено покупателем: количество. Не меняется. */
  requestedQuantity: number
  /** Текущее количество: подобранное, предложенное или изменённое покупателем. */
  quantity: number
  unit: string
  /** Подобрано поставщиком: товар, артикул, цена, срок. */
  supplierName: string | null
  supplierSku: string | null
  unitPriceKopecks: number | null
  lineTotalKopecks: number | null
  shippingEta: string | null
  status: ItemStatus
}

export interface Payer {
  name: string
  inn: string
  kpp: string
  address: string
  email: string
  isFictional: boolean
  note: string
}

export interface InvoiceRef {
  number: string
  filename: string
  url: string
  isTraining: boolean
  note: string
}

export interface Order {
  number: string
  paymentStatus: 'unpaid' | 'paid'
  processedCount: number
  totalCount: number
  currency: Currency
  totalKopecks: number
  payer: Payer
  invoice: InvoiceRef
  items: RawOrderItem[]
  processingNote: string
}

/**
 * Служебные факты, которые нельзя вывести из позиций:
 * брали ли заявку в работу, проходила ли она согласование, выставлен ли счёт
 * и что произошло дальше (оплата, отгрузка, закрытие).
 */
export interface OrderFlags {
  started: boolean
  approvalRequired: boolean
  invoiceIssued: boolean
  paid: boolean
  shipped: boolean
  closed: boolean
}

/** Состояние заявки в памяти прототипа. */
export interface OrderModel {
  items: OrderItem[]
  flags: OrderFlags
}
