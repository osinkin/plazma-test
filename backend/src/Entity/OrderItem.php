<?php

declare(strict_types=1);

namespace App\Entity;

use App\Enum\ItemStatus;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: 'order_item')]
class OrderItem
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    private ?int $id = null;

    #[ORM\ManyToOne(targetEntity: Order::class, inversedBy: 'items')]
    #[ORM\JoinColumn(nullable: false)]
    private Order $order;

    /** Позиция в том виде, как её назвал покупатель. Не меняется после подачи заявки. */
    #[ORM\Column(length: 500)]
    private string $clientName;

    /** Сколько покупатель запросил изначально. Не меняется. */
    #[ORM\Column]
    private int $requestedQuantity;

    /**
     * Текущее количество: запрошенное, изменённое покупателем в подборе
     * или предложенное поставщиком в замене.
     */
    #[ORM\Column]
    private int $quantity;

    /** Товар поставщика; null, пока позиция не подобрана. */
    #[ORM\Column(length: 500, nullable: true)]
    private ?string $supplierName = null;

    #[ORM\Column(length: 64, nullable: true)]
    private ?string $supplierSku = null;

    #[ORM\Column(length: 16)]
    private string $unit;

    /**
     * Цена предложения. У замены и у подобранной позиции заполнена,
     * но в итог и счёт входит только позиция со статусом Matched.
     */
    #[ORM\Column(nullable: true)]
    private ?int $unitPriceKopecks = null;

    /** Сумма по позиции фиксируется в момент подбора. */
    #[ORM\Column(nullable: true)]
    private ?int $lineTotalKopecks = null;

    /** Срок отгрузки в рабочих днях после оплаты. */
    #[ORM\Column(nullable: true)]
    private ?int $shippingEtaMinDays = null;

    #[ORM\Column(nullable: true)]
    private ?int $shippingEtaMaxDays = null;

    #[ORM\Column(enumType: ItemStatus::class, length: 32)]
    private ItemStatus $status = ItemStatus::Sourcing;

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getClientName(): string
    {
        return $this->clientName;
    }

    public function getRequestedQuantity(): int
    {
        return $this->requestedQuantity;
    }

    public function getQuantity(): int
    {
        return $this->quantity;
    }

    public function getSupplierName(): ?string
    {
        return $this->supplierName;
    }

    public function getSupplierSku(): ?string
    {
        return $this->supplierSku;
    }

    public function getUnit(): string
    {
        return $this->unit;
    }

    public function getUnitPriceKopecks(): ?int
    {
        return $this->unitPriceKopecks;
    }

    public function getLineTotalKopecks(): ?int
    {
        return $this->lineTotalKopecks;
    }

    public function getStatus(): ItemStatus
    {
        return $this->status;
    }

    public function isMatched(): bool
    {
        return $this->status === ItemStatus::Matched;
    }

    public function isDeleted(): bool
    {
        return $this->status->isDeleted();
    }
}
