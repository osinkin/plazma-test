<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\Common\Collections\Collection;
use Doctrine\ORM\Mapping as ORM;

/**
 * Счёт — снимок подобранных позиций на момент выставления.
 *
 * По заявке выставляется ровно один счёт и только тогда, когда подбор завершён:
 * нет позиций «Подбирается» и «Предложена замена», а все проблемные позиции
 * приняты или удалены. Цены в счёте зафиксированы, срок оплаты ограничен 48 часами.
 */
#[ORM\Entity]
#[ORM\Table(name: 'invoice')]
class Invoice
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    private ?int $id = null;

    #[ORM\OneToOne(targetEntity: Order::class, inversedBy: 'invoice')]
    #[ORM\JoinColumn(nullable: false, unique: true)]
    private Order $order;

    #[ORM\Column(length: 32, unique: true)]
    private string $number;

    #[ORM\Column]
    private int $totalKopecks;

    /** Позиции, вошедшие в счёт (только «Подобрано»). Остальные не тарифицируются. */
    #[ORM\ManyToMany(targetEntity: OrderItem::class)]
    #[ORM\JoinTable(name: 'invoice_item')]
    private Collection $items;

    #[ORM\Column]
    private \DateTimeImmutable $issuedAt;

    /** Срок оплаты счёта: issuedAt + 48 часов. После него счёт не «сгорает» автоматически. */
    #[ORM\Column]
    private \DateTimeImmutable $payUntil;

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

    public function getOrder(): Order
    {
        return $this->order;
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

    public function getPayUntil(): \DateTimeImmutable
    {
        return $this->payUntil;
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
