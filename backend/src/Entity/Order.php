<?php

declare(strict_types=1);

namespace App\Entity;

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

    #[ORM\Column(enumType: OrderStatus::class, length: 32)]
    private OrderStatus $status = OrderStatus::Received;

    /** Все суммы — в копейках целыми числами. */
    #[ORM\Column(length: 3)]
    private string $currency = 'RUB';

    #[ORM\Column]
    private \DateTimeImmutable $createdAt;

    /** @var Collection<int, OrderItem> */
    #[ORM\OneToMany(targetEntity: OrderItem::class, mappedBy: 'order')]
    private Collection $items;

    /** @var Collection<int, Invoice> */
    #[ORM\OneToMany(targetEntity: Invoice::class, mappedBy: 'order')]
    private Collection $invoices;

    /** Срок оплаты, который показывается покупателю в баннере действия. */
    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $paymentDeadline = null;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $shippedAt = null;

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

    public function getStatus(): OrderStatus
    {
        return $this->status;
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

    /** @return Collection<int, Invoice> */
    public function getInvoices(): Collection
    {
        return $this->invoices;
    }

    /** Действующий счёт — последний выставленный по заявке. */
    public function getCurrentInvoice(): ?Invoice
    {
        $last = $this->invoices->last();

        return $last === false ? null : $last;
    }

    public function getPaymentDeadline(): ?\DateTimeImmutable
    {
        return $this->paymentDeadline;
    }

    public function getShippedAt(): ?\DateTimeImmutable
    {
        return $this->shippedAt;
    }
}
