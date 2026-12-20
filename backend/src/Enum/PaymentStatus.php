<?php

declare(strict_types=1);

namespace App\Enum;

use App\Entity\Invoice;

/**
 * Статус оплаты — отдельная ось от OrderStatus.
 * Счёт выставляется после завершения подбора, но оплата остаётся отдельным
 * фактом: счёт может быть выставлен и ещё не оплачен, а оплата приходит
 * только после подтверждения банковской выписки.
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
