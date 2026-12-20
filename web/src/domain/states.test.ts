import { describe, expect, it } from 'vitest'
import { DEFAULT_STATE, getStateView, isStateId, STATE_IDS, type StateId } from './states'

const EXPECTED_ACTIVE_STAGE: Record<StateId, number> = {
  received: 0,
  sourcing: 1,
  clarify: 1,
  invoice_ready: 2,
  paid: 3,
  shipped: 4,
}

describe('состояния заявки', () => {
  it('по умолчанию открывается состояние со счётом', () => {
    expect(DEFAULT_STATE).toBe('invoice_ready')
  })

  it('узнаёт только известные состояния', () => {
    expect(isStateId('paid')).toBe(true)
    expect(isStateId('cancelled')).toBe(false)
    expect(isStateId('')).toBe(false)
  })

  it.each(STATE_IDS)('%s: ровно один активный этап, пройденные — до него', (id) => {
    const { stages } = getStateView(id)
    const activeIndex = stages.findIndex((stage) => stage.active)

    expect(stages).toHaveLength(5)
    expect(activeIndex).toBe(EXPECTED_ACTIVE_STAGE[id])
    expect(stages.filter((stage) => stage.active)).toHaveLength(1)
    expect(stages.filter((stage) => stage.done)).toHaveLength(activeIndex)
  })

  it('счёт доступен только после его выставления', () => {
    const available = STATE_IDS.filter((id) => getStateView(id).invoice.available)

    expect(available).toEqual(['invoice_ready', 'paid', 'shipped'])

    for (const id of STATE_IDS) {
      const view = getStateView(id)
      expect(Boolean(view.invoice.unavailableReason)).toBe(!view.invoice.available)
    }
  })

  it('статус оплаты отделён от статуса обработки', () => {
    expect(getStateView('received').payment.tone).toBe('none')
    expect(getStateView('sourcing').payment.tone).toBe('none')
    expect(getStateView('invoice_ready').payment.tone).toBe('awaiting')
    expect(getStateView('paid').payment.tone).toBe('paid')
    expect(getStateView('shipped').payment.tone).toBe('paid')
  })

  it('требует действия только в ожидании оплаты и при уточнении', () => {
    const withAction = STATE_IDS.filter((id) => getStateView(id).action !== null)

    expect(withAction).toEqual(['clarify', 'invoice_ready'])
    expect(getStateView('invoice_ready').action?.kind).toBe('invoice')
    expect(getStateView('clarify').action?.kind).toBe('clarify')
  })

  it('без действия покупателю объясняют, что от него ничего не требуется', () => {
    for (const id of STATE_IDS) {
      const view = getStateView(id)
      expect(Boolean(view.action) || Boolean(view.idleNote)).toBe(true)
    }
  })

  it('уточнение относится к конкретной позиции', () => {
    expect(getStateView('clarify').clarifyItemId).toBe(10)
    expect(getStateView('invoice_ready').clarifyItemId).toBeNull()
  })

  it('пока заявка не обработана, показываем только запрос покупателя', () => {
    expect(getStateView('received').itemsMode).toBe('requested')
    expect(getStateView('received').totalLabel).toBeNull()

    for (const id of ['sourcing', 'clarify', 'invoice_ready', 'paid', 'shipped'] as StateId[]) {
      expect(getStateView(id).itemsMode).toBe('matched')
      expect(getStateView(id).totalLabel).not.toBeNull()
    }
  })

  it('оплаченные состояния не требуют оплаты повторно', () => {
    for (const id of ['paid', 'shipped'] as StateId[]) {
      expect(getStateView(id).payment.tone).toBe('paid')
      expect(getStateView(id).action).toBeNull()
    }
  })
})
