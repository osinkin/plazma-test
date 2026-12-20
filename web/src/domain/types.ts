export type Currency = 'RUB'

export type ItemStatus = 'matched' | 'pending'

export interface OrderItem {
  id: number
  /** Товар в том виде, как его назвал покупатель. */
  clientName: string
  /** Товар, который подобрал поставщик. null, пока позиция не подобрана. */
  supplierName: string | null
  supplierSku: string | null
  quantity: number
  unit: string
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
  items: OrderItem[]
  processingNote: string
}
