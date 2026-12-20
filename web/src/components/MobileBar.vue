<script setup lang="ts">
import { formatRub } from '../domain/money'
import { invoiceFileName, invoiceHref } from '../domain/invoice'
import type { StateView } from '../domain/states'

defineProps<{ view: StateView }>()
</script>

<template>
  <div class="mobilebar">
    <div class="mobilebar__sum">
      <span class="mobilebar__label">{{ view.totalLabel ?? 'Итог' }}</span>
      <span class="mobilebar__value">
        <template v-if="view.totalKopecks !== null">{{ formatRub(view.totalKopecks) }}</template>
        <template v-else>{{ view.orderStatus === 'cancelled' ? '—' : 'после подбора' }}</template>
      </span>
    </div>
    <a
      v-if="view.invoice.available"
      class="btn btn--primary"
      :href="invoiceHref"
      :download="invoiceFileName"
    >
      Скачать счёт
    </a>
    <span v-else class="btn btn--muted" aria-disabled="true">Счёт не готов</span>
  </div>
</template>
