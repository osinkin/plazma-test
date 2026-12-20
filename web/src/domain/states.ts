import { orderView } from './order'

export type StateId = 'received' | 'sourcing' | 'clarify' | 'invoice_ready' | 'paid' | 'shipped'

export const STATE_IDS: StateId[] = [
  'received',
  'sourcing',
  'clarify',
  'invoice_ready',
  'paid',
  'shipped',
]

export const DEFAULT_STATE: StateId = 'invoice_ready'

export function isStateId(value: string): value is StateId {
  return (STATE_IDS as string[]).includes(value)
}

export interface StageView {
  id: string
  title: string
  meta: string
  done: boolean
  active: boolean
}

export type PaymentTone = 'none' | 'awaiting' | 'paid'

export interface PaymentView {
  tone: PaymentTone
  label: string
}

export interface ActionView {
  title: string
  text: string
  kind: 'invoice' | 'clarify'
}

export interface NoticeView {
  tone: 'info' | 'attention'
  text: string
}

/**
 * 'requested' — заявка только получена: позиции показываем как запрос покупателя,
 * без цен и подбора. 'matched' — показываем данные подбора из заявки.
 */
export type ItemsMode = 'requested' | 'matched'

export interface StateView {
  id: StateId
  label: string
  headline: string
  summary: string
  stages: StageView[]
  payment: PaymentView
  action: ActionView | null
  idleNote: string | null
  invoice: { available: boolean; unavailableReason: string | null }
  totalLabel: string | null
  totalNote: string
  shipping: string
  notice: NoticeView | null
  clarifyItemId: number | null
  itemsMode: ItemsMode
}

const STAGE_TITLES = [
  'Заявка получена',
  'Подбор товаров',
  'Счёт готов',
  'Оплата получена',
  'Отгружено',
] as const

const STAGE_IDS = ['received', 'sourcing', 'invoice', 'paid', 'shipped'] as const

function buildStages(activeIndex: number, metas: string[]): StageView[] {
  return STAGE_TITLES.map((title, index) => ({
    id: STAGE_IDS[index],
    title,
    meta: metas[index] ?? '',
    done: index < activeIndex,
    active: index === activeIndex,
  }))
}

const PAYMENT: Record<PaymentTone, PaymentView> = {
  none: { tone: 'none', label: 'Счёт не выставлен' },
  awaiting: { tone: 'awaiting', label: 'Ожидает оплаты' },
  paid: { tone: 'paid', label: 'Оплачен 21 декабря' },
}

const CLARIFY_ITEM_ID = orderView.pendingItems[0]?.id ?? null

const STATES: Record<StateId, Omit<StateView, 'id'>> = {
  received: {
    label: 'Получена',
    headline: 'Заявка получена',
    summary:
      'Мы зарегистрировали заявку 17 декабря в 14:20. Подбор товаров начнётся в течение рабочего дня.',
    stages: buildStages(0, ['17 декабря, 14:20']),
    payment: PAYMENT.none,
    action: null,
    idleNote: 'От вас ничего не требуется. Сообщим, когда подберём товары.',
    invoice: { available: false, unavailableReason: 'Счёт появится, когда мы подберём товары.' },
    totalLabel: null,
    totalNote: 'Итог появится после подбора товаров.',
    shipping: 'Срок отгрузки рассчитаем после подбора товаров.',
    notice: null,
    clarifyItemId: null,
    itemsMode: 'requested',
  },

  sourcing: {
    label: 'Подбор',
    headline: 'Идёт подбор товаров',
    summary: 'Подобрано 9 из 10 позиций. Проверяем, чем закрыть оставшуюся.',
    stages: buildStages(1, ['17 декабря', '9 из 10']),
    payment: PAYMENT.none,
    action: null,
    idleNote: 'От вас ничего не требуется. Счёт выставим, как только закончим подбор.',
    invoice: { available: false, unavailableReason: 'Счёт появится, когда закончим подбор.' },
    totalLabel: 'Предварительная сумма',
    totalNote: 'Сумма по 9 подобранным позициям. Счёт ещё не выставлен.',
    shipping: 'Срок отгрузки рассчитаем после подбора товаров.',
    notice: null,
    clarifyItemId: null,
    itemsMode: 'matched',
  },

  clarify: {
    label: 'Уточнение',
    headline: 'Нужно ваше решение',
    summary:
      'По одной позиции поставщик не может отгрузить заявленное количество. Остальные 9 позиций подобраны.',
    stages: buildStages(1, ['17 декабря', 'нужно ваше решение']),
    payment: PAYMENT.none,
    action: {
      title: 'Подтвердите количество по позиции 10',
      text: 'Тройник DN160/110 45°: поставщик готов отгрузить только от 10 шт. Подтвердите 10 шт. вместо 4 или откажитесь от позиции.',
      kind: 'clarify',
    },
    idleNote: null,
    invoice: { available: false, unavailableReason: 'Счёт выставим после вашего ответа.' },
    totalLabel: 'Предварительная сумма',
    totalNote: 'Позиция 10 в сумму не входит — по ней нужно ваше решение.',
    shipping: 'Срок отгрузки подтвердим после вашего ответа.',
    notice: null,
    clarifyItemId: CLARIFY_ITEM_ID,
    itemsMode: 'matched',
  },

  invoice_ready: {
    label: 'Счёт готов',
    headline: 'Счёт готов — ожидает оплаты',
    summary: 'Счёт выставлен на 9 подобранных позиций. Позиция 10 ещё в подборе и в счёт не входит.',
    stages: buildStages(2, ['17 декабря', '18 декабря', '18 декабря']),
    payment: PAYMENT.awaiting,
    action: {
      title: 'Оплатите счёт до 22 декабря',
      text: 'Скачайте счёт и оплатите его по реквизитам из документа. После поступления оплаты отгрузим заказ.',
      kind: 'invoice',
    },
    idleNote: null,
    invoice: { available: true, unavailableReason: null },
    totalLabel: 'К оплате по счёту',
    totalNote: 'После подбора позиции 10 счёт будет перевыставлен, сумма изменится.',
    shipping:
      '2–3 рабочих дня по большинству позиций, до 7 рабочих дней по трубам DN160 и обратному клапану — после оплаты.',
    notice: {
      tone: 'info',
      text: 'Счёт выставлен на подобранные позиции, чтобы не задерживать отгрузку. Оставшуюся позицию подберём отдельно и при необходимости выставим дополнительный счёт.',
    },
    clarifyItemId: null,
    itemsMode: 'matched',
  },

  paid: {
    label: 'Оплачено',
    headline: 'Оплата получена',
    summary: 'Платёж по счёту DEMO-853933 поступил 21 декабря. Собираем заказ к отгрузке.',
    stages: buildStages(3, ['17 декабря', '18 декабря', '18 декабря', '21 декабря']),
    payment: PAYMENT.paid,
    action: null,
    idleNote: 'От вас ничего не требуется. Сообщим, когда передадим заказ в доставку.',
    invoice: { available: true, unavailableReason: null },
    totalLabel: 'Оплачено по счёту',
    totalNote: 'Сумма по 9 позициям. Позиция 10 в счёт не входит.',
    shipping: '23–24 декабря по большинству позиций, 28–30 декабря по трубам DN160 и обратному клапану.',
    notice: {
      tone: 'info',
      text: 'Позиция 10 всё ещё в подборе. Если её удастся подобрать, выставим отдельный счёт.',
    },
    clarifyItemId: null,
    itemsMode: 'matched',
  },

  shipped: {
    label: 'Отгружено',
    headline: 'Заявка отгружена',
    summary:
      'Заказ передан в доставку 30 декабря. Позиция 10 в него не вошла — она осталась в подборе.',
    stages: buildStages(4, ['17 декабря', '18 декабря', '18 декабря', '21 декабря', '30 декабря']),
    payment: PAYMENT.paid,
    action: null,
    idleNote: 'От вас ничего не требуется.',
    invoice: { available: true, unavailableReason: null },
    totalLabel: 'Оплачено по счёту',
    totalNote: 'Сумма по 9 позициям. Позиция 10 в этот заказ не вошла.',
    shipping: 'Передан в доставку 30 декабря.',
    notice: null,
    clarifyItemId: null,
    itemsMode: 'matched',
  },
}

export function getStateView(id: StateId): StateView {
  return { id, ...STATES[id] }
}
