import { baseItems, order, replacementOffer, requestedOnlyItems } from './order'
import { formatWorkingDays, groupItemsByShippingEta } from './shipping'
import {
  addHours,
  addWorkingDays,
  formatDateLong,
  formatDayMonth,
  formatDayMonthRange,
  formatDayMonthTime,
  formatShortDateTime,
  formatTime,
  INVOICE_PAY_HOURS,
  PRICE_VALID_HOURS,
} from './time'
import {
  countMatched,
  deriveOrderStatus,
  isEditableOrderStatus,
  ORDER_STATUS_LABELS,
  requiresCustomerAction,
  sumMatchedTotals,
} from './workflow'
import type { ItemStatus, OrderFlags, OrderItem, OrderModel, OrderStatus } from './types'

export type StateId =
  | 'new'
  | 'in_progress'
  | 'approval_failed'
  | 'approval_replacement'
  | 'invoice_forming'
  | 'invoice_issued'
  | 'paid'
  | 'shipped'
  | 'closed'
  | 'cancelled'

export const STATE_IDS: StateId[] = [
  'new',
  'in_progress',
  'approval_failed',
  'approval_replacement',
  'invoice_forming',
  'invoice_issued',
  'paid',
  'shipped',
  'closed',
  'cancelled',
]

export const DEFAULT_STATE: StateId = 'in_progress'

const DEMO_LABELS: Record<StateId, string> = {
  new: 'Новая',
  in_progress: 'В работе',
  approval_failed: 'Согласование: не найдено',
  approval_replacement: 'Согласование: замена',
  invoice_forming: 'Формирование счёта',
  invoice_issued: 'Счёт выставлен',
  paid: 'Оплачена',
  shipped: 'Отгружено',
  closed: 'Закрыта',
  cancelled: 'Отменена',
}

export function isStateId(value: string): value is StateId {
  return (STATE_IDS as string[]).includes(value)
}

export function getDemoLabel(id: StateId): string {
  return DEMO_LABELS[id]
}

/* ---------- представление для экрана ---------- */

export interface StageView {
  id: string
  title: string
  meta: string
  done: boolean
  active: boolean
  skipped: boolean
  danger: boolean
}

export type PaymentTone = 'none' | 'awaiting' | 'paid'

export interface PaymentView {
  tone: PaymentTone
  label: string
}

export interface ActionView {
  tone: 'attention' | 'primary'
  title: string
  text: string
}

export interface InvoiceView {
  available: boolean
  unavailableReason: string | null
}

export interface StateView {
  /** Подпись выбранного демо-состояния (для переключателя). */
  label: string
  /** Дата создания заявки — момент открытия страницы. */
  createdLabel: string
  orderStatus: OrderStatus
  statusName: string
  headline: string
  summary: string
  stages: StageView[]
  /** null — бейдж оплаты не показывается (отменённая заявка). */
  payment: PaymentView | null
  action: ActionView | null
  idleNote: string | null
  invoice: InvoiceView
  totalLabel: string | null
  totalKopecks: number | null
  totalNote: string
  matchedCount: number
  totalCount: number
  progressText: string
  priceValidity: string
  shipping: string
  itemsEditable: boolean
}

/* ---------- шкала статусов заявки ---------- */

const STAGE_DEFS = [
  { id: 'new', title: 'Новая' },
  { id: 'in_progress', title: 'В работе' },
  { id: 'approval', title: 'Согласование' },
  { id: 'invoice_forming', title: 'Формирование счёта' },
  { id: 'invoice_issued', title: 'Счёт выставлен' },
  { id: 'paid', title: 'Оплачена' },
  { id: 'shipped', title: 'Отгружено' },
  { id: 'closed', title: 'Закрыта' },
] as const

const ACTIVE_STAGE: Record<OrderStatus, number> = {
  new: 0,
  in_progress: 1,
  approval: 2,
  invoice_forming: 3,
  invoice_issued: 4,
  paid: 5,
  shipped: 6,
  closed: 7,
  cancelled: 7,
}

function isApprovalSkipped(status: OrderStatus, flags: OrderFlags): boolean {
  return !flags.approvalRequired && (status === 'cancelled' || ACTIVE_STAGE[status] > 2)
}

function stageMeta(
  index: number,
  status: OrderStatus,
  flags: OrderFlags,
  approvalSkipped: boolean,
  now: Date,
): string {
  if (index === 2 && approvalSkipped) return 'не требовалось'

  const reached = index === 0 ? formatShortDateTime(now) : formatDayMonth(now)

  if (status === 'cancelled') {
    if (index === 0) return reached
    if (index === 1 && flags.started) return reached
    if (index === 2 && flags.approvalRequired) return reached
    return ''
  }

  const activeIndex = ACTIVE_STAGE[status]
  if (index > activeIndex) return ''
  if (index === 2 && status === 'approval') return 'ваше решение'
  return reached
}

export function buildStages(status: OrderStatus, flags: OrderFlags, now: Date): StageView[] {
  const activeIndex = ACTIVE_STAGE[status]
  const cancelled = status === 'cancelled'
  const approvalSkipped = isApprovalSkipped(status, flags)

  return STAGE_DEFS.map((def, index) => {
    const skipped = index === 2 && approvalSkipped
    let done: boolean

    if (cancelled) {
      if (index === 0) done = true
      else if (index === 1) done = flags.started
      else if (index === 2) done = flags.approvalRequired
      else done = false
    } else {
      done = index < activeIndex && !skipped
    }

    const title = def.id === 'closed' && cancelled ? 'Отменена' : def.title

    return {
      id: def.id,
      title,
      meta: stageMeta(index, status, flags, approvalSkipped, now),
      done,
      active: index === activeIndex,
      skipped,
      danger: cancelled && index === 7,
    }
  })
}

/* ---------- тексты ---------- */

function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10
  const mod100 = n % 100

  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}

function positionsWord(n: number): string {
  return plural(n, 'позиция', 'позиции', 'позиций')
}

function approvalAction(items: OrderItem[]): ActionView {
  const problems = items.filter((item) => requiresCustomerAction(item.status))
  const ids = problems.map((item) => item.id).join(', ')

  const lines = problems.map((item) =>
    item.status === 'not_found'
      ? `Позиция ${item.id}: не удалось подобрать товар — измените количество или удалите позицию.`
      : `Позиция ${item.id}: предложена замена — примите изменение или удалите позицию.`,
  )

  return {
    tone: 'attention',
    title: problems.length === 1 ? `Согласуйте позицию ${ids}` : `Согласуйте позиции ${ids}`,
    text: lines.join(' '),
  }
}

const PAYMENT_NONE: PaymentView = { tone: 'none', label: 'Счёт не выставлен' }
const PAYMENT_AWAITING: PaymentView = { tone: 'awaiting', label: 'Ожидает оплаты' }

const INVOICE_READY_STATUSES: OrderStatus[] = [
  'invoice_issued',
  'paid',
  'shipped',
  'closed',
]

function invoiceUnavailableReason(status: OrderStatus): string | null {
  switch (status) {
    case 'new':
      return 'Счёт появится, когда менеджер подберёт товары и сформирует документ.'
    case 'in_progress':
      return 'Счёт появится, когда менеджер завершит подбор и сформирует документ.'
    case 'approval':
      return 'Сначала согласуйте проблемные позиции — после этого менеджер сможет сформировать счёт.'
    case 'invoice_forming':
      return 'Счёт ещё не сформирован: менеджер проверит заявку и выставит его.'
    case 'cancelled':
      return 'Заявка отменена — счёт не выставлялся.'
    default:
      return null
  }
}

/** Группы сроков отгрузки по позициям; текст собирается из данных, без списков товаров. */
function describeShippingEta(groups: ReturnType<typeof groupItemsByShippingEta>): string {
  return groups
    .map((group) => `${formatWorkingDays(group.minDays, group.maxDays)} (${group.count} поз.)`)
    .join('; ')
}

function shippingTerms(items: OrderItem[]): string {
  const groups = groupItemsByShippingEta(items)

  if (groups.length === 0) return 'Срок отгрузки рассчитаем после подбора товаров.'
  if (groups.length === 1 && groups[0].count === items.length) {
    return `${formatWorkingDays(groups[0].minDays, groups[0].maxDays)} после оплаты по всем позициям.`
  }
  return `После оплаты: ${describeShippingEta(groups)}.`
}

function shippingByItems(items: OrderItem[], now: Date): string {
  const groups = groupItemsByShippingEta(items)

  if (groups.length === 0) return 'Срок отгрузки рассчитаем после подбора товаров.'

  const ranges = groups.map((group) => ({
    range: formatDayMonthRange(
      addWorkingDays(now, group.minDays),
      addWorkingDays(now, group.maxDays),
    ),
    count: group.count,
  }))

  if (ranges.length === 1 && ranges[0].count === items.length) {
    return `${ranges[0].range} по всем позициям.`
  }
  return `${ranges.map((entry) => `${entry.range} (${entry.count} поз.)`).join('; ')}.`
}

export function buildView(model: OrderModel, now: Date, label?: string): StateView {
  const { items, flags } = model
  const status = deriveOrderStatus(items, flags)
  const matched = countMatched(items)
  const total = items.length
  const matchedSum = sumMatchedTotals(items)
  const posTotal = positionsWord(total)
  const problemCount = items.filter((item) => requiresCustomerAction(item.status)).length

  const invoiceAvailable = INVOICE_READY_STATUSES.includes(status)
  const createdLabel = formatDateLong(now)
  const nowDay = formatDayMonth(now)
  const nowDayTime = formatDayMonthTime(now)
  const priceUntil = formatDayMonthTime(addHours(now, PRICE_VALID_HOURS))
  const payUntil = formatDayMonthTime(addHours(now, INVOICE_PAY_HOURS))
  const paidLabel = `Оплачен ${nowDay}`
  const paymentPaid: PaymentView = { tone: 'paid', label: paidLabel }
  const payInvoiceAction: ActionView = {
    tone: 'primary',
    title: `Оплатите счёт до ${payUntil}`,
    text: 'Скачайте счёт и оплатите его по реквизитам из документа. После поступления оплаты отгрузим заказ.',
  }

  let headline: string
  let summary: string
  let idleNote: string | null = null
  let action: ActionView | null = null
  let totalLabel: string | null = null
  let totalNote: string
  let priceValidity: string
  let shipping: string
  let payment: PaymentView | null = PAYMENT_NONE

  switch (status) {
    case 'new':
      headline = 'Новая заявка'
      summary = `Заявка создана ${nowDayTime} и ждёт, когда менеджер возьмёт её в работу.`
      idleNote = 'От вас ничего не требуется. Цены зафиксируем после подбора.'
      totalNote = 'Итог появится после подбора товаров.'
      priceValidity = 'Цены зафиксируем после подбора'
      shipping = 'Срок отгрузки рассчитаем после подбора товаров.'
      break

    case 'in_progress':
      headline = 'Идёт подбор товаров'
      summary = `Подобрано ${matched} из ${total} ${posTotal}. Остальные позиции в работе; цены зафиксированы на 24 часа.`
      idleNote = 'От вас ничего не требуется. Счёт появится здесь, когда менеджер завершит подбор.'
      totalLabel = 'Предварительная сумма'
      totalNote = 'В итог входят только подобранные позиции.'
      priceValidity = `Цены действительны до ${priceUntil}`
      shipping = 'Срок отгрузки рассчитаем после подбора товаров.'
      break

    case 'approval':
      headline = 'Нужно ваше согласование'
      summary = `Подобрано ${matched} из ${total} ${posTotal}. ${problemCount} ${positionsWord(problemCount)} ${plural(problemCount, 'требует', 'требуют', 'требуют')} вашего решения — без ${problemCount === 1 ? 'него' : 'них'} заявка не перейдёт к формированию счёта.`
      action = approvalAction(items)
      totalLabel = 'Предварительная сумма'
      totalNote =
        'Позиции, требующие согласования, в итог не входят. После вашего решения сумма пересчитается.'
      priceValidity = `Цены действительны до ${priceUntil}`
      shipping = 'Срок отгрузки подтвердим после согласования позиций.'
      break

    case 'invoice_forming':
      headline = 'Формируем счёт'
      summary =
        'Подбор завершён: позиций в работе и на согласовании нет. Менеджер проверяет заявку и формирует счёт; цены зафиксированы.'
      idleNote =
        'От вас ничего не требуется. Счёт появится здесь, когда менеджер его выставит.'
      totalLabel = 'Предварительная сумма'
      totalNote =
        matched === total
          ? `В счёт войдут все ${total} ${posTotal}. Менеджер может применить скидку при формировании.`
          : `В счёт войдут только подобранные позиции — ${matched} из ${total}. Менеджер может применить скидку при формировании.`
      priceValidity = `Цены действительны до ${priceUntil}`
      shipping = shippingTerms(items)
      break

    case 'invoice_issued':
      headline = 'Счёт выставлен — ожидает оплаты'
      summary = `Счёт ${order.invoice.number} выставлен ${nowDayTime} на ${matched} из ${total} ${posTotal}. Цены зафиксированы, оплатить счёт нужно до ${payUntil}.`
      action = payInvoiceAction
      payment = PAYMENT_AWAITING
      totalLabel = 'К оплате по счёту'
      totalNote = `Счёт ${order.invoice.number} включает ${matched} из ${total} ${posTotal}.`
      priceValidity = `Цены зафиксированы · оплатить до ${payUntil}`
      shipping = shippingTerms(items)
      break

    case 'paid':
      headline = 'Оплата получена'
      summary = `Платёж по счёту ${order.invoice.number} поступил ${nowDayTime}. Готовим заказ к отгрузке.`
      idleNote = 'От вас ничего не требуется. Сообщим, когда заказ передадут в доставку.'
      payment = paymentPaid
      totalLabel = 'Оплачено по счёту'
      totalNote = `Счёт ${order.invoice.number} включает ${matched} из ${total} ${posTotal}.`
      priceValidity = `Цены зафиксированы · оплачено ${nowDayTime}`
      shipping = shippingByItems(items, now)
      break

    case 'shipped':
      headline = 'Заявка отгружена'
      summary = `Заказ передан в доставку ${nowDay}. Счёт ${order.invoice.number} оплачен ${nowDay}.`
      idleNote = 'От вас ничего не требуется. Ожидайте доставку.'
      payment = paymentPaid
      totalLabel = 'Оплачено по счёту'
      totalNote = `Счёт ${order.invoice.number} включает ${matched} из ${total} ${posTotal}.`
      priceValidity = 'Цены зафиксированы · счёт оплачен'
      shipping = `Заказ передан в доставку ${nowDay}.`
      break

    case 'closed':
      headline = 'Заявка закрыта'
      summary = `Заявка закрыта ${nowDay}: заказ отгружен ${nowDay}, счёт ${order.invoice.number} оплачен.`
      idleNote = 'От вас ничего не требуется.'
      payment = paymentPaid
      totalLabel = 'Оплачено по счёту'
      totalNote = `Счёт ${order.invoice.number} включает ${matched} из ${total} ${posTotal}.`
      priceValidity = 'Цены зафиксированы · заявка закрыта'
      shipping = `Заказ передан в доставку ${nowDay}.`
      break

    case 'cancelled':
      headline = 'Заявка отменена'
      summary =
        'В заявке не осталось позиций — она отменена. Счёт не выставлялся.'
      idleNote = 'От вас ничего не требуется.'
      totalNote = 'В заявке не осталось позиций — счёт не выставлялся, итога нет.'
      priceValidity = 'Счёт не выставлялся'
      shipping = 'Отгрузка не планируется.'
      payment = null
      break
  }

  return {
    label: label ?? ORDER_STATUS_LABELS[status],
    createdLabel,
    orderStatus: status,
    statusName: ORDER_STATUS_LABELS[status],
    headline,
    summary,
    stages: buildStages(status, flags, now),
    payment,
    action,
    idleNote,
    invoice: {
      available: invoiceAvailable,
      unavailableReason: invoiceAvailable ? null : invoiceUnavailableReason(status),
    },
    totalLabel,
    totalKopecks: totalLabel === null ? null : matchedSum,
    totalNote,
    matchedCount: matched,
    totalCount: total,
    progressText: `${matched} из ${total} ${posTotal} подобрано`,
    priceValidity,
    shipping,
    itemsEditable: isEditableOrderStatus(status),
  }
}

/* ---------- демо-состояния ---------- */

function flags(partial: Partial<OrderFlags> = {}): OrderFlags {
  return {
    started: false,
    approvalRequired: false,
    invoiceIssued: false,
    paid: false,
    shipped: false,
    closed: false,
    ...partial,
  }
}

function withItem10(status: ItemStatus, patch: Partial<OrderItem> = {}): OrderItem[] {
  return baseItems.map((item) =>
    item.id === 10 ? { ...item, ...patch, status } : { ...item },
  )
}

const FIXTURES: Record<StateId, OrderModel> = {
  new: {
    items: requestedOnlyItems('sourcing'),
    flags: flags(),
  },
  in_progress: {
    items: baseItems.map((item) => ({ ...item })),
    flags: flags({ started: true }),
  },
  approval_failed: {
    items: withItem10('not_found'),
    flags: flags({ started: true, approvalRequired: true }),
  },
  approval_replacement: {
    items: withItem10('replacement', replacementOffer),
    flags: flags({ started: true, approvalRequired: true }),
  },
  invoice_forming: {
    items: withItem10('removed_by_manager'),
    flags: flags({ started: true }),
  },
  invoice_issued: {
    items: withItem10('removed_by_manager'),
    flags: flags({ started: true, invoiceIssued: true }),
  },
  paid: {
    items: withItem10('removed_by_manager'),
    flags: flags({ started: true, invoiceIssued: true, paid: true }),
  },
  shipped: {
    items: withItem10('removed_by_manager'),
    flags: flags({ started: true, invoiceIssued: true, paid: true, shipped: true }),
  },
  closed: {
    items: withItem10('removed_by_manager'),
    flags: flags({ started: true, invoiceIssued: true, paid: true, shipped: true, closed: true }),
  },
  cancelled: {
    items: requestedOnlyItems('removed_by_client'),
    flags: flags(),
  },
}

/** Свежая копия демо-состояния: действия покупателя не меняют саму фикстуру. */
export function getFixtureModel(id: StateId): OrderModel {
  const fixture = FIXTURES[id]
  return {
    items: fixture.items.map((item) => ({ ...item })),
    flags: { ...fixture.flags },
  }
}

/**
 * View для демо-состояния или для изменённой покупателем модели.
 * Второй аргумент нужен, чтобы отрисовать текущую модель под выбранной вкладкой,
 * третий — момент открытия страницы, от которого считаются все даты и сроки.
 */
export function getStateView(
  id: StateId,
  model: OrderModel = getFixtureModel(id),
  now: Date,
): StateView {
  return buildView(model, now, DEMO_LABELS[id])
}
