<?php

declare(strict_types=1);

namespace App\Enum;

/**
 * Состояние позиции заявки.
 *
 * sourcing          → позиция в подборе; количество можно менять
 * matched           → позиция подобрана и входит в итог и счёт
 * not_found         → подобрать не удалось; ждёт решения покупателя
 *                     (изменить количество или удалить)
 * replacement       → предложена замена или изменённое количество;
 *                     ждёт «Принять изменение» или удаления
 * removed_by_client → удалена покупателем
 * removed_by_manager→ удалена сотрудником по согласованию с покупателем
 */
enum ItemStatus: string
{
    case Sourcing = 'sourcing';
    case Matched = 'matched';
    case NotFound = 'not_found';
    case Replacement = 'replacement';
    case RemovedByClient = 'removed_by_client';
    case RemovedByManager = 'removed_by_manager';

    public function isDeleted(): bool
    {
        return $this === self::RemovedByClient || $this === self::RemovedByManager;
    }

    /** Позиция ждёт решения покупателя. */
    public function requiresCustomerAction(): bool
    {
        return $this === self::NotFound || $this === self::Replacement;
    }

    /** Пока позиция в этом статусе, счёт формировать нельзя. */
    public function blocksInvoiceFormation(): bool
    {
        return $this === self::Sourcing || $this === self::Replacement;
    }

    /** Количество можно менять только в подборе и в «Не удалось подобрать». */
    public function allowsQuantityEdit(): bool
    {
        return $this === self::Sourcing || $this === self::NotFound;
    }
}
