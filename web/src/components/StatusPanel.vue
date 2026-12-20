<script setup lang="ts">
import Stepper from './Stepper.vue'
import type { StateView } from '../domain/states'
import { statusClass } from '../domain/workflow'

defineProps<{ view: StateView }>()
</script>

<template>
  <section class="card status" aria-labelledby="status-title">
    <div class="status__top">
      <div class="status__text">
        <p class="status__eyebrow">Статус заявки</p>
        <h2 id="status-title" class="status__headline">{{ view.headline }}</h2>
        <p class="status__summary">{{ view.summary }}</p>
      </div>
      <div class="status__badges">
        <span class="statusname" :class="`statusname--${statusClass(view.orderStatus)}`">
          {{ view.statusName }}
        </span>
        <span v-if="view.payment" class="paybadge" :class="`paybadge--${view.payment.tone}`">
          {{ view.payment.label }}
        </span>
      </div>
    </div>

    <Stepper :stages="view.stages" :cancelled="view.orderStatus === 'cancelled'" />

    <div v-if="view.action" class="action" :class="`action--${view.action.tone}`">
      <p class="action__title">{{ view.action.title }}</p>
      <p class="action__desc">{{ view.action.text }}</p>
    </div>
    <p v-else-if="view.idleNote" class="status__idle">{{ view.idleNote }}</p>
  </section>
</template>
