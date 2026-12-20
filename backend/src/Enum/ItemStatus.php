<?php

declare(strict_types=1);

namespace App\Enum;

/**
 * Состояние позиции заявки.
 * needs_clarification — требует действия покупателя (например, подтвердить количество).
 */
enum ItemStatus: string
{
    case Pending = 'pending';
    case Matched = 'matched';
    case NeedsClarification = 'needs_clarification';
    case Declined = 'declined';
}
