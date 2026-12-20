<script setup lang="ts">
import { computed, reactive } from 'vue'
import type { OrderItem } from '../domain/types'
import { formatQuantity, formatRub } from '../domain/money'
import {
  ITEM_STATUS_LABELS,
  describeItemChange,
  formatShippingEta,
  isDeleted,
  isQuantityEditable,
  statusClass,
} from '../domain/workflow'

const props = defineProps<{ items: OrderItem[]; editable: boolean }>()

const emit = defineEmits<{
  (event: 'accept', itemId: number): void
  (event: 'remove', itemId: number): void
  (event: 'change-quantity', itemId: number, quantity: number): void
}>()

/** Введённые, но ещё не сохранённые значения количества. */
const drafts = reactive<Record<number, string>>({})

const matchedCount = computed(() => props.items.filter((item) => item.status === 'matched').length)

function rowClass(item: OrderItem): (string | Record<string, boolean>)[] {
  return [
    `item--${statusClass(item.status)}`,
    {
      'item--deleted': isDeleted(item),
      'item--attention': item.status === 'replacement' || item.status === 'not_found',
    },
  ]
}

function canEditQty(item: OrderItem): boolean {
  return props.editable && isQuantityEditable(item.status)
}

function canAct(item: OrderItem): boolean {
  return props.editable && !isDeleted(item)
}

function draftRaw(item: OrderItem): string {
  return item.id in drafts ? drafts[item.id] : String(item.quantity)
}

function hasDraft(item: OrderItem): boolean {
  return item.id in drafts && drafts[item.id] !== String(item.quantity)
}

function draftQuantity(item: OrderItem): number {
  return Number(drafts[item.id])
}

function draftValid(item: OrderItem): boolean {
  const raw = drafts[item.id]
  if (raw === undefined || raw.trim() === '') return false
  const value = Number(raw)
  return Number.isInteger(value) && value >= 1
}

function onQtyInput(item: OrderItem, event: Event) {
  drafts[item.id] = (event.target as HTMLInputElement).value
}

function resetDraft(item: OrderItem) {
  delete drafts[item.id]
}

function saveQuantity(item: OrderItem) {
  if (!hasDraft(item) || !draftValid(item)) return
  emit('change-quantity', item.id, draftQuantity(item))
  delete drafts[item.id]
}
</script>

<template>
  <section class="card items" aria-labelledby="items-title">
    <div class="items__top">
      <h2 id="items-title" class="items__title">Позиции заявки</h2>
      <p class="items__count">{{ matchedCount }} из {{ items.length }} подобрано</p>
    </div>

    <div class="items__head" aria-hidden="true">
      <span>№</span>
      <span>Запрошено</span>
      <span>Подобрано</span>
      <span class="is-center">Статус</span>
      <span>Отгрузка</span>
      <span class="is-num">Кол-во</span>
      <span class="is-num">Цена</span>
      <span class="is-num">Сумма</span>
      <span class="is-center">Действия</span>
    </div>

    <article v-for="item in items" :key="item.id" class="item" :class="rowClass(item)">
      <div class="item__num num">{{ item.id }}</div>

      <div class="item__requested">
        <p class="item__name item__name--requested">{{ item.clientName }}</p>
      </div>

      <div class="item__offer">
        <template v-if="item.supplierName">
          <p class="item__name item__name--offer">{{ item.supplierName }}</p>
          <p v-if="item.supplierSku" class="item__meta">
            Артикул: <span class="item__sku">{{ item.supplierSku }}</span>
          </p>
        </template>
        <span v-else class="item__dash" aria-label="Товар ещё не подобран">—</span>
      </div>

      <div class="item__status">
        <span class="chip" :class="`chip--${statusClass(item.status)}`">
          {{ ITEM_STATUS_LABELS[item.status] }}
        </span>
        <p
          v-if="describeItemChange(item)"
          class="item__change"
          :class="{
            'item__change--attention':
              item.status === 'replacement' || item.status === 'not_found',
          }"
        >
          {{ describeItemChange(item) }}
        </p>
      </div>

      <div class="item__shipping">
        <span class="cell-label">Отгрузка</span>
        <span v-if="item.shippingEta" class="item__shipping-value">
          {{ formatShippingEta(item.shippingEta) }}
        </span>
        <span v-else class="item__dash" aria-label="Срок отгрузки не рассчитан">—</span>
      </div>

      <div class="item__qty">
        <span class="cell-label">Кол-во</span>
        <div v-if="canEditQty(item)" class="qtyedit">
          <input
            class="qtyedit__input num"
            type="number"
            min="1"
            step="1"
            inputmode="numeric"
            :value="draftRaw(item)"
            :aria-label="`Количество, позиция ${item.id}`"
            :aria-invalid="hasDraft(item) && !draftValid(item)"
            @input="onQtyInput(item, $event)"
            @keydown.enter.prevent="saveQuantity(item)"
            @keydown.esc.prevent="resetDraft(item)"
          />
          <button
            v-if="hasDraft(item)"
            type="button"
            class="btn btn--primary qtyedit__save"
            :disabled="!draftValid(item)"
            @click="saveQuantity(item)"
          >
            Сохранить
          </button>
        </div>
        <span v-else class="item__qty-value num">
          {{ formatQuantity(item.quantity, item.unit) }}
        </span>
      </div>

      <div class="item__price">
        <span class="cell-label">Цена</span>
        <span v-if="item.unitPriceKopecks !== null" class="item__price-value num">
          {{ formatRub(item.unitPriceKopecks) }}
        </span>
        <span v-else class="item__dash" aria-label="Цена не рассчитана">—</span>
      </div>

      <div class="item__sum">
        <span class="cell-label">Сумма</span>
        <template v-if="item.status === 'matched'">
          <span class="item__sum-value num">{{ formatRub(item.lineTotalKopecks ?? 0) }}</span>
        </template>
        <template v-else-if="item.status === 'replacement'">
          <span class="item__sum-value num">{{ formatRub(item.lineTotalKopecks ?? 0) }}</span>
          <span class="item__sum-note">не входит в итог до принятия</span>
        </template>
        <template v-else>
          <span class="item__dash">—</span>
          <span class="item__sum-note">не входит в итог</span>
        </template>
      </div>

      <div class="item__actions" :class="{ 'item__actions--empty': !canAct(item) }">
        <template v-if="canAct(item)">
          <button
            v-if="item.status === 'replacement'"
            type="button"
            class="btn btn--accept"
            @click="emit('accept', item.id)"
          >
            Принять изменение
          </button>
          <button type="button" class="btn btn--remove" @click="emit('remove', item.id)">
            Удалить
          </button>
        </template>
        <span v-else class="item__dash" aria-hidden="true">—</span>
      </div>
    </article>

    <p class="items__foot">
      В итог входят только позиции «Подобрано». «Предложена замена», «Не удалось подобрать» и
      удалённые позиции в сумму не входят. Количество можно менять у позиций «Подбирается» и
      «Не удалось подобрать»; удалять позиции можно, пока счёт не выставлен.
    </p>
  </section>
</template>
