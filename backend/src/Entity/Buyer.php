<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: 'buyer')]
class Buyer
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    private ?int $id = null;

    #[ORM\Column(length: 255)]
    private string $name;

    #[ORM\Column(length: 12)]
    private string $inn;

    #[ORM\Column(length: 9)]
    private string $kpp;

    #[ORM\Column(length: 255)]
    private string $address;

    #[ORM\Column(length: 180)]
    private string $email;

    /** Учебные реквизиты: в продакшене такого поля не будет. */
    #[ORM\Column]
    private bool $isFictional = false;

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getName(): string
    {
        return $this->name;
    }

    public function getInn(): string
    {
        return $this->inn;
    }

    public function getKpp(): string
    {
        return $this->kpp;
    }

    public function getAddress(): string
    {
        return $this->address;
    }

    public function getEmail(): string
    {
        return $this->email;
    }
}
