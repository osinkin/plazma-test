import { describe, expect, it } from 'vitest'
import {
  DEFAULT_STATE,
  getDemoLabel,
  getFixtureModel,
  getStateView,
  isStateId,
  STATE_IDS,
  type StateId,
} from './states'
import {
  addHours,
  formatDateLong,
  formatDayMonth,
  formatDayMonthTime,
  formatShortDateTime,
} from './time'
import { applyAction, deriveOrderStatus, sumMatchedTotals } from './workflow'

// Фиксированный момент открытия страницы для тестов: среда, 18 марта 2026, 09:15.
const NOW = new Date(2026, 2, 18, 9, 15)
const PRICE_UNTIL = formatDayMonthTime(addHours(NOW, 24))
const PAY_UNTIL = formatDayMonthTime(addHours(NOW, 48))
const TODAY = formatDayMonth(NOW)
const TODAY_TIME = formatDayMonthTime(NOW)

function viewOf(id: StateId, model = getFixtureModel(id)) {
  return getStateView(id, model, NOW)
}

const EXPECTED_ORDER_STATUS: Record<StateId, string> = {
  new: 'new',
  in_progress: 'in_progress',
  approval_failed: 'approval',
  approval_replacement: 'approval',
  invoice_forming: 'invoice_forming',
  invoice_issued: 'invoice_issued',
  paid: 'paid',
  shipped: 'shipped',
  closed: 'closed',
  cancelled: 'cancelled',
}

const EXPECTED_ACTIVE_STAGE: Record<StateId, number> = {
  new: 0,
  in_progress: 1,
  approval_failed: 2,
  approval_replacement: 2,
  invoice_forming: 3,
  invoice_issued: 4,
  paid: 5,
  shipped: 6,
  closed: 7,
  cancelled: 7,
}

function activeIndex(view: ReturnType<typeof viewOf>): number {
  return view.stages.findIndex((stage) => stage.active)
}

describe('демо-состояния', () => {
  it('по умолчанию открывается «В работе», всего состояний 10', () => {
    expect(DEFAULT_STATE).toBe('in_progress')
    expect(STATE_IDS).toEqual([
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
    ])
    expect(getDemoLabel('in_progress')).toBe('В работе')
    expect(getDemoLabel('approval_failed')).toBe('Согласование: не найдено')
    expect(getDemoLabel('approval_replacement')).toBe('Согласование: замена')
  })

  it('узнаёт только новые идентификаторы состояний', () => {
    expect(isStateId('in_progress')).toBe(true)
    expect(isStateId('approval_replacement')).toBe(true)
    expect(isStateId('paid')).toBe(true)
    expect(isStateId('cancelled')).toBe(true)

    for (const old of ['invoice_ready', 'received', 'sourcing', 'clarify', '']) {
      expect(isStateId(old)).toBe(false)
    }
  })

  it.each(STATE_IDS)('фикстура %s выводит ожидаемый статус заявки', (id) => {
    const fixture = getFixtureModel(id)
    const status = deriveOrderStatus(fixture.items, fixture.flags)

    expect(status).toBe(EXPECTED_ORDER_STATUS[id])
    expect(viewOf(id).orderStatus).toBe(status)
  })

  it('состав позиций в фикстурах соответствует статусу', () => {
    const fresh = getFixtureModel('new')
    expect(fresh.items).toHaveLength(10)
    expect(fresh.items.every((item) => item.status === 'sourcing')).toBe(true)
    expect(fresh.items.every((item) => item.unitPriceKopecks === null)).toBe(true)
    expect(sumMatchedTotals(fresh.items)).toBe(0)

    const working = getFixtureModel('in_progress')
    expect(working.items.filter((item) => item.status === 'matched')).toHaveLength(9)
    expect(working.items.find((item) => item.id === 10)?.status).toBe('sourcing')

    const failed = getFixtureModel('approval_failed')
    expect(failed.items.find((item) => item.id === 10)?.status).toBe('not_found')
    expect(failed.items.find((item) => item.id === 10)?.unitPriceKopecks).toBeNull()

    const replacement = getFixtureModel('approval_replacement')
    const offered = replacement.items.find((item) => item.id === 10)
    expect(offered?.status).toBe('replacement')
    expect(offered?.supplierSku).toBe('DEMO-010')
    expect(offered?.quantity).toBe(2)
    expect(offered?.requestedQuantity).toBe(4)
    expect(offered?.unitPriceKopecks).toBe(124500)
    expect(offered?.lineTotalKopecks).toBe(249000)

    for (const id of ['invoice_forming', 'invoice_issued', 'paid', 'shipped', 'closed'] as const) {
      const fixture = getFixtureModel(id)
      expect(fixture.items.filter((item) => item.status === 'matched')).toHaveLength(9)
      expect(fixture.items.find((item) => item.id === 10)?.status).toBe('removed_by_manager')
    }

    const cancelled = getFixtureModel('cancelled')
    expect(cancelled.items.every((item) => item.status === 'removed_by_client')).toBe(true)
    expect(cancelled.items.every((item) => item.unitPriceKopecks === null)).toBe(true)
  })

  it('копия фикстуры не разделяет мутации с соседней', () => {
    const first = getFixtureModel('in_progress')
    const second = getFixtureModel('in_progress')
    first.items[0].status = 'removed_by_client'
    first.flags.started = false

    expect(second.items[0].status).toBe('matched')
    expect(second.flags.started).toBe(true)
    expect(getFixtureModel('in_progress').items[0].status).toBe('matched')
  })
})

describe('шкала из 8 статусов', () => {
  it.each(STATE_IDS)('%s: ровно один активный этап на своей позиции', (id) => {
    const { stages } = viewOf(id)

    expect(stages).toHaveLength(8)
    expect(activeIndex(viewOf(id))).toBe(EXPECTED_ACTIVE_STAGE[id])
    expect(stages.filter((stage) => stage.active)).toHaveLength(1)

    for (const stage of stages) {
      expect(stage.done && stage.active).toBe(false)
      expect(stage.skipped && stage.done).toBe(false)
      expect(stage.skipped && stage.active).toBe(false)
      if (stage.active) expect(stage.meta).not.toBe('не требовалось')
    }
  })

  it('первые этапы подписаны как в процессе, финальный — по исходу', () => {
    const stages = viewOf('in_progress').stages
    expect(stages.map((stage) => stage.title)).toEqual([
      'Новая',
      'В работе',
      'Согласование',
      'Формирование счёта',
      'Счёт выставлен',
      'Оплачена',
      'Отгружено',
      'Закрыта',
    ])

    expect(viewOf('in_progress').createdLabel).toBe(formatDateLong(NOW))
    expect(viewOf('in_progress').stages[0].meta).toBe(formatShortDateTime(NOW))
    expect(viewOf('in_progress').stages[1].meta).toBe(TODAY)
    expect(viewOf('closed').stages[7].meta).toBe(TODAY)

    const closed = viewOf('closed').stages
    expect(closed[7].title).toBe('Закрыта')
    expect(closed[7].active).toBe(true)

    const cancelled = viewOf('cancelled').stages
    expect(cancelled[7].title).toBe('Отменена')
    expect(cancelled[7].active).toBe(true)
    expect(cancelled[7].danger).toBe(true)
    expect(cancelled[7].done).toBe(false)
  })

  it('без проблем со стороны поставщика согласование помечается «не требовалось»', () => {
    const skipped = (['invoice_forming', 'invoice_issued', 'paid', 'shipped', 'closed', 'cancelled'] as const).map(
      (id) => viewOf(id).stages[2],
    )

    for (const stage of skipped) {
      expect(stage.skipped).toBe(true)
      expect(stage.done).toBe(false)
      expect(stage.meta).toBe('не требовалось')
    }

    for (const id of ['new', 'in_progress', 'approval_failed', 'approval_replacement'] as const) {
      const stage = viewOf(id).stages[2]
      expect(stage.skipped).toBe(false)
      expect(stage.meta).not.toBe('не требовалось')
    }

    expect(viewOf('approval_failed').stages[2].meta).toBe('ваше решение')
    expect(viewOf('invoice_issued').stages[1].done).toBe(true)
    expect(viewOf('invoice_issued').stages[3].done).toBe(true)
    expect(viewOf('invoice_issued').stages[4].active).toBe(true)
    expect(viewOf('paid').stages[5].meta).toBe(TODAY)
    expect(viewOf('closed').stages[6].done).toBe(true)
  })

  it('после согласования этап «Согласование» остаётся пройденным', () => {
    const accepted = applyAction(getFixtureModel('approval_replacement'), {
      type: 'accept_replacement',
      itemId: 10,
    })
    const view = viewOf('approval_replacement', accepted)

    expect(activeIndex(view)).toBe(3)
    expect(view.stages[2].done).toBe(true)
    expect(view.stages[2].skipped).toBe(false)
    expect(view.stages[2].meta).toBe(TODAY)
    expect(view.stages[3].active).toBe(true)
  })
})

describe('счёт, оплата и итог в состояниях', () => {
  it('счёт доступен только после выставления — в четырёх состояниях', () => {
    const available = STATE_IDS.filter((id) => viewOf(id).invoice.available)

    expect(available).toEqual(['invoice_issued', 'paid', 'shipped', 'closed'])

    for (const id of STATE_IDS) {
      const view = viewOf(id)
      expect(Boolean(view.invoice.unavailableReason)).toBe(!view.invoice.available)
    }

    expect(viewOf('cancelled').invoice.unavailableReason).toContain('отменена')
    expect(viewOf('approval_failed').invoice.unavailableReason).toContain('согласуйте')
  })

  it('статус оплаты — отдельная ось от статуса заявки', () => {
    const expected = {
      new: 'none',
      in_progress: 'none',
      approval_failed: 'none',
      approval_replacement: 'none',
      invoice_forming: 'none',
      invoice_issued: 'awaiting',
      paid: 'paid',
      shipped: 'paid',
      closed: 'paid',
      cancelled: null,
    } as const

    for (const id of STATE_IDS) {
      const { payment } = viewOf(id)
      if (expected[id] === null) {
        expect(payment).toBeNull()
      } else {
        expect(payment?.tone).toBe(expected[id])
      }
    }

    expect(viewOf('new').payment?.label).toBe('Счёт не выставлен')
    expect(viewOf('invoice_issued').payment?.label).toBe('Ожидает оплаты')
    expect(viewOf('paid').payment?.label).toBe(`Оплачен ${TODAY}`)
  })

  it('итог, число подобранных позиций и подпись зависят от состояния', () => {
    const labels: Record<StateId, string | null> = {
      new: null,
      in_progress: 'Предварительная сумма',
      approval_failed: 'Предварительная сумма',
      approval_replacement: 'Предварительная сумма',
      invoice_forming: 'Предварительная сумма',
      invoice_issued: 'К оплате по счёту',
      paid: 'Оплачено по счёту',
      shipped: 'Оплачено по счёту',
      closed: 'Оплачено по счёту',
      cancelled: null,
    }

    for (const id of STATE_IDS) {
      const view = viewOf(id)
      expect(view.totalLabel).toBe(labels[id])
      expect(view.totalKopecks).toBe(labels[id] === null ? null : 13178600)
      expect(view.totalCount).toBe(10)
      expect(view.matchedCount).toBe(id === 'new' || id === 'cancelled' ? 0 : 9)
      expect(view.progressText).toBe(
        `${view.matchedCount} из 10 позиций подобрано`,
      )
    }

    expect(viewOf('in_progress').totalNote).toBe('В итог входят только подобранные позиции.')
    expect(viewOf('new').totalNote).toContain('Итог появится после подбора')
    expect(viewOf('cancelled').totalNote).toContain('не осталось позиций')
  })

  it('цены: срок действия до счёта, фиксация и срок оплаты — после', () => {
    for (const id of ['in_progress', 'approval_failed', 'approval_replacement', 'invoice_forming'] as const) {
      expect(viewOf(id).priceValidity).toBe(`Цены действительны до ${PRICE_UNTIL}`)
    }

    expect(viewOf('new').priceValidity).toBe('Цены зафиксируем после подбора')
    expect(viewOf('invoice_issued').priceValidity).toBe(
      `Цены зафиксированы · оплатить до ${PAY_UNTIL}`,
    )
    expect(viewOf('paid').priceValidity).toContain(`оплачено ${TODAY_TIME}`)
    expect(viewOf('shipped').priceValidity).toBe('Цены зафиксированы · счёт оплачен')
    expect(viewOf('closed').priceValidity).toBe('Цены зафиксированы · заявка закрыта')
    expect(viewOf('cancelled').priceValidity).toBe('Счёт не выставлялся')
  })

  it('менять и удалять позиции можно только до выставления счёта', () => {
    for (const id of ['new', 'in_progress', 'approval_failed', 'approval_replacement', 'invoice_forming'] as const) {
      expect(viewOf(id).itemsEditable).toBe(true)
    }

    for (const id of ['invoice_issued', 'paid', 'shipped', 'closed', 'cancelled'] as const) {
      expect(viewOf(id).itemsEditable).toBe(false)
    }
  })
})

describe('предупреждения и требуемые действия', () => {
  it('предупреждение показывается вместо «ничего не требуется»', () => {
    for (const id of STATE_IDS) {
      const view = viewOf(id)
      expect(Boolean(view.action) || Boolean(view.idleNote)).toBe(true)
      expect(Boolean(view.action) && Boolean(view.idleNote)).toBe(false)
    }
  })

  it('требуют внимания только согласование и оплата выставленного счёта', () => {
    const withAction = STATE_IDS.filter((id) => viewOf(id).action !== null)

    expect(withAction).toEqual(['approval_failed', 'approval_replacement', 'invoice_issued'])
  })

  it('предупреждение о согласовании называет проблемную позицию и что с ней сделать', () => {
    const failed = viewOf('approval_failed').action
    expect(failed?.tone).toBe('attention')
    expect(failed?.title).toBe('Согласуйте позицию 10')
    expect(failed?.text).toContain('не удалось подобрать товар')
    expect(failed?.text).toContain('измените количество или удалите позицию')

    const replacement = viewOf('approval_replacement').action
    expect(replacement?.tone).toBe('attention')
    expect(replacement?.title).toBe('Согласуйте позицию 10')
    expect(replacement?.text).toContain('предложена замена')
    expect(replacement?.text).toContain('примите изменение или удалите позицию')
  })

  it('после выставления счёта покупателю напоминают оплатить в течение 48 часов', () => {
    const action = viewOf('invoice_issued').action
    expect(action?.tone).toBe('primary')
    expect(action?.title).toBe(`Оплатите счёт до ${PAY_UNTIL}`)
    expect(action?.text).toContain('После поступления оплаты отгрузим заказ')

    expect(viewOf('invoice_issued').summary).toContain(PAY_UNTIL)
    expect(viewOf('paid').summary).toContain(TODAY_TIME)
    expect(viewOf('paid').action).toBeNull()
  })
})

describe('действия покупателя меняют состояние экрана', () => {
  it('принятие замены: 10 подобранных позиций, 134 276,00 ₽, статус «Формирование счёта»', () => {
    const model = applyAction(getFixtureModel('approval_replacement'), {
      type: 'accept_replacement',
      itemId: 10,
    })
    const view = viewOf('approval_replacement', model)

    expect(view.orderStatus).toBe('invoice_forming')
    expect(view.statusName).toBe('Формирование счёта')
    expect(view.action).toBeNull()
    expect(view.idleNote).toContain('Счёт появится')
    expect(view.invoice.available).toBe(false)
    expect(view.invoice.unavailableReason).toContain('Счёт ещё не сформирован')
    expect(view.itemsEditable).toBe(true)
    expect(view.matchedCount).toBe(10)
    expect(view.totalLabel).toBe('Предварительная сумма')
    expect(view.totalKopecks).toBe(13427600)
    expect(view.totalNote).toContain('все 10 позиций')
    expect(view.summary).toContain('Подбор завершён')
    expect(view.priceValidity).toBe(`Цены действительны до ${PRICE_UNTIL}`)
    expect(activeIndex(view)).toBe(3)
  })

  it('удаление замены: 9 подобранных, 131 786,00 ₽, статус «Формирование счёта»', () => {
    const model = applyAction(getFixtureModel('approval_replacement'), {
      type: 'delete_item',
      itemId: 10,
    })
    const view = viewOf('approval_replacement', model)

    expect(view.orderStatus).toBe('invoice_forming')
    expect(view.action).toBeNull()
    expect(view.invoice.available).toBe(false)
    expect(view.matchedCount).toBe(9)
    expect(view.totalKopecks).toBe(13178600)
    expect(view.totalNote).toContain('9 из 10')
    expect(view.stages[2].done).toBe(true)
    expect(view.stages[2].skipped).toBe(false)
  })

  it('изменение количества в «Не удалось подобрать» возвращает заявку в «В работе»', () => {
    const model = applyAction(getFixtureModel('approval_failed'), {
      type: 'change_quantity',
      itemId: 10,
      quantity: 6,
    })
    const view = viewOf('approval_failed', model)
    const changed = model.items.find((item) => item.id === 10)

    expect(changed?.status).toBe('sourcing')
    expect(changed?.quantity).toBe(6)
    expect(view.orderStatus).toBe('in_progress')
    expect(view.statusName).toBe('В работе')
    expect(view.headline).toBe('Идёт подбор товаров')
    expect(view.action).toBeNull()
    expect(view.idleNote).not.toBeNull()
    expect(view.totalKopecks).toBe(13178600)
    expect(view.invoice.available).toBe(false)
    expect(activeIndex(view)).toBe(1)
    expect(view.stages[2].done).toBe(false)
    expect(view.stages[2].active).toBe(false)
  })

  it('удаление всех позиций из «В работе» отменяет заявку и убирает итог', () => {
    let model = getFixtureModel('in_progress')
    for (let id = 1; id <= 10; id += 1) {
      model = applyAction(model, { type: 'delete_item', itemId: id })
    }
    const view = viewOf('in_progress', model)

    expect(view.orderStatus).toBe('cancelled')
    expect(view.statusName).toBe('Отменена')
    expect(view.headline).toBe('Заявка отменена')
    expect(view.summary).toContain('не осталось позиций')
    expect(view.totalLabel).toBeNull()
    expect(view.totalKopecks).toBeNull()
    expect(view.totalNote).toContain('итога нет')
    expect(view.action).toBeNull()
    expect(view.idleNote).not.toBeNull()
    expect(view.payment).toBeNull()
    expect(view.invoice.available).toBe(false)
    expect(view.itemsEditable).toBe(false)

    expect(activeIndex(view)).toBe(7)
    expect(view.stages[0].done).toBe(true)
    expect(view.stages[1].done).toBe(true)
    expect(view.stages[2].skipped).toBe(true)
    expect(view.stages[7].title).toBe('Отменена')
    expect(view.stages[7].danger).toBe(true)
  })

  it('удаление всех подобранных позиций в «Формировании счёта» тоже отменяет заявку', () => {
    let model = getFixtureModel('invoice_forming')
    for (let id = 1; id <= 9; id += 1) {
      model = applyAction(model, { type: 'delete_item', itemId: id })
    }
    const view = viewOf('invoice_forming', model)

    expect(model.items.find((item) => item.id === 10)?.status).toBe('removed_by_manager')
    expect(view.orderStatus).toBe('cancelled')
    expect(view.totalKopecks).toBeNull()
    expect(view.invoice.available).toBe(false)
    expect(view.stages[2].skipped).toBe(true)
    expect(view.stages[7].active).toBe(true)
  })

  it('после выставления счёта действия покупателя не меняют экран', () => {
    const before = viewOf('invoice_issued')
    const model = getFixtureModel('invoice_issued')

    expect(applyAction(model, { type: 'delete_item', itemId: 1 })).toBe(model)
    expect(applyAction(model, { type: 'change_quantity', itemId: 10, quantity: 5 })).toBe(model)
    expect(applyAction(model, { type: 'accept_replacement', itemId: 10 })).toBe(model)
    expect(viewOf('invoice_issued', model)).toEqual(before)
  })
})
