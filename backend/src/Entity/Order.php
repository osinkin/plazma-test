<?php

declare(strict_types=1);

namespace App\Entity;

use App\Domain\StatusTransitions;
use App\Enum\ItemStatus;
use App\Enum\OrderStatus;
use Doctrine\Common\Collections\Collection;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: 'customer_order')]
class Order
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    private ?int $id = null;

    /** Номер заявки, который видит покупатель, например 853933. */
    #[ORM\Column(length: 32, unique: true)]
    private string $number;

    #[ORM\ManyToOne(targetEntity: Buyer::class)]
    #[ORM\JoinColumn(nullable: false)]
    private Buyer $buyer;

    /** Покупатель и плательщик в общем случае — разные Buyer; в прототипе совпадают. */
    #[ORM\ManyToOne(targetEntity: Buyer::class)]
    #[ORM\JoinColumn(nullable: true)]
    private ?Buyer $payer = null;

    /** Все суммы — в копейках целыми числами. */
    #[ORM\Column(length: 3)]
    private string $currency = 'RUB';

    #[ORM\Column]
    private \DateTimeImmutable $createdAt;

    /** @var Collection<int, OrderItem> */
    #[ORM\OneToMany(targetEntity: OrderItem::class, mappedBy: 'order')]
    private Collection $items;

    /**
     * Счёт по заявке ровно один: пока он не выставлен — null.
     * Счёт выставляется только после завершения подбора и согласования.
     */
    #[ORM\OneToOne(targetEntity: Invoice::class, mappedBy: 'order')]
    private ?Invoice $invoice = null;

    /** Момент, когда менеджер начал подбор: пока null, заявка «Новая». */
    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $sourcingStartedAt = null;

    /**
     * Флаг «согласование требовалось»: нужен шкале статусов, чтобы отличить
     * пройденное согласование от пропущенного («не требовалось»).
     */
    #[ORM\Column]
    private bool $approvalRequired = false;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $shippedAt = null;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $closedAt = null;

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getNumber(): string
    {
        return $this->number;
    }

    public function getBuyer(): Buyer
    {
        return $this->buyer;
    }

    public function getPayer(): Buyer
    {
        return $this->payer ?? $this->buyer;
    }

    /**
     * Статус не хранится отдельным полем, а выводится из позиций и флагов.
     * Это исключает рассинхрон между статусом и составом заявки.
     */
    public function getStatus(): OrderStatus
    {
        $itemStatuses = [];
        foreach ($this->items as $item) {
            $itemStatuses[] = $item->getStatus();
        }

        return StatusTransitions::derive(
            $itemStatuses,
            $this->sourcingStartedAt !== null,
            $this->invoice !== null,
            $this->invoice?->isPaid() ?? false,
            $this->shippedAt !== null,
            $this->closedAt !== null,
        );
    }

    public function getCreatedAt(): \DateTimeImmutable
    {
        return $this->createdAt;
    }

    /** @return Collection<int, OrderItem> */
    public function getItems(): Collection
    {
        return $this->items;
    }

    public function getInvoice(): ?Invoice
    {
        return $this->invoice;
    }

    public function getSourcingStartedAt(): ?\DateTimeImmutable
    {
        return $this->sourcingStartedAt;
    }

    public function isApprovalRequired(): bool
    {
        return $this->approvalRequired;
    }

    public function getShippedAt(): ?\DateTimeImmutable
    {
        return $this->shippedAt;
    }

    public function getClosedAt(): ?\DateTimeImmutable
    {
        return $this->closedAt;
    }

    /**
     * Можно ли выставлять счёт: подбор завершён, проблемных позиций нет,
     * есть хотя бы одна подобранная позиция и счёт ещё не выставлен.
     */
    public function canFormInvoice(): bool
    {
        if ($this->invoice !== null) {
            return false;
        }

        $itemStatuses = [];
        foreach ($this->items as $item) {
            $itemStatuses[] = $item->getStatus();
        }

        return StatusTransitions::canFormInvoice($itemStatuses);
    }

    /**
     * После выставления счёта состав заморожен навсегда: возврат позиции
     * в подбор потребовал бы перевыставления, а счёт по условию один.
     *
     * @return list<ItemStatus>
     */
    public function getItemStatuses(): array
    {
        $statuses = [];
        foreach ($this->items as $item) {
            $statuses[] = $item->getStatus();
        }

        return $statuses;
    }
}
