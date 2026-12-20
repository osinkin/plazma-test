<script setup lang="ts">
import { formatRub } from '../domain/money'
import { invoiceFileName, invoiceHref } from '../domain/invoice'
import type { StateView } from '../domain/states'

defineProps<{ view: StateView }>()
</script>

<template>
  <section
    class="card summary"
    :class="{ 'summary--no-cta': view.orderStatus === 'cancelled' }"
    aria-label="Сводка по заявке"
  >
    <div class="summary__cell summary__total">
      <template v-if="view.totalKopecks !== null">
        <p class="summary__label">{{ view.totalLabel }}</p>
        <p class="summary__value num">{{ formatRub(view.totalKopecks) }}</p>
        <p class="summary__count">{{ view.progressText }}</p>
        <p class="summary__note">{{ view.totalNote }}</p>
      </template>
      <p v-else class="summary__empty">{{ view.totalNote }}</p>
    </div>

    <dl class="summary__cell summary__facts">
      <div class="summary__fact">
        <dt>Цены и оплата</dt>
        <dd>{{ view.priceValidity }}</dd>
      </div>
      <div class="summary__fact">
        <dt>Отгрузка</dt>
        <dd>{{ view.shipping }}</dd>
      </div>
    </dl>

    <div v-if="view.orderStatus !== 'cancelled'" class="summary__cell summary__cta">
      <a
        v-if="view.invoice.available"
        class="btn btn--primary btn--block"
        :href="invoiceHref"
        :download="invoiceFileName"
      >
        Скачать счёт PDF
      </a>
      <div v-else class="btn btn--muted btn--block" aria-disabled="true">
        Счёт ещё не сформирован
      </div>

      <p v-if="!view.invoice.available" class="summary__reason">{{ view.invoice.unavailableReason }}</p>
    </div>
  </section>
</template>
