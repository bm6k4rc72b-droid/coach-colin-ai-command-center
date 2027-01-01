#include "AI/ORBossCharacter.h"
#include "Core/ORVisuals.h"
#include "Core/ORCharacterSlot.h"
#include "Core/ORGameState.h"
#include "Combat/ORBlasterBolt.h"
#include "FX/ORVFX.h"
#include "Player/ORJediCharacter.h"
#include "Components/CapsuleComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"

AORBossCharacter::AORBossCharacter()
{
	PrimaryActorTick.bCanEverTick = true;
	GetCapsuleComponent()->InitCapsuleSize(42.f, 96.f);
	GetCharacterMovement()->MaxWalkSpeed = 340.f;
	GetCharacterMovement()->bOrientRotationToMovement = true;
	GetMesh()->SetRelativeLocation(FVector(0.f, 0.f, -96.f));
	GetMesh()->SetRelativeRotation(FRotator(0.f, -90.f, 0.f));
	GetMesh()->SetCollisionEnabled(ECollisionEnabled::NoCollision);
}

void AORBossCharacter::BeginPlay()
{
	Super::BeginPlay();
	Configure(BossId);
}

void AORBossCharacter::Configure(EORBossId InBoss)
{
	BossId = InBoss;
	FName SlotId = TEXT("Ventress");
	switch (BossId)
	{
	case EORBossId::Ventress:
		Health = MaxHealth = 330.f;
		DisplayName = TEXT("Asajj Ventress");
		GetCharacterMovement()->MaxWalkSpeed = 380.f;
		SlotId = TEXT("Ventress");
		break;
	case EORBossId::Dooku:
		Health = MaxHealth = 420.f;
		DisplayName = TEXT("Count Dooku");
		GetCharacterMovement()->MaxWalkSpeed = 320.f;
		SlotId = TEXT("Dooku");
		break;
	case EORBossId::Grievous:
		Health = MaxHealth = 640.f;
		DisplayName = TEXT("General Grievous");
		GetCharacterMovement()->MaxWalkSpeed = 360.f;
		GetCapsuleComponent()->SetCapsuleSize(52.f, 110.f);
		SlotId = TEXT("Grievous");
		break;
	}
	UORVisuals::ClearParts(BodyParts);
	UORCharacterSlot* SlotAsset = UORVisuals::LoadSlot(SlotId);
	if (!UORVisuals::TryApplySlot(GetMesh(), SlotAsset, BossId == EORBossId::Ventress))
	{
		GetMesh()->SetHiddenInGame(true);
		UORVisuals::BuildBossBody(this, RootComponent, BossId, BodyParts);
	}
	if (AORGameState* GS = GetWorld()->GetGameState<AORGameState>())
	{
		GS->BossName = DisplayName;
		GS->BossHealth = Health;
		GS->BossMaxHealth = MaxHealth;
	}
}

FVector AORBossCharacter::GetORAimPoint() const
{
	return GetActorLocation() + FVector(0, 0, 50);
}

void AORBossCharacter::ApplyORDamage(const FORHitInfo& Hit, AActor* DamageInstigator)
{
	if (Health <= 0.f)
	{
		return;
	}
	float Amount = Hit.Amount;
	if (BossId == EORBossId::Dooku && Hit.bLightning)
	{
		Amount *= 0.4f;
	}
	Health -= Amount;
	if (AORGameState* GS = GetWorld()->GetGameState<AORGameState>())
	{
		GS->BossHealth = FMath::Max(0.f, Health);
	}
	if (Health <= 0.f)
	{
		Health = 0.f;
		UORVFX::DissolveBurst(GetWorld(), GetActorLocation(), FLinearColor(0.6f, 0.2f, 0.8f));
		GetCharacterMovement()->DisableMovement();
		if (AORGameState* GS = GetWorld()->GetGameState<AORGameState>())
		{
			GS->BossHealth = 0.f;
			GS->Caption = DisplayName + TEXT(" falls.");
		}
	}
}

void AORBossCharacter::Attack(APawn* Prey)
{
	if (!Prey)
	{
		return;
	}
	const FVector Start = GetActorLocation() + FVector(0, 0, 50) + GetActorForwardVector() * 50.f;
	const FVector Dir = (Prey->GetActorLocation() + FVector(0, 0, 40) - Start).GetSafeNormal();
	if (BossId == EORBossId::Dooku)
	{
		UORVFX::LightningArc(GetWorld(), Start, Prey->GetActorLocation() + FVector(0, 0, 40));
		if (IORDamageable* Dmg = Cast<IORDamageable>(Prey))
		{
			FORHitInfo Info;
			Info.Amount = 16.f;
			Info.bLightning = true;
			Info.Direction = Dir;
			Dmg->ApplyORDamage(Info, this);
		}
		return;
	}
	const int32 Shots = BossId == EORBossId::Grievous ? 4 : 1;
	for (int32 i = 0; i < Shots; ++i)
	{
		FActorSpawnParameters Params;
		Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		const FVector Offset = GetActorRightVector() * ((i - 1.5f) * 18.f);
		if (AORBlasterBolt* Bolt = GetWorld()->SpawnActor<AORBlasterBolt>(Start + Offset, Dir.Rotation(), Params))
		{
			Bolt->InitBolt(Dir, EORTeam::Separatist, this, BossId == EORBossId::Grievous ? 14.f : 18.f, 4000.f, FLinearColor(1.f, 0.12f, 0.08f));
		}
	}
	if (FVector::Dist(GetActorLocation(), Prey->GetActorLocation()) < 240.f)
	{
		if (IORDamageable* Dmg = Cast<IORDamageable>(Prey))
		{
			FORHitInfo Info;
			Info.Amount = BossId == EORBossId::Grievous ? 22.f : 18.f;
			Info.bSaber = true;
			Info.Direction = Dir;
			Dmg->ApplyORDamage(Info, this);
		}
		UORVFX::Burst(GetWorld(), Prey->GetActorLocation(), FLinearColor(1.f, 0.2f, 0.1f), 1.2f);
	}
}

void AORBossCharacter::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (Health <= 0.f)
	{
		return;
	}
	APawn* Prey = UGameplayStatics::GetPlayerPawn(GetWorld(), 0);
	AORJediCharacter* Jedi = Cast<AORJediCharacter>(Prey);
	if (!Prey || (Jedi && !Jedi->IsCombatEnabled()))
	{
		return;
	}
	const FVector To = Prey->GetActorLocation() - GetActorLocation();
	if (To.Size() > 220.f)
	{
		AddMovementInput(To.GetSafeNormal(), 1.f);
	}
	SetActorRotation(FMath::RInterpTo(GetActorRotation(), To.Rotation(), DeltaSeconds, 3.5f));
	AttackCooldown -= DeltaSeconds;
	if (AttackCooldown <= 0.f)
	{
		Attack(Prey);
		AttackCooldown = BossId == EORBossId::Grievous ? 0.7f : 1.15f;
		ArmIndex = (ArmIndex + 1) % 4;
	}
}
