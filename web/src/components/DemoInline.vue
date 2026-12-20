<script setup lang="ts">
import { getStateView, type StateId } from '../domain/states'

defineProps<{ modelValue: StateId; states: StateId[] }>()
const emit = defineEmits<{ (event: 'update:modelValue', value: StateId): void }>()
</script>

<template>
  <div class="demo-inline" role="group" aria-label="Демонстрация состояний прототипа">
    <span class="demo-inline__label">Прототип · состояния</span>
    <div class="demo-inline__list">
      <button
        v-for="id in states"
        :key="id"
        type="button"
        class="demo-inline__btn"
        :class="{ 'demo-inline__btn--active': id === modelValue }"
        :aria-pressed="id === modelValue"
        @click="emit('update:modelValue', id)"
      >
        {{ getStateView(id).label }}
      </button>
    </div>
  </div>
</template>
