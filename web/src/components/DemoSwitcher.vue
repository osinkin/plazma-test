<script setup lang="ts">
import { ref } from 'vue'
import { getDemoLabel, type StateId } from '../domain/states'

defineProps<{ modelValue: StateId; states: StateId[] }>()
const emit = defineEmits<{ (event: 'update:modelValue', value: StateId): void }>()

const open = ref(false)
</script>

<template>
  <div class="demo" :class="{ 'demo--open': open }">
    <button
      type="button"
      class="demo__toggle"
      :aria-expanded="open"
      @click="open = !open"
    >
      Состояния · {{ getDemoLabel(modelValue) }}
    </button>

    <div class="demo__panel">
      <p class="demo__title">Прототип · демонстрация состояний</p>
      <div class="demo__list">
        <button
          v-for="id in states"
          :key="id"
          type="button"
          class="demo__btn"
          :class="{ 'demo__btn--active': id === modelValue }"
          :aria-pressed="id === modelValue"
          @click="emit('update:modelValue', id)"
        >
          {{ getDemoLabel(id) }}
        </button>
      </div>
    </div>
  </div>
</template>
