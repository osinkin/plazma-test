<?php

declare(strict_types=1);

namespace App\Enum;

/**
 * Статус заявки. Не выставляется кнопкой, а выводится из состава позиций
 * и служебных флагов (см. App\Domain\StatusTransitions::derive()).
 *
 * new             → заявка создана, подбор ещё не начат
 * in_progress     → подбор начат, часть позиций ещё «Подбирается»
 * approval        → есть позиции, требующие решения покупателя
 *                   («Не удалось подобрать» или «Предложена замена»)
 * invoice_forming → подбор завершён, менеджер проверяет заявку и формирует счёт
 * invoice_issued  → счёт выставлен, ждём оплату
 * paid            → оплата получена, готовим отгрузку
 * shipped         → заказ передан в доставку
 * closed          → заявка закрыта после отгрузки
 * cancelled       → все позиции удалены, заявка отменена
 */
enum OrderStatus: string
{
    case New = 'new';
    case InProgress = 'in_progress';
    case Approval = 'approval';
    case InvoiceForming = 'invoice_forming';
    case InvoiceIssued = 'invoice_issued';
    case Paid = 'paid';
    case Shipped = 'shipped';
    case Closed = 'closed';
    case Cancelled = 'cancelled';
}
