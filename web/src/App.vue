<script setup lang="ts">
import { computed } from 'vue'
import { useOrder } from './composables/useOrder'
import { order } from './domain/order'
import StatusPanel from './components/StatusPanel.vue'
import SummaryStrip from './components/SummaryStrip.vue'
import ItemsTable from './components/ItemsTable.vue'
import Requisites from './components/Requisites.vue'
import DemoSwitcher from './components/DemoSwitcher.vue'
import DemoInline from './components/DemoInline.vue'
import MobileBar from './components/MobileBar.vue'

const { stateId, model, view, setState, dispatch, resetToken, states } = useOrder()

const items = computed(() => model.value.items)

function acceptReplacement(itemId: number) {
  dispatch({ type: 'accept_replacement', itemId })
}

function removeItem(itemId: number) {
  dispatch({ type: 'delete_item', itemId })
}

function changeQuantity(itemId: number, quantity: number) {
  dispatch({ type: 'change_quantity', itemId, quantity })
}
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
        <p class="page__meta">от {{ view.createdLabel }} · {{ order.payer.name }}</p>
      </div>

      <DemoInline :model-value="stateId" :states="states" @update:model-value="setState" />

      <StatusPanel :view="view" />

      <SummaryStrip v-if="view.orderStatus !== 'cancelled'" :view="view" />

      <ItemsTable
        :key="`${stateId}-${resetToken}`"
        :items="items"
        :editable="view.itemsEditable"
        @accept="acceptReplacement"
        @remove="removeItem"
        @change-quantity="changeQuantity"
      />

      <Requisites
        :invoice-available="view.invoice.available"
        :invoice-reason="view.invoice.unavailableReason"
      />
    </main>

    <footer class="footer">
      <p class="footer__note">
        Учебный прототип. Реквизиты и документы вымышленные, счёт не предназначен для оплаты.
      </p>
      <p class="footer__meta">Заявка № {{ order.number }} · {{ order.payer.name }}</p>
    </footer>

    <MobileBar :view="view" />
    <DemoSwitcher :model-value="stateId" :states="states" @update:model-value="setState" />
  </div>
</template>
