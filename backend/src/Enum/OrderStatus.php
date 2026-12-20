<?php

declare(strict_types=1);

namespace App\Enum;

/**
 * Статус обработки заявки — внутренняя шкала поставщика.
 * Покупателю соответствует «Статусу обработки» из GLOSSARY.md.
 *
 * received  → заявка зарегистрирована
 * sourcing  → идёт подбор позиций (включая уточнения с покупателем)
 * invoice_issued → счёт выставлен, ждём оплату
 * paid      → оплата получена, готовим отгрузку
 * shipped   → заказ передан в доставку
 * cancelled → заявка закрыта без исполнения
 */
enum OrderStatus: string
{
    case Received = 'received';
    case Sourcing = 'sourcing';
    case InvoiceIssued = 'invoice_issued';
    case Paid = 'paid';
    case Shipped = 'shipped';
    case Cancelled = 'cancelled';
}
