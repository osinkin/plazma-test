import { describe, expect, it } from 'vitest'
import { getFixtureModel } from './states'
import type { OrderItem, OrderModel } from './types'
import {
  applyAction,
  canFormInvoice,
  countMatched,
  deriveOrderStatus,
  describeItemChange,
  formatShippingEta,
  isDeleted,
  isEditableOrderStatus,
  isQuantityEditable,
  ITEM_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  requiresCustomerAction,
  sumMatchedTotals,
} from './workflow'

function model(id: Parameters<typeof getFixtureModel>[0]): OrderModel {
  return getFixtureModel(id)
}

function item(items: OrderItem[], id: number): OrderItem {
  const found = items.find((entry) => entry.id === id)
  if (!found) throw new Error(`Позиция ${id} не найдена`)
  return found
}

describe('справочники статусов', () => {
  it('содержит 6 статусов позиции и 9 статусов заявки', () => {
    expect(Object.keys(ITEM_STATUS_LABELS)).toHaveLength(6)
    expect(Object.keys(ORDER_STATUS_LABELS)).toHaveLength(9)

    expect(ITEM_STATUS_LABELS.not_found).toBe('Не удалось подобрать')
    expect(ITEM_STATUS_LABELS.replacement).toBe('Предложена замена')
    expect(ITEM_STATUS_LABELS.removed_by_manager).toBe(
      'Удалено сотрудником (по согласованию)',
    )
    expect(ORDER_STATUS_LABELS.approval).toBe('Ожидает согласования')
    expect(ORDER_STATUS_LABELS.invoice_forming).toBe('Формирование счёта')
    expect(ORDER_STATUS_LABELS.closed).toBe('Закрыта')
    expect(ORDER_STATUS_LABELS.cancelled).toBe('Отменена')
  })

  it('различает удалённые и проблемные позиции', () => {
    expect(isDeleted({ status: 'removed_by_client' })).toBe(true)
    expect(isDeleted({ status: 'removed_by_manager' })).toBe(true)
    expect(isDeleted({ status: 'matched' })).toBe(false)

    expect(requiresCustomerAction('not_found')).toBe(true)
    expect(requiresCustomerAction('replacement')).toBe(true)
    expect(requiresCustomerAction('sourcing')).toBe(false)

    expect(isQuantityEditable('sourcing')).toBe(true)
    expect(isQuantityEditable('not_found')).toBe(true)
    expect(isQuantityEditable('replacement')).toBe(false)
    expect(isQuantityEditable('matched')).toBe(false)
  })

  it('сокращает срок отгрузки для колонки таблицы', () => {
    expect(formatShippingEta('2-3 рабочих дня после оплаты')).toBe('2–3 р. дня')
    expect(formatShippingEta('2–3 рабочих дня после оплаты')).toBe('2–3 р. дня')
    expect(formatShippingEta('5-7 рабочих дней после оплаты')).toBe('5–7 р. дней')
    expect(formatShippingEta(null)).toBeNull()
    expect(formatShippingEta('уточняется')).toBe('уточняется')
  })

  it('редактировать заявку можно только до выставления счёта', () => {
    expect(isEditableOrderStatus('new')).toBe(true)
    expect(isEditableOrderStatus('in_progress')).toBe(true)
    expect(isEditableOrderStatus('approval')).toBe(true)
    expect(isEditableOrderStatus('invoice_forming')).toBe(true)
    expect(isEditableOrderStatus('invoice_issued')).toBe(false)
    expect(isEditableOrderStatus('paid')).toBe(false)
    expect(isEditableOrderStatus('shipped')).toBe(false)
    expect(isEditableOrderStatus('closed')).toBe(false)
    expect(isEditableOrderStatus('cancelled')).toBe(false)
  })
})

describe('статус заявки выводится из позиций и флагов', () => {
  const expected: Record<Parameters<typeof getFixtureModel>[0], string> = {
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

  it.each(Object.entries(expected))('фикстура %s → %s', (id, status) => {
    const fixture = getFixtureModel(id as Parameters<typeof getFixtureModel>[0])
    expect(deriveOrderStatus(fixture.items, fixture.flags)).toBe(status)
  })

  it('пока подбор не начат, заявка «Новая», после начала — «В работе»', () => {
    const fixture = model('in_progress')

    expect(deriveOrderStatus(fixture.items, { ...fixture.flags, started: false })).toBe('new')
    expect(deriveOrderStatus(fixture.items, { ...fixture.flags, started: true })).toBe(
      'in_progress',
    )
  })

  it('«Не удалось подобрать» важнее флага «В работе»', () => {
    const fixture = model('approval_failed')
    expect(fixture.flags.started).toBe(true)
    expect(deriveOrderStatus(fixture.items, fixture.flags)).toBe('approval')
  })

  it('если удалены все позиции, заявка отменяется', () => {
    const fixture = model('in_progress')
    const items = fixture.items.map((entry) => ({ ...entry, status: 'removed_by_client' as const }))
    expect(deriveOrderStatus(items, fixture.flags)).toBe('cancelled')
    expect(deriveOrderStatus([], fixture.flags)).toBe('cancelled')
  })

  it('выставленный счёт и терминальные флаги важнее состава позиций', () => {
    const fixture = model('invoice_issued')
    const removed = fixture.items.map((entry) => ({
      ...entry,
      status: 'removed_by_client' as const,
    }))

    expect(deriveOrderStatus(removed, fixture.flags)).toBe('invoice_issued')
    expect(deriveOrderStatus(removed, { ...fixture.flags, paid: true })).toBe('paid')
    expect(
      deriveOrderStatus(removed, { ...fixture.flags, paid: true, shipped: true }),
    ).toBe('shipped')
    expect(
      deriveOrderStatus(removed, { ...fixture.flags, paid: true, shipped: true, closed: true }),
    ).toBe('closed')
  })
})

describe('условие формирования счёта и суммы', () => {
  it('счёт не блокируют только «Не удалось подобрать» и удалённые позиции', () => {
    expect(canFormInvoice(model('new').items)).toBe(false)
    expect(canFormInvoice(model('in_progress').items)).toBe(false)
    expect(canFormInvoice(model('approval_replacement').items)).toBe(false)
    expect(canFormInvoice(model('approval_failed').items)).toBe(true)
    expect(canFormInvoice(model('invoice_forming').items)).toBe(true)
    expect(canFormInvoice(model('cancelled').items)).toBe(false)
  })

  it('в итог входят только позиции «Подобрано»', () => {
    const sums: Record<Parameters<typeof getFixtureModel>[0], number> = {
      new: 0,
      in_progress: 13178600,
      approval_failed: 13178600,
      approval_replacement: 13178600,
      invoice_forming: 13178600,
      invoice_issued: 13178600,
      paid: 13178600,
      shipped: 13178600,
      closed: 13178600,
      cancelled: 0,
    }

    for (const [id, expected] of Object.entries(sums)) {
      const fixture = getFixtureModel(id as Parameters<typeof getFixtureModel>[0])
      expect(sumMatchedTotals(fixture.items)).toBe(expected)
    }
  })

  it('сумма не зависит от того, что позиция предложена или удалена', () => {
    const replacement = model('approval_replacement')
    expect(item(replacement.items, 10).status).toBe('replacement')
    expect(item(replacement.items, 10).lineTotalKopecks).toBe(249000)
    expect(sumMatchedTotals(replacement.items)).toBe(13178600)
    expect(countMatched(replacement.items)).toBe(9)
  })
})

describe('действие «Принять изменение»', () => {
  it('принятая замена становится «Подобрано» и входит в итог: 134 276,00 ₽', () => {
    const before = model('approval_replacement')
    const after = applyAction(before, { type: 'accept_replacement', itemId: 10 })
    const accepted = item(after.items, 10)

    expect(accepted.status).toBe('matched')
    expect(accepted.quantity).toBe(2)
    expect(accepted.requestedQuantity).toBe(4)
    expect(accepted.unitPriceKopecks).toBe(124500)
    expect(accepted.lineTotalKopecks).toBe(249000)
    expect(sumMatchedTotals(after.items)).toBe(13427600)
    expect(countMatched(after.items)).toBe(10)
    expect(deriveOrderStatus(after.items, after.flags)).toBe('invoice_forming')
    expect(canFormInvoice(after.items)).toBe(true)
    expect(after.flags.approvalRequired).toBe(true)

    // Исходная модель не мутирована.
    expect(item(before.items, 10).status).toBe('replacement')
    expect(sumMatchedTotals(before.items)).toBe(13178600)
  })

  it('повторное принятие и принятие не-замены ничего не меняют', () => {
    const before = model('approval_replacement')
    const once = applyAction(before, { type: 'accept_replacement', itemId: 10 })

    expect(applyAction(once, { type: 'accept_replacement', itemId: 10 })).toBe(once)
    expect(applyAction(before, { type: 'accept_replacement', itemId: 1 })).toBe(before)
    expect(applyAction(before, { type: 'accept_replacement', itemId: 999 })).toBe(before)
  })

  it('после выставления счёта замена не принимается', () => {
    const issued = model('invoice_issued')
    expect(applyAction(issued, { type: 'accept_replacement', itemId: 10 })).toBe(issued)
  })
})

describe('действие «Удалить»', () => {
  it('подобранная позиция удаляется покупателем и выходит из итога', () => {
    const before = model('in_progress')
    const after = applyAction(before, { type: 'delete_item', itemId: 1 })
    const removed = item(after.items, 1)

    expect(removed.status).toBe('removed_by_client')
    expect(removed.unitPriceKopecks).toBe(203800)
    expect(sumMatchedTotals(after.items)).toBe(13178600 - 1630400)
    expect(deriveOrderStatus(after.items, after.flags)).toBe('in_progress')
    expect(sumMatchedTotals(before.items)).toBe(13178600)
  })

  it('удаление проблемной позиции закрывает согласование и переводит к формированию счёта', () => {
    const failed = model('approval_failed')
    const afterFailed = applyAction(failed, { type: 'delete_item', itemId: 10 })
    expect(item(afterFailed.items, 10).status).toBe('removed_by_client')
    expect(deriveOrderStatus(afterFailed.items, afterFailed.flags)).toBe('invoice_forming')
    expect(sumMatchedTotals(afterFailed.items)).toBe(13178600)
    expect(canFormInvoice(afterFailed.items)).toBe(true)

    const replacement = model('approval_replacement')
    const afterReplacement = applyAction(replacement, { type: 'delete_item', itemId: 10 })
    expect(item(afterReplacement.items, 10).status).toBe('removed_by_client')
    expect(deriveOrderStatus(afterReplacement.items, afterReplacement.flags)).toBe(
      'invoice_forming',
    )
    expect(sumMatchedTotals(afterReplacement.items)).toBe(13178600)
    expect(afterReplacement.flags.approvalRequired).toBe(true)
  })

  it('удаление всех позиций в «Новой» отменяет заявку', () => {
    const before = model('new')
    let current = before

    for (const entry of before.items) {
      current = applyAction(current, { type: 'delete_item', itemId: entry.id })
    }

    expect(current.items.every((entry) => entry.status === 'removed_by_client')).toBe(true)
    expect(deriveOrderStatus(current.items, current.flags)).toBe('cancelled')
    expect(sumMatchedTotals(current.items)).toBe(0)
    expect(canFormInvoice(current.items)).toBe(false)
  })

  it('в «Формировании счёта» можно удалить все оставшиеся подобранные позиции', () => {
    let current = model('invoice_forming')

    for (let id = 1; id <= 8; id += 1) {
      current = applyAction(current, { type: 'delete_item', itemId: id })
      expect(deriveOrderStatus(current.items, current.flags)).toBe('invoice_forming')
    }

    current = applyAction(current, { type: 'delete_item', itemId: 9 })

    expect(deriveOrderStatus(current.items, current.flags)).toBe('cancelled')
    expect(item(current.items, 10).status).toBe('removed_by_manager')
    expect(current.items.filter((entry) => entry.status === 'removed_by_client')).toHaveLength(9)
    expect(sumMatchedTotals(current.items)).toBe(0)
  })

  it('уже удалённую позицию и позиции после выставления счёта удалить нельзя', () => {
    const failed = model('approval_failed')
    const deleted = applyAction(failed, { type: 'delete_item', itemId: 10 })
    expect(applyAction(deleted, { type: 'delete_item', itemId: 10 })).toBe(deleted)

    const cancelled = model('cancelled')
    expect(applyAction(cancelled, { type: 'delete_item', itemId: 1 })).toBe(cancelled)

    for (const id of ['invoice_issued', 'paid', 'shipped', 'closed'] as const) {
      const fixture = model(id)
      expect(applyAction(fixture, { type: 'delete_item', itemId: 1 })).toBe(fixture)
    }
  })
})

describe('изменение количества', () => {
  it('«Не удалось подобрать» с новым количеством возвращается в подбор, заявка — «В работе»', () => {
    const before = model('approval_failed')
    const after = applyAction(before, { type: 'change_quantity', itemId: 10, quantity: 6 })
    const changed = item(after.items, 10)

    expect(changed.status).toBe('sourcing')
    expect(changed.quantity).toBe(6)
    expect(changed.requestedQuantity).toBe(4)
    expect(changed.unitPriceKopecks).toBeNull()
    expect(changed.lineTotalKopecks).toBeNull()
    expect(deriveOrderStatus(after.items, after.flags)).toBe('in_progress')
    expect(sumMatchedTotals(after.items)).toBe(13178600)
    expect(canFormInvoice(after.items)).toBe(false)
    expect(after.flags.approvalRequired).toBe(true)
  })

  it('у подбираемой позиции количество меняется, статус заявки не меняется', () => {
    const working = model('in_progress')
    const after = applyAction(working, { type: 'change_quantity', itemId: 10, quantity: 3 })

    expect(item(after.items, 10).quantity).toBe(3)
    expect(item(after.items, 10).status).toBe('sourcing')
    expect(deriveOrderStatus(after.items, after.flags)).toBe('in_progress')
    expect(sumMatchedTotals(after.items)).toBe(13178600)

    const fresh = model('new')
    const freshAfter = applyAction(fresh, { type: 'change_quantity', itemId: 10, quantity: 5 })
    expect(item(freshAfter.items, 10).quantity).toBe(5)
    expect(deriveOrderStatus(freshAfter.items, freshAfter.flags)).toBe('new')
  })

  it('нельзя сохранить дробное, нулевое или отрицательное количество', () => {
    const before = model('in_progress')

    for (const quantity of [0, -1, 1.5, Number.NaN]) {
      expect(applyAction(before, { type: 'change_quantity', itemId: 10, quantity })).toBe(before)
    }
  })

  it('количество подобранной, предложенной и удалённой позиции не меняется', () => {
    const plusOne = (source: OrderModel, itemId: number) =>
      applyAction(source, { type: 'change_quantity', itemId, quantity: 99 })

    const working = model('in_progress')
    expect(plusOne(working, 1)).toBe(working)

    const replacement = model('approval_replacement')
    expect(plusOne(replacement, 10)).toBe(replacement)

    const forming = model('invoice_forming')
    expect(plusOne(forming, 10)).toBe(forming)
    expect(plusOne(forming, 1)).toBe(forming)

    const issued = model('invoice_issued')
    expect(plusOne(issued, 10)).toBe(issued)
    expect(plusOne(working, 999)).toBe(working)
  })
})

describe('пояснение изменения под статусом', () => {
  it('для предложенной замены показывает и замену, и количество', () => {
    const replacement = model('approval_replacement')
    expect(describeItemChange(item(replacement.items, 10))).toBe(
      'замена товара · количество 4 → 2 шт.',
    )
  })

  it('после принятия остаётся пояснение об изменённом количестве', () => {
    const accepted = applyAction(model('approval_replacement'), {
      type: 'accept_replacement',
      itemId: 10,
    })
    expect(describeItemChange(item(accepted.items, 10))).toBe('количество 4 → 2 шт.')
  })

  it('у обычных и ещё не подобранных позиций пояснения нет', () => {
    const working = model('in_progress')
    expect(describeItemChange(item(working.items, 1))).toBeNull()
    expect(describeItemChange(item(working.items, 10))).toBeNull()
  })

  it('после изменения количества в подборе появляется пояснение', () => {
    const changed = applyAction(model('in_progress'), {
      type: 'change_quantity',
      itemId: 10,
      quantity: 6,
    })
    expect(describeItemChange(item(changed.items, 10))).toBe('количество 4 → 6 шт.')
  })
})
