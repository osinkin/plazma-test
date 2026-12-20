<?php

declare(strict_types=1);

namespace App\Enum;

use App\Entity\Invoice;

/**
 * Статус оплаты — отдельная ось от OrderStatus.
 * Счёт может быть выставлен, пока заявка ещё в подборе,
 * поэтому оплата не выводится из статуса обработки.
 */
enum PaymentStatus: string
{
    case NotIssued = 'not_issued';
    case Awaiting = 'awaiting';
    case Paid = 'paid';

    public static function forInvoice(?Invoice $invoice): self
    {
        if ($invoice === null) {
            return self::NotIssued;
        }

        return $invoice->isPaid() ? self::Paid : self::Awaiting;
    }
}
