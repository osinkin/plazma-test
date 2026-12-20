<?php

declare(strict_types=1);

namespace App\Domain;

use App\Enum\OrderStatus;

/**
 * Разрешённые переходы статуса обработки.
 * Оплата сюда не входит: она меняет только PaymentStatus у счёта,
 * а в OrderStatus отражается фактом перехода invoice_issued → paid
 * после подтверждения платежа.
 */
final class StatusTransitions
{
    private const ALLOWED = [
        OrderStatus::Received->value => [OrderStatus::Sourcing, OrderStatus::Cancelled],
        OrderStatus::Sourcing->value => [OrderStatus::InvoiceIssued, OrderStatus::Cancelled],
        OrderStatus::InvoiceIssued->value => [OrderStatus::Paid, OrderStatus::Cancelled],
        OrderStatus::Paid->value => [OrderStatus::Shipped],
        OrderStatus::Shipped->value => [],
        OrderStatus::Cancelled->value => [],
    ];

    public static function canMove(OrderStatus $from, OrderStatus $to): bool
    {
        return in_array($to, self::ALLOWED[$from->value], true);
    }

    /**
     * Счёт можно выставить, как только подобрана хотя бы одна позиция:
     * остальные могут ещё находиться в подборе или на уточнении.
     *
     * @return list<OrderStatus>
     */
    public static function targets(OrderStatus $from): array
    {
        return self::ALLOWED[$from->value];
    }
}
