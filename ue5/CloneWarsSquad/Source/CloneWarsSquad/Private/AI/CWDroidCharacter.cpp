#include "AI/CWDroidCharacter.h"
#include "AI/CWDroidAIController.h"
#include "Core/CWVisuals.h"
#include "Core/CWGameState.h"
#include "Combat/CWBlasterBolt.h"
#include "Components/CapsuleComponent.h"
#include "GameFramework/CharacterMovementComponent.h"

ACWDroidCharacter::ACWDroidCharacter()
{
	PrimaryActorTick.bCanEverTick = true;
	GetCapsuleComponent()->InitCapsuleSize(36.f, 90.f);
	GetCharacterMovement()->bOrientRotationToMovement = true;
	GetCharacterMovement()->MaxWalkSpeed = 280.f;
	AutoPossessAI = EAutoPossessAI::PlacedInWorldOrSpawned;
	AIControllerClass = ACWDroidAIController::StaticClass();
	GetMesh()->SetHiddenInGame(true);
	GetMesh()->SetCollisionEnabled(ECollisionEnabled::NoCollision);
}

void ACWDroidCharacter::BeginPlay()
{
	Super::BeginPlay();
	if (BodyParts.Num() == 0)
	{
		Configure(Kind);
	}
}

void ACWDroidCharacter::Configure(ECWDroidKind InKind)
{
	Kind = InKind;
	if (Kind == ECWDroidKind::B2)
	{
		MaxHealth = 160.f;
		BoltDamage = 16.f;
		GetCharacterMovement()->MaxWalkSpeed = 230.f;
		GetCapsuleComponent()->SetCapsuleSize(48.f, 100.f);
	}
	else
	{
		MaxHealth = 38.f;
		BoltDamage = 8.f;
		GetCharacterMovement()->MaxWalkSpeed = 300.f;
	}
	Health = MaxHealth;
	for (UStaticMeshComponent* Part : BodyParts)
	{
		if (Part)
		{
			Part->DestroyComponent();
		}
	}
	BodyParts.Reset();
	UCWVisuals::BuildDroidBody(this, RootComponent, Kind, BodyParts);
}

FVector ACWDroidCharacter::GetCWAimPoint() const
{
	return GetActorLocation() + FVector(0.f, 0.f, Kind == ECWDroidKind::B2 ? 70.f : 55.f);
}

void ACWDroidCharacter::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	FireCooldown = FMath::Max(0.f, FireCooldown - DeltaSeconds);
	if (!bAlarmed)
	{
		Awareness = FMath::Max(0.f, Awareness - DeltaSeconds * 0.08f);
	}
}

void ACWDroidCharacter::HearNoise(const FVector& Location, float Loudness)
{
	const float Dist = FVector::Dist(GetActorLocation(), Location);
	const float HearRange = 900.f + Loudness * 1400.f;
	if (Dist < HearRange)
	{
		Awareness = FMath::Clamp(Awareness + Loudness * (1.f - Dist / HearRange), 0.f, 1.f);
		LastKnownThreat = Location;
		if (Awareness > 0.55f)
		{
			bAlarmed = true;
		}
	}
}

void ACWDroidCharacter::SetAlarmed(bool bInAlarm)
{
	bAlarmed = bInAlarm;
	if (bInAlarm)
	{
		Awareness = 1.f;
	}
}

void ACWDroidCharacter::FireAt(AActor* Target)
{
	if (!Target || Health <= 0.f || FireCooldown > 0.f)
	{
		return;
	}
	FireCooldown = (Kind == ECWDroidKind::B2) ? 0.22f : 0.38f;
	FVector Aim = Target->GetActorLocation() + FVector(0, 0, 50.f);
	if (ICWDamageable* Dmg = Cast<ICWDamageable>(Target))
	{
		Aim = Dmg->GetCWAimPoint();
	}
	Aim += FMath::VRand() * 18.f;
	const FVector Muzzle = GetActorLocation() + FVector(0, 0, 46.f) + GetActorForwardVector() * 36.f;
	const FVector Dir = (Aim - Muzzle).GetSafeNormal();
	SetActorRotation(FRotator(0.f, Dir.Rotation().Yaw, 0.f));

	FActorSpawnParameters Params;
	Params.Owner = this;
	Params.Instigator = this;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	if (ACWBlasterBolt* Bolt = GetWorld()->SpawnActor<ACWBlasterBolt>(Muzzle, Dir.Rotation(), Params))
	{
		Bolt->InitBolt(Dir, ECWTeam::Separatist, this, BoltDamage, 3800.f, FLinearColor(1.f, 0.12f, 0.08f));
	}
}

void ACWDroidCharacter::ApplyCWDamage(float Amount, AActor* DamageInstigator, const FVector& HitDirection, bool bDeflectedBolt)
{
	if (Health <= 0.f)
	{
		return;
	}
	Health -= Amount;
	bAlarmed = true;
	Awareness = 1.f;
	if (DamageInstigator)
	{
		LastKnownThreat = DamageInstigator->GetActorLocation();
	}
	if (Health <= 0.f)
	{
		Health = 0.f;
		if (ACWGameState* GS = GetWorld()->GetGameState<ACWGameState>())
		{
			GS->RaiseAlarm(ECWAlarm::Combat);
		}
		SetLifeSpan(4.f);
		GetCharacterMovement()->DisableMovement();
		GetCapsuleComponent()->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		SetActorHiddenInGame(true);
	}
}
