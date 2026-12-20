<?php

declare(strict_types=1);

namespace App\Domain;

use App\Enum\ItemStatus;
use App\Enum\OrderStatus;

/**
 * Правила статусов заявки.
 *
 * Статус заявки — не отдельная кнопка, а вывод из состава позиций и флагов.
 * Действия покупателя меняют позиции, а статус пересчитывается.
 */
final class StatusTransitions
{
    /** Статусы, в которых покупатель ещё может менять состав заявки. */
    private const EDITABLE = [
        OrderStatus::New,
        OrderStatus::InProgress,
        OrderStatus::Approval,
        OrderStatus::InvoiceForming,
    ];

    /**
     * Приоритет флагов важнее состава позиций: после выставления счёта
     * состав заморожен, поэтому терминальные статусы не зависят от позиций.
     *
     * @param list<ItemStatus> $itemStatuses
     */
    public static function derive(
        array $itemStatuses,
        bool $sourcingStarted,
        bool $invoiceIssued,
        bool $paid,
        bool $shipped,
        bool $closed,
    ): OrderStatus {
        if ($closed) {
            return OrderStatus::Closed;
        }
        if ($shipped) {
            return OrderStatus::Shipped;
        }
        if ($paid) {
            return OrderStatus::Paid;
        }
        if ($invoiceIssued) {
            return OrderStatus::InvoiceIssued;
        }

        if ($itemStatuses === []) {
            return OrderStatus::Cancelled;
        }

        $allDeleted = true;
        $hasSourcing = false;

        foreach ($itemStatuses as $status) {
            if (!$status->isDeleted()) {
                $allDeleted = false;
            }
            if ($status === ItemStatus::Sourcing) {
                $hasSourcing = true;
            }
            if ($status->requiresCustomerAction()) {
                return OrderStatus::Approval;
            }
        }

        if ($allDeleted) {
            return OrderStatus::Cancelled;
        }
        if ($hasSourcing) {
            return $sourcingStarted ? OrderStatus::InProgress : OrderStatus::New;
        }

        return OrderStatus::InvoiceForming;
    }

    /**
     * Счёт формируется, когда нет позиций «Подбирается» и «Предложена замена»
     * и есть хотя бы одна подобранная позиция. «Не удалось подобрать»
     * и удалённые позиции счёт не блокируют: в него входят только «Подобрано».
     *
     * @param list<ItemStatus> $itemStatuses
     */
    public static function canFormInvoice(array $itemStatuses): bool
    {
        $hasMatched = false;

        foreach ($itemStatuses as $status) {
            if ($status->blocksInvoiceFormation()) {
                return false;
            }
            if ($status === ItemStatus::Matched) {
                $hasMatched = true;
            }
        }

        return $hasMatched;
    }

    /** Пока счёт не выставлен, покупатель может менять состав заявки. */
    public static function buyerCanEdit(OrderStatus $orderStatus): bool
    {
        return in_array($orderStatus, self::EDITABLE, true);
    }

    public static function buyerCanAcceptReplacement(OrderStatus $orderStatus, ItemStatus $itemStatus): bool
    {
        return self::buyerCanEdit($orderStatus) && $itemStatus === ItemStatus::Replacement;
    }

    public static function buyerCanDelete(OrderStatus $orderStatus, ItemStatus $itemStatus): bool
    {
        return self::buyerCanEdit($orderStatus) && !$itemStatus->isDeleted();
    }

    public static function buyerCanChangeQuantity(OrderStatus $orderStatus, ItemStatus $itemStatus): bool
    {
        return self::buyerCanEdit($orderStatus) && $itemStatus->allowsQuantityEdit();
    }

    /** Счёт уже выставлен — дальше только оплата, отгрузка и закрытие. */
    public static function invoiceIssued(OrderStatus $status): bool
    {
        return in_array(
            $status,
            [OrderStatus::InvoiceIssued, OrderStatus::Paid, OrderStatus::Shipped, OrderStatus::Closed],
            true,
        );
    }
}
