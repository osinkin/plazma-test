<script setup lang="ts">
import { computed } from 'vue'
import type { OrderItem } from '../domain/types'
import { formatQuantity, formatRub } from '../domain/money'

const props = defineProps<{ items: OrderItem[]; clarifyItemId: number | null }>()

const matchedCount = computed(() => props.items.filter((item) => item.status === 'matched').length)
const hasPending = computed(() => props.items.some((item) => item.status === 'pending'))

function metaLine(item: OrderItem): string {
  const parts: string[] = []
  if (item.supplierSku) parts.push(`Артикул ${item.supplierSku}`)
  if (item.shippingEta) parts.push(`Отгрузка: ${item.shippingEta}`)
  else if (item.status === 'pending') parts.push('Срок отгрузки станет известен после подбора')
  return parts.join(' · ')
}
</script>

<template>
  <section class="card items" aria-labelledby="items-title">
    <div class="items__top">
      <h2 id="items-title" class="items__title">Позиции заявки</h2>
      <p class="items__count">{{ matchedCount }} из {{ items.length }} подобрано</p>
    </div>

    <div class="items__head" aria-hidden="true">
      <span>Товар</span>
      <span class="num">Кол-во</span>
      <span class="num">Цена</span>
      <span class="num">Сумма</span>
    </div>

    <article
      v-for="item in items"
      :key="item.id"
      class="item"
      :class="{ 'item--pending': item.status === 'pending' }"
    >
      <div class="item__main">
        <div class="item__titleline">
          <h3 class="item__title">{{ item.supplierName ?? item.clientName }}</h3>
          <span v-if="item.status === 'pending'" class="chip">Ожидает подбора</span>
        </div>

        <p v-if="item.supplierName" class="item__request">Вы просили: {{ item.clientName }}</p>

        <p class="item__meta">{{ metaLine(item) }}</p>

        <p v-if="clarifyItemId === item.id" class="item__note">
          Поставщик готов отгрузить от 10 шт. Подтвердите количество или откажитесь от позиции.
        </p>
      </div>

      <div class="item__qty num">{{ formatQuantity(item.quantity, item.unit) }}</div>

      <div class="item__price num">
        <template v-if="item.unitPriceKopecks !== null">{{ formatRub(item.unitPriceKopecks) }}</template>
        <span v-else class="item__dash" aria-label="Цена не рассчитана">—</span>
      </div>

      <div class="item__total num">
        <template v-if="item.lineTotalKopecks !== null">{{ formatRub(item.lineTotalKopecks) }}</template>
        <span v-else class="item__pending-total">в счёт не входит</span>
      </div>
    </article>

    <p v-if="hasPending" class="items__foot">
      Позиции, ожидающие подбора, в счёт и итог не входят: цена и срок появятся, когда менеджер
      подберёт товар.
    </p>
  </section>
</template>
