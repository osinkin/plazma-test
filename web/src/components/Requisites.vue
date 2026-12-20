<script setup lang="ts">
import { order } from '../domain/order'
import { invoiceFileName, invoiceHref, supplier } from '../domain/invoice'

defineProps<{ invoiceAvailable: boolean }>()
</script>

<template>
  <section class="requisites" aria-labelledby="requisites-title">
    <h2 id="requisites-title" class="requisites__title">Реквизиты и документ</h2>

    <div class="requisites__grid">
      <article class="card req">
        <h3 class="req__title">Покупатель и плательщик</h3>
        <dl class="req__list">
          <div class="req__row">
            <dt>Организация</dt>
            <dd>{{ order.payer.name }}</dd>
          </div>
          <div class="req__row">
            <dt>ИНН</dt>
            <dd class="num">{{ order.payer.inn }}</dd>
          </div>
          <div class="req__row">
            <dt>КПП</dt>
            <dd class="num">{{ order.payer.kpp }}</dd>
          </div>
          <div class="req__row">
            <dt>Адрес</dt>
            <dd>{{ order.payer.address }}</dd>
          </div>
          <div class="req__row">
            <dt>Email</dt>
            <dd>{{ order.payer.email }}</dd>
          </div>
        </dl>
        <p class="req__note">{{ order.payer.note }}</p>
      </article>

      <article class="card req">
        <h3 class="req__title">Поставщик</h3>
        <dl class="req__list">
          <div class="req__row">
            <dt>Организация</dt>
            <dd>{{ supplier.name }}</dd>
          </div>
        </dl>
        <p class="req__note">{{ supplier.note }}</p>
      </article>

      <article class="card req">
        <h3 class="req__title">Счёт</h3>
        <template v-if="invoiceAvailable">
          <dl class="req__list">
            <div class="req__row">
              <dt>Номер</dt>
              <dd class="num">{{ order.invoice.number }}</dd>
            </div>
            <div class="req__row">
              <dt>Заявка</dt>
              <dd class="num">№ {{ order.number }}</dd>
            </div>
            <div class="req__row">
              <dt>Файл</dt>
              <dd>
                <a :href="invoiceHref" :download="invoiceFileName">{{ invoiceFileName }}</a>
              </dd>
            </div>
          </dl>
          <p class="req__note">{{ order.invoice.note }}</p>
        </template>
        <p v-else class="req__empty">
          Счёт ещё не выставлен. Он появится здесь, когда менеджер закончит подбор и сформирует
          документ.
        </p>
      </article>
    </div>
  </section>
</template>
