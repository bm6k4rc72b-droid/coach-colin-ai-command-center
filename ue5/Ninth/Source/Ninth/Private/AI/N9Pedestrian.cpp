#include "AI/N9Pedestrian.h"
#include "Core/N9Visuals.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Components/CapsuleComponent.h"

AN9Pedestrian::AN9Pedestrian()
{
	PrimaryActorTick.bCanEverTick = true;
	GetCapsuleComponent()->InitCapsuleSize(34.f, 88.f);
	GetCharacterMovement()->MaxWalkSpeed = 145.f;
	GetCharacterMovement()->bOrientRotationToMovement = true;
	GetMesh()->SetHiddenInGame(true);
	GetMesh()->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	AutoPossessAI = EAutoPossessAI::PlacedInWorldOrSpawned;
}

void AN9Pedestrian::BeginPlay()
{
	Super::BeginPlay();
	SetupLook(FLinearColor(FMath::FRandRange(0.15f, 0.7f), FMath::FRandRange(0.15f, 0.6f), FMath::FRandRange(0.15f, 0.55f)));
}

void AN9Pedestrian::SetupLook(const FLinearColor& Cloth)
{
	UN9Visuals::BuildPerson(this, GetCapsuleComponent(), Cloth, BodyParts);
}

void AN9Pedestrian::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (bDown)
	{
		DownT -= DeltaSeconds;
		if (DownT <= 0.f && Health > 0.f)
		{
			bDown = false;
			SetActorRotation(FRotator::ZeroRotator);
			FleeT = 4.f;
		}
		return;
	}
	if (Health <= 0.f)
	{
		bDown = true;
		DownT = 12.f;
		return;
	}
	if (FleeT > 0.f)
	{
		FleeT -= DeltaSeconds;
		GetCharacterMovement()->MaxWalkSpeed = 520.f;
		AddMovementInput((GetActorLocation() - WalkTarget).GetSafeNormal2D(), 1.f);
		return;
	}
	GetCharacterMovement()->MaxWalkSpeed = Team == EN9Team::Police ? 380.f : 145.f;
	if (FightTarget.IsValid())
	{
		const FVector To = FightTarget->GetActorLocation() - GetActorLocation();
		if (To.Size() > 180.f)
		{
			AddMovementInput(To.GetSafeNormal2D(), 1.f);
		}
		return;
	}
	const FVector To = WalkTarget - GetActorLocation();
	if (To.Size2D() > 80.f)
	{
		AddMovementInput(To.GetSafeNormal2D(), 1.f);
	}
}

void AN9Pedestrian::Scare(const FVector& From)
{
	WalkTarget = From;
	FleeT = 6.f;
}

void AN9Pedestrian::KnockDown(const FVector& Impulse)
{
	bDown = true;
	DownT = 3.5f;
	LaunchCharacter(Impulse + FVector(0, 0, 200), true, true);
	SetActorRotation(FRotator(-80.f, GetActorRotation().Yaw, 0.f));
}

void AN9Pedestrian::SetFightTarget(AActor* Target)
{
	FightTarget = Target;
	Team = EN9Team::Police;
}
