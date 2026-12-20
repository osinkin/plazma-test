# Серверная часть: каркас и архитектура

Это **не** работающее приложение и не то, что опубликовано в демо. Здесь лежит модель
предметной области и контракт, по которому бэкенд можно собрать на Symfony + EasyAdmin,
если прототип пойдёт в работу. Код в `src/` проверяется `php -l`, но не запускается: для
запуска нужен скелет Symfony 7.2, Doctrine ORM и EasyAdmin 4.

Почему бэкенд не задеплоен — в [ADR 0001](../docs/adr/0001-static-vue-with-documented-backend.md).
Термины — в [GLOSSARY.md](../GLOSSARY.md).

## 1. Модель данных

```mermaid
erDiagram
    BUYER ||--o{ CUSTOMER_ORDER : "подаёт (buyer)"
    BUYER ||--o{ CUSTOMER_ORDER : "платит (payer)"
    CUSTOMER_ORDER ||--|{ ORDER_ITEM : содержит
    CUSTOMER_ORDER ||--o{ INVOICE : "имеет счета"
    INVOICE }o--o{ ORDER_ITEM : "включает подобранные"
    INVOICE ||--o| PAYMENT : "оплачен"

    BUYER {
        int id
        string name
        string inn
        string kpp
        string address
        string email
    }
    CUSTOMER_ORDER {
        int id
        string number "853933"
        OrderStatus status
        string currency "RUB"
        datetime createdAt
        datetime paymentDeadline
        datetime shippedAt
    }
    ORDER_ITEM {
        int id
        string clientName "как назвал покупатель"
        string supplierName "товар поставщика, null пока не подобран"
        string supplierSku
        int quantity
        string unit
        int unitPriceKopecks "null пока не подобран"
        int lineTotalKopecks
        int shippingEtaMinDays
        int shippingEtaMaxDays
        ItemStatus status
    }
    INVOICE {
        int id
        string number
        int totalKopecks
        datetime issuedAt
        string fileKey "закрытый путь к PDF"
    }
    PAYMENT {
        int id
        int amountKopecks
        datetime receivedAt
        string bankReference "уникальный, идемпотентность"
    }
```

Ключевые правила модели:

- **Деньги — только целые копейки.** `unitPriceKopecks`, `lineTotalKopecks`,
  `totalKopecks`, `amountKopecks`. Форматирование — забота представления.
- **Позиция хранит и запрос, и предложение.** `clientName` не меняется никогда;
  `supplierName` и цены появляются при подборе. Это позволяет показать связь
  «вы просили → мы подобрали» и после перевыставления счёта.
- **Счёт — снимок, а не представление.** `invoice_item` фиксирует, какие позиции
  вошли в счёт. Неподобранная позиция в счёт не входит и не считается как 0 ₽.
  Перевыставление создаёт **новый** `Invoice` (новый номер), старый остаётся
  скачиваемым: покупатель уже мог его сохранить.
- **Оплата — отдельная сущность.** `Payment` появляется только по факту
  подтверждённой оплаты (банковская выписка/сверка), а не по нажатию покупателя.
- **Покупатель и плательщик — две ссылки** на `Buyer`; в учебных данных это один
  и тот же объект.

## 2. Статусы и переходы

Статус обработки (`OrderStatus`) и статус оплаты (`PaymentStatus`) — две независимые оси.

| `OrderStatus` | Что происходит | Что видит покупатель |
|---|---|---|
| `received` | заявка зарегистрирована | «Заявка получена», счёта нет |
| `sourcing` | идёт подбор, возможны уточнения | «Идёт подбор товаров» / «Нужно ваше решение» |
| `invoice_issued` | счёт выставлен хотя бы на одну подобранную позицию | «Счёт готов — ожидает оплаты» |
| `paid` | оплата подтверждена | «Оплата получена», готовим отгрузку |
| `shipped` | заказ передан в доставку | «Заявка отгружена» |
| `cancelled` | заявка закрыта без исполнения | отдельный экран, в прототипе не показан |

```
received ──▶ sourcing ──▶ invoice_issued ──▶ paid ──▶ shipped
    │            │               │
    └────────────┴───────────────┴──▶ cancelled
```

Разрешённые переходы — в `src/Domain/StatusTransitions.php`. Важные следствия:

- `invoice_issued` достижим, как только подобрана **хотя бы одна** позиция.
  Позиции могут оставаться в `pending` / `needs_clarification` — они не входят
  в счёт, и покупатель видит это явно. Именно это состояние — основное в демо:
  9 из 10 подобраны, счёт выставлен на 9.
- `paymentDeadline` — обещание, а не факт: после срока заявка не отменяется
  автоматически, а помечается менеджеру как просроченная.
- `PaymentStatus` (`not_issued → awaiting → paid`) живёт на счёте, а не на заявке:
  если позиция 10 подобьётся позже, появится второй счёт со своим статусом.

## 3. Контракт API

Публичная часть (кабинет покупателя):

| Метод | Путь | Назначение |
|---|---|---|
| `GET` | `/api/orders/{number}` | заявка: реквизиты, этапы, позиции, итог, ссылка на счёт, флаг «требуется действие» |
| `GET` | `/api/orders/{number}/invoice` | PDF действующего счёта (`Content-Disposition: attachment`, имя `invoice-{number}.pdf`) |
| `POST` | `/api/orders/{number}/items/{id}/clarification` | ответ покупателя на уточнение: `{ "quantity": 10 }` или `{ "decline": true }` |

Внутренняя часть (только через EasyAdmin / админ-API):

| Действие | Переход |
|---|---|
| Подобрать позицию (товар, цена, срок) | `pending → matched` |
| Запросить уточнение | `pending → needs_clarification` |
| Выставить счёт (выбираются `matched`) | `sourcing → invoice_issued` |
| Подтвердить оплату (выписка/сверка) | `invoice_issued → paid`, создаётся `Payment` |
| Отгрузить | `paid → shipped` |

Ответ `GET /api/orders/{number}` в форме, которую уже потребляет фронтенд:

```json
{
  "number": "853933",
  "status": "invoice_issued",
  "payment": { "status": "awaiting", "deadline": "2026-12-22" },
  "actionRequired": { "kind": "pay_invoice", "invoiceNumber": "DEMO-853933" },
  "totalKopecks": 13178600,
  "matchedCount": 9,
  "totalCount": 10,
  "items": [
    {
      "id": 1,
      "clientName": "Труба НПВХ для наружной канализации SN4 Ду110, 3 м",
      "supplierName": "Труба ПВХ Sinikon DN110×3,2 SN4, 3000 мм",
      "supplierSku": "DEMO-001",
      "quantity": 8, "unit": "шт.",
      "unitPriceKopecks": 203800, "lineTotalKopecks": 1630400,
      "shippingEtaMinDays": 2, "shippingEtaMaxDays": 3,
      "status": "matched"
    },
    {
      "id": 10, "clientName": "Тройник DN160/110 45°",
      "supplierName": null, "supplierSku": null,
      "quantity": 4, "unit": "шт.",
      "unitPriceKopecks": null, "lineTotalKopecks": null,
      "shippingEtaMinDays": null, "shippingEtaMaxDays": null,
      "status": "pending"
    }
  ],
  "invoice": { "number": "DEMO-853933", "url": "/api/orders/853933/invoice" }
}
```

Итог всегда считается сервером по позициям, входящим в действующий счёт, и
никогда не принимается от клиента.

## 4. Доступ

- **Покупатель** не логинится паролем: ссылка из письма содержит подписанный токен
  (`/o/{token}`), сервер проверяет подпись и срок и отдаёт только «свою» заявку.
  Это важно, потому что номер заявки (`853933`) — короткий и предсказуемый;
  без токена перебор номеров открыл бы чужие заявки и счета.
- Токен даёт доступ только к чтению своей заявки и скачиванию её счёта.
- **Менеджер** работает в EasyAdmin за обычной аутентификацией с ролью
  `ROLE_MANAGER`. Покупатель в админку не попадает никогда.
- PDF не лежит в публичном каталоге: файл отдаётся потоком после проверки токена
  (в прототипе он лежит статикой, потому что документ учебный и одинаков для всех).
- Ответы покупательского API кэшируются с `Cache-Control: private, no-store`.

## 5. EasyAdmin: рабочее место менеджера

EasyAdmin — это внутренний инструмент, поэтому в покупательском демо его не видно.
Что в нём должно быть:

- **Заявки** (`Order`): список с фильтрами по `OrderStatus`, `PaymentStatus`,
  «требует действия» и просроченному `paymentDeadline`; карточка с позициями
  (inline-коллекция `OrderItem`: подобрать товар, цену, срок, запросить уточнение).
- **Действия над заявкой**: «Выставить счёт» (доступно при `sourcing` и наличии
  хотя бы одной `matched`-позиции), «Подтвердить оплату», «Отгрузить»,
  «Отменить». Каждое действие проверяет `StatusTransitions::canMove()`.
- **Счета** (`Invoice`): только чтение + скачивание; новые создаются действием
  «Выставить счёт», вручную не редактируются — счёт неизменяем.
- **Оплаты** (`Payment`): создаются подтверждением оплаты; `bankReference` уникален,
  повторное подтверждение той же выписки не создаёт вторую оплату.
- **Покупатели** (`Buyer`): чтение и правка реквизитов.
- Роль `ROLE_ADMIN` дополнительно управляет пользователями админки; менеджерам
  недоступны настройки и удаление счетов.

## 6. Что нужно, чтобы это стало приложением

1. `composer create-project symfony/skeleton backend-app` и перенести `src/`.
2. `composer require doctrine/orm doctrine-bundle easyadmin symfony/uid`.
3. Настроить PostgreSQL, выполнить `php bin/console doctrine:migrations:diff` и `migrate`.
4. Реализовать `GET /api/orders/{number}` и контроллер выдачи PDF с проверкой токена.
5. Сгенерировать CRUD-контроллер EasyAdmin для `Order`, `Invoice`, `Payment`, `Buyer`
   и повесить действия из раздела 5.
6. Подключить почтовый транспорт для ссылок-приглашений и уведомлений о смене статуса.

Оценка объёма: 3–5 рабочих дней на API и админку без учёта интеграции с учётной
системой и банком.
