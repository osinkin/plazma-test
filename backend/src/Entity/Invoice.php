<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\Common\Collections\Collection;
use Doctrine\ORM\Mapping as ORM;

/**
 * Счёт — снимок подобранных позиций на момент выставления.
 * Перевыставление (например, после подбора оставшейся позиции)
 * создаёт новый Invoice, а не меняет старый: покупатель уже мог его скачать.
 */
#[ORM\Entity]
#[ORM\Table(name: 'invoice')]
class Invoice
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    private ?int $id = null;

    #[ORM\ManyToOne(targetEntity: Order::class, inversedBy: 'invoices')]
    #[ORM\JoinColumn(nullable: false)]
    private Order $order;

    #[ORM\Column(length: 32, unique: true)]
    private string $number;

    #[ORM\Column]
    private int $totalKopecks;

    /** Позиции, вошедшие в счёт. Позиции вне счёта в него не входят и не тарифицируются. */
    #[ORM\ManyToMany(targetEntity: OrderItem::class)]
    #[ORM\JoinTable(name: 'invoice_item')]
    private Collection $items;

    #[ORM\Column]
    private \DateTimeImmutable $issuedAt;

    /** Закрытый путь к PDF в объектном хранилище; публичной ссылки нет. */
    #[ORM\Column(length: 255)]
    private string $fileKey;

    /** Учебный документ-образец; в продакшене поле отсутствует. */
    #[ORM\Column]
    private bool $isTraining = false;

    #[ORM\OneToOne(targetEntity: Payment::class, mappedBy: 'invoice')]
    private ?Payment $payment = null;

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getNumber(): string
    {
        return $this->number;
    }

    public function getTotalKopecks(): int
    {
        return $this->totalKopecks;
    }

    public function getIssuedAt(): \DateTimeImmutable
    {
        return $this->issuedAt;
    }

    public function getFileKey(): string
    {
        return $this->fileKey;
    }

    public function isPaid(): bool
    {
        return $this->payment !== null;
    }

    public function getPayment(): ?Payment
    {
        return $this->payment;
    }
}
