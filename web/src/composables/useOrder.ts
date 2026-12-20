import { computed, ref } from 'vue'
import {
  DEFAULT_STATE,
  getFixtureModel,
  getStateView,
  isStateId,
  STATE_IDS,
  type StateId,
} from '../domain/states'
import { applyAction, type OrderAction } from '../domain/workflow'
import type { OrderModel } from '../domain/types'

function readStateFromUrl(): StateId {
  const fromUrl = new URLSearchParams(window.location.search).get('state')
  return fromUrl && isStateId(fromUrl) ? fromUrl : DEFAULT_STATE
}

/**
 * Состояние экрана: выбранное демо-состояние из ?state= и его рабочая копия.
 * Действия покупателя меняют только копию в памяти; переключение демо-состояния
 * (в том числе повторный клик по активному) сбрасывает её к фикстуре.
 */
export function useOrder() {
  const stateId = ref<StateId>(readStateFromUrl())
  // Момент открытия страницы — дата создания заявки и якорь для всех сроков.
  const now = new Date()
  const model = ref<OrderModel>(getFixtureModel(stateId.value))
  const view = computed(() => getStateView(stateId.value, model.value, now))
  /** Меняется при каждом переключении демо-состояния, чтобы сбросить несохранённые вводы. */
  const resetToken = ref(0)

  function setState(next: StateId) {
    stateId.value = next
    model.value = getFixtureModel(next)
    resetToken.value += 1

    const url = new URL(window.location.href)
    url.searchParams.set('state', next)
    window.history.replaceState({}, '', url)
  }

  function dispatch(action: OrderAction) {
    model.value = applyAction(model.value, action)
  }

  return { stateId, model, view, setState, dispatch, resetToken, states: STATE_IDS }
}
