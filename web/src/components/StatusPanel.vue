<script setup lang="ts">
import Stepper from './Stepper.vue'
import type { StateView } from '../domain/states'
import { invoiceFileName, invoiceHref, managerMailto } from '../domain/invoice'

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
      <span class="paybadge" :class="`paybadge--${view.payment.tone}`">
        {{ view.payment.label }}
      </span>
    </div>

    <Stepper :stages="view.stages" />

    <div
      v-if="view.action"
      class="action"
      :class="view.action.kind === 'clarify' ? 'action--attention' : 'action--primary'"
    >
      <div class="action__text">
        <p class="action__title">{{ view.action.title }}</p>
        <p class="action__desc">{{ view.action.text }}</p>
      </div>
      <a
        v-if="view.action.kind === 'invoice'"
        class="btn btn--primary"
        :href="invoiceHref"
        :download="invoiceFileName"
      >
        Скачать счёт
      </a>
      <a v-else class="btn" :href="managerMailto">Написать менеджеру</a>
    </div>
    <p v-else-if="view.idleNote" class="status__idle">{{ view.idleNote }}</p>

    <p v-if="view.notice" class="notice" :class="`notice--${view.notice.tone}`">
      {{ view.notice.text }}
    </p>
  </section>
</template>
