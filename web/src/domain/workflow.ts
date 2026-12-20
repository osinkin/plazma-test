import type {
  ItemStatus,
  OrderFlags,
  OrderItem,
  OrderModel,
  OrderStatus,
} from './types'

export const ITEM_STATUS_LABELS: Record<ItemStatus, string> = {
  sourcing: 'Подбирается',
  matched: 'Подобрано',
  not_found: 'Не удалось подобрать',
  replacement: 'Предложена замена',
  removed_by_client: 'Удалено клиентом',
  removed_by_manager: 'Удалено сотрудником (по согласованию)',
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  new: 'Новая',
  in_progress: 'В работе',
  approval: 'Ожидает согласования',
  invoice_forming: 'Формирование счёта',
  invoice_issued: 'Счёт выставлен',
  paid: 'Оплачена',
  shipped: 'Отгружено',
  closed: 'Закрыта',
  cancelled: 'Отменена',
}

export function statusClass(status: string): string {
  return status.replace(/_/g, '-')
}

export function isDeleted(item: Pick<OrderItem, 'status'>): boolean {
  return item.status === 'removed_by_client' || item.status === 'removed_by_manager'
}

/** Позиция ждёт решения покупателя: замена или не найден товар. */
export function requiresCustomerAction(status: ItemStatus): boolean {
  return status === 'replacement' || status === 'not_found'
}

/** Позиция не даёт сформировать счёт: ещё подбирается или ждёт согласования замены. */
export function blocksInvoiceFormation(status: ItemStatus): boolean {
  return status === 'sourcing' || status === 'replacement'
}

/** Количество можно менять только у подбираемых и не найденных позиций. */
export function isQuantityEditable(status: ItemStatus): boolean {
  return status === 'sourcing' || status === 'not_found'
}

/** Пока счёт не выставлен, покупатель может удалять позиции (кроме уже удалённых). */
export function isEditableOrderStatus(status: OrderStatus): boolean {
  return (
    status === 'new' ||
    status === 'in_progress' ||
    status === 'approval' ||
    status === 'invoice_forming'
  )
}

/**
 * Статус заявки — не отдельная кнопка, а вывод из позиций и служебных флагов.
 * Терминальные флаги (счёт выставлен и далее) важнее состава позиций:
 * после выставления счёта состав заморожен.
 */
export function deriveOrderStatus(items: OrderItem[], flags: OrderFlags): OrderStatus {
  if (flags.closed) return 'closed'
  if (flags.shipped) return 'shipped'
  if (flags.paid) return 'paid'
  if (flags.invoiceIssued) return 'invoice_issued'

  if (items.length === 0 || items.every(isDeleted)) return 'cancelled'

  if (items.some((item) => requiresCustomerAction(item.status))) return 'approval'

  if (items.some((item) => item.status === 'sourcing')) {
    return flags.started ? 'in_progress' : 'new'
  }

  return 'invoice_forming'
}

/**
 * Счёт можно сформировать, когда нет позиций в «Подбирается» и «Предложена замена»,
 * и есть хотя бы одна подобранная позиция. «Не удалось подобрать» и удалённые
 * позиции счёт не блокируют: в него входят только «Подобрано».
 */
export function canFormInvoice(items: OrderItem[]): boolean {
  return (
    items.some((item) => item.status === 'matched') &&
    items.every((item) => !blocksInvoiceFormation(item.status))
  )
}

export function countMatched(items: OrderItem[]): number {
  return items.filter((item) => item.status === 'matched').length
}

/** В итог и счёт входят только позиции в статусе «Подобрано». */
export function sumMatchedTotals(items: OrderItem[]): number {
  return items
    .filter((item) => item.status === 'matched')
    .reduce((sum, item) => sum + (item.lineTotalKopecks ?? 0), 0)
}

/**
 * Короткая запись срока отгрузки для колонки таблицы:
 * «2-3 рабочих дня после оплаты» → «2–3 р. дня», «5-7 рабочих дней после оплаты» → «5–7 р. дней».
 */
export function formatShippingEta(eta: string | null): string | null {
  if (!eta) return null

  return eta
    .replace(/\s+после оплаты/giu, '')
    .replace(/рабочих дня/giu, 'р. дня')
    .replace(/рабочих дней/giu, 'р. дней')
    .replace(/рабочий день/giu, 'р. день')
    .replace(/(\d)-(\d)/gu, '$1–$2')
    .trim()
}

/** Пояснение под чипом статуса: что именно изменилось по сравнению с запросом. */
export function describeItemChange(item: OrderItem): string | null {
  const parts: string[] = []

  if (item.status === 'replacement') parts.push('замена товара')

  if (item.quantity !== item.requestedQuantity) {
    parts.push(`количество ${item.requestedQuantity} → ${item.quantity} ${item.unit}`)
  }

  return parts.length > 0 ? parts.join(' · ') : null
}

export type OrderAction =
  | { type: 'accept_replacement'; itemId: number }
  | { type: 'delete_item'; itemId: number }
  | { type: 'change_quantity'; itemId: number; quantity: number }

/**
 * Действия покупателя. Чистая функция: возвращает новую модель или ту же,
 * если действие недопустимо в текущем состоянии. После выставления счёта
 * и в финальных статусах любые действия игнорируются.
 */
export function applyAction(model: OrderModel, action: OrderAction): OrderModel {
  const status = deriveOrderStatus(model.items, model.flags)
  if (!isEditableOrderStatus(status)) return model

  const target = model.items.find((item) => item.id === action.itemId)
  if (!target) return model

  switch (action.type) {
    case 'accept_replacement': {
      if (target.status !== 'replacement') return model

      return {
        flags: { ...model.flags, approvalRequired: true },
        items: model.items.map((item) =>
          item.id === target.id ? { ...item, status: 'matched' } : item,
        ),
      }
    }

    case 'delete_item': {
      if (isDeleted(target)) return model

      return {
        flags: {
          ...model.flags,
          approvalRequired: model.flags.approvalRequired || requiresCustomerAction(target.status),
        },
        items: model.items.map((item) =>
          item.id === target.id ? { ...item, status: 'removed_by_client' } : item,
        ),
      }
    }

    case 'change_quantity': {
      if (!isQuantityEditable(target.status)) return model
      if (!Number.isInteger(action.quantity) || action.quantity < 1) return model

      return {
        ...model,
        items: model.items.map((item) => {
          if (item.id !== target.id) return item

          return {
            ...item,
            quantity: action.quantity,
            // «Не удалось подобрать» с новым количеством возвращается в подбор.
            status: item.status === 'not_found' ? 'sourcing' : item.status,
          }
        }),
      }
    }
  }
}
