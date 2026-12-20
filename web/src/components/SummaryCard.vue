<script setup lang="ts">
import { formatRub } from '../domain/money'
import { invoiceFileName, invoiceHref } from '../domain/invoice'
import type { PricingView } from '../domain/pricing'
import type { StateView } from '../domain/states'

const props = defineProps<{ view: StateView; pricing: PricingView | null }>()

const pendingCount = props.pricing ? props.pricing.totalCount - props.pricing.matchedCount : 0
</script>

<template>
  <section class="card summary" aria-labelledby="summary-title">
    <h2 id="summary-title" class="summary__heading">Итог</h2>

    <template v-if="pricing">
      <p class="summary__label">{{ pricing.label }}</p>
      <p class="summary__total">{{ formatRub(pricing.totalKopecks) }}</p>
      <p class="summary__count">
        {{ pricing.matchedCount }} из {{ pricing.totalCount }} позиций<template v-if="pendingCount > 0">
          · {{ pendingCount }} не входит в счёт</template
        >
      </p>
      <p class="summary__note">{{ pricing.note }}</p>
    </template>
    <p v-else class="summary__empty">{{ view.totalNote }}</p>

    <a
      v-if="view.invoice.available"
      class="btn btn--primary btn--block"
      :href="invoiceHref"
      :download="invoiceFileName"
    >
      Скачать счёт PDF
    </a>
    <div v-else class="btn btn--muted btn--block" aria-disabled="true">Счёт ещё не готов</div>
    <p v-if="!view.invoice.available" class="summary__reason">{{ view.invoice.unavailableReason }}</p>

    <dl class="facts">
      <div class="facts__row">
        <dt>Оплата</dt>
        <dd>{{ view.payment.label }}</dd>
      </div>
      <div class="facts__row">
        <dt>Отгрузка</dt>
        <dd>{{ view.shipping }}</dd>
      </div>
    </dl>

    <p class="summary__fine">Без отдельного начисления НДС</p>
  </section>
</template>
