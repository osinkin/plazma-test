<script setup lang="ts">
import { computed } from 'vue'
import { useOrder } from './composables/useOrder'
import { asRequestedOnly, countMatched, order, sumLineTotals } from './domain/order'
import type { PricingView } from './domain/pricing'
import StatusPanel from './components/StatusPanel.vue'
import ItemsTable from './components/ItemsTable.vue'
import SummaryCard from './components/SummaryCard.vue'
import HowToPay from './components/HowToPay.vue'
import Requisites from './components/Requisites.vue'
import DemoSwitcher from './components/DemoSwitcher.vue'
import DemoInline from './components/DemoInline.vue'
import MobileBar from './components/MobileBar.vue'

const { stateId, view, setState, states } = useOrder()

const items = computed(() =>
  view.value.itemsMode === 'requested' ? order.items.map(asRequestedOnly) : order.items,
)

const pricing = computed<PricingView | null>(() => {
  const label = view.value.totalLabel
  if (!label) return null

  return {
    totalKopecks: sumLineTotals(items.value),
    matchedCount: countMatched(items.value),
    totalCount: items.value.length,
    label,
    note: view.value.totalNote,
  }
})
</script>

<template>
  <div class="app">
    <header class="topbar">
      <div class="topbar__inner">
        <div class="brand">
          <span class="brand__mark" aria-hidden="true"></span>
          <span class="brand__name">Кабинет покупателя</span>
        </div>
        <span class="badge badge--training">Учебные данные</span>
      </div>
    </header>

    <main class="page">
      <div class="page__head">
        <h1 class="page__title">Заявка № {{ order.number }}</h1>
        <p class="page__meta">от 17 декабря 2026 · {{ order.payer.name }}</p>
      </div>

      <DemoInline :model-value="stateId" :states="states" @update:model-value="setState" />

      <StatusPanel :view="view" />

      <div class="layout">
        <div class="layout__main">
          <ItemsTable :items="items" :clarify-item-id="view.clarifyItemId" />
        </div>

        <aside class="layout__side">
          <SummaryCard :view="view" :pricing="pricing" />
          <HowToPay
            :invoice-available="view.invoice.available"
            :paid="view.payment.tone === 'paid'"
          />
        </aside>
      </div>

      <Requisites :invoice-available="view.invoice.available" />
    </main>

    <footer class="footer">
      <p class="footer__note">
        Учебный прототип. Реквизиты и документы вымышленные, счёт не предназначен для оплаты.
      </p>
      <p class="footer__meta">Заявка № {{ order.number }} · {{ order.payer.name }}</p>
    </footer>

    <MobileBar :view="view" :total-kopecks="pricing?.totalKopecks ?? null" />
    <DemoSwitcher :model-value="stateId" :states="states" @update:model-value="setState" />
  </div>
</template>
