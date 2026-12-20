import type { OrderItem } from './types'

export interface PricingView {
  totalKopecks: number
  matchedCount: number
  totalCount: number
  label: string
  note: string
}

export type { OrderItem }
