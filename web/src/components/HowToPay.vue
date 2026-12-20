<script setup lang="ts">
import { order } from '../domain/order'
import { managerMailto } from '../domain/invoice'

defineProps<{ invoiceAvailable: boolean; paid: boolean }>()
</script>

<template>
  <section class="card howto" aria-labelledby="howto-title">
    <template v-if="paid">
      <h2 id="howto-title" class="howto__title">Оплата и документы</h2>
      <p class="howto__done">
        Оплата получена 21 декабря. Счёт {{ order.invoice.number }} остаётся доступен для
        скачивания.
      </p>
    </template>
    <template v-else>
      <h2 id="howto-title" class="howto__title">Как оплатить</h2>
      <ol class="howto__list">
        <li v-if="invoiceAvailable">
          Скачайте счёт — PDF с номером {{ order.invoice.number }}.
        </li>
        <li v-else>Счёт появится здесь, когда менеджер закончит подбор и выставит его.</li>
        <li>Оплатите по реквизитам из документа. В учебном счёте банковских реквизитов нет.</li>
        <li>Статус обновится, когда оплата поступит.</li>
      </ol>
    </template>
    <p class="howto__hint">
      Онлайн-оплата в прототипе не подключена.
      <a :href="managerMailto">Написать менеджеру</a>, если нужна помощь.
    </p>
  </section>
</template>
