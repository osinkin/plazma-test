<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

/**
 * Поступление оплаты по счёту. Создаётся только из подтверждённого
 * банковского события или сверки менеджером; покупатель оплату не «отмечает».
 */
#[ORM\Entity]
#[ORM\Table(name: 'payment')]
class Payment
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    private ?int $id = null;

    #[ORM\OneToOne(targetEntity: Invoice::class, inversedBy: 'payment')]
    #[ORM\JoinColumn(nullable: false, unique: true)]
    private Invoice $invoice;

    #[ORM\Column]
    private int $amountKopecks;

    #[ORM\Column]
    private \DateTimeImmutable $receivedAt;

    /** Идентификатор платежа в банке; защищает от повторного зачисления. */
    #[ORM\Column(length: 128, unique: true)]
    private string $bankReference;

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getInvoice(): Invoice
    {
        return $this->invoice;
    }

    public function getAmountKopecks(): int
    {
        return $this->amountKopecks;
    }

    public function getReceivedAt(): \DateTimeImmutable
    {
        return $this->receivedAt;
    }

    public function getBankReference(): string
    {
        return $this->bankReference;
    }
}
