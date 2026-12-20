import { computed, ref } from 'vue'
import { DEFAULT_STATE, getStateView, isStateId, STATE_IDS, type StateId } from '../domain/states'

function readStateFromUrl(): StateId {
  const fromUrl = new URLSearchParams(window.location.search).get('state')
  return fromUrl && isStateId(fromUrl) ? fromUrl : DEFAULT_STATE
}

/**
 * Единственный источник состояния экрана — параметр ?state=.
 * Pinia и роутер здесь не нужны: экран один, состояний шесть.
 */
export function useOrder() {
  const stateId = ref<StateId>(readStateFromUrl())
  const view = computed(() => getStateView(stateId.value))

  function setState(next: StateId) {
    if (next === stateId.value) return
    stateId.value = next

    const url = new URL(window.location.href)
    url.searchParams.set('state', next)
    window.history.replaceState({}, '', url)
  }

  return { stateId, view, setState, states: STATE_IDS }
}
