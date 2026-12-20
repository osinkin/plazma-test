<script setup lang="ts">
import type { StageView } from '../domain/states'

defineProps<{ stages: StageView[]; cancelled?: boolean }>()
</script>

<template>
  <ol class="stepper" :class="{ 'stepper--cancelled': cancelled }">
    <li
      v-for="stage in stages"
      :key="stage.id"
      class="stepper__item"
      :class="{
        'stepper__item--done': stage.done,
        'stepper__item--active': stage.active,
        'stepper__item--skipped': stage.skipped,
        'stepper__item--danger': stage.danger,
      }"
      :aria-current="stage.active ? 'step' : undefined"
    >
      <span class="stepper__dot" aria-hidden="true"></span>
      <span class="stepper__title">{{ stage.title }}</span>
      <span class="stepper__meta">{{ stage.meta }}</span>
    </li>
  </ol>
</template>
