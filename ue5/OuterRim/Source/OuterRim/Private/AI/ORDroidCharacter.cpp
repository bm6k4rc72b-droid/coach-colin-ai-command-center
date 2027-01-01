#include "AI/ORDroidCharacter.h"
#include "Core/ORVisuals.h"
#include "Core/ORCharacterSlot.h"
#include "Combat/ORBlasterBolt.h"
#include "FX/ORVFX.h"
#include "Player/ORJediCharacter.h"
#include "Components/CapsuleComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Engine/World.h"
#include "Animation/AnimInstance.h"
#include "Animation/AnimMontage.h"

AORDroidCharacter::AORDroidCharacter()
{
	PrimaryActorTick.bCanEverTick = true;
	GetCapsuleComponent()->InitCapsuleSize(36.f, 90.f);
	GetCharacterMovement()->MaxWalkSpeed = 300.f;
	GetCharacterMovement()->bOrientRotationToMovement = true;
	GetMesh()->SetRelativeLocation(FVector(0.f, 0.f, -90.f));
	GetMesh()->SetRelativeRotation(FRotator(0.f, -90.f, 0.f));
	GetMesh()->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	AutoPossessAI = EAutoPossessAI::PlacedInWorldOrSpawned;
}

void AORDroidCharacter::BeginPlay()
{
	Super::BeginPlay();
	Configure(Kind);
}

void AORDroidCharacter::Configure(EORDroidKind InKind)
{
	Kind = InKind;
	bShield = Kind == EORDroidKind::B1Shield || Kind == EORDroidKind::Droideka;
	switch (Kind)
	{
	case EORDroidKind::B1: Health = MaxHealth = 72.f; GetCharacterMovement()->MaxWalkSpeed = 300.f; break;
	case EORDroidKind::B1Shield: Health = MaxHealth = 62.f; GetCharacterMovement()->MaxWalkSpeed = 340.f; break;
	case EORDroidKind::B1Marksman: Health = MaxHealth = 44.f; GetCharacterMovement()->MaxWalkSpeed = 250.f; break;
	case EORDroidKind::B2: Health = MaxHealth = 130.f; GetCharacterMovement()->MaxWalkSpeed = 280.f; break;
	case EORDroidKind::Droideka: Health = MaxHealth = 190.f; GetCharacterMovement()->MaxWalkSpeed = 260.f; break;
	case EORDroidKind::Commando: Health = MaxHealth = 56.f; GetCharacterMovement()->MaxWalkSpeed = 410.f; break;
	}
	RebuildBody();
}

void AORDroidCharacter::RebuildBody()
{
	UORVisuals::ClearParts(BodyParts);
	FName SlotId = TEXT("B1");
	if (Kind == EORDroidKind::B2) SlotId = TEXT("B2");
	else if (Kind == EORDroidKind::Droideka) SlotId = TEXT("Droideka");
	else if (Kind == EORDroidKind::Commando) SlotId = TEXT("Commando");
	UORCharacterSlot* SlotAsset = UORVisuals::LoadSlot(SlotId);
	// Without a dedicated droid mesh, use the procedural droid body instead of the human mannequin.
	const bool bSkel = SlotAsset && !SlotAsset->BodyMesh.IsNull() && UORVisuals::TryApplySlot(GetMesh(), SlotAsset, false);
	if (!bSkel)
	{
		GetMesh()->SetHiddenInGame(true);
		UORVisuals::BuildDroidBody(this, RootComponent, Kind, BodyParts);
	}
}

void AORDroidCharacter::StunFor(float Seconds) { StunLeft = FMath::Max(StunLeft, Seconds); }
void AORDroidCharacter::OverrideFor(float Seconds)
{
	OverrideLeft = Seconds;
	Team = EORTeam::Republic;
}

FVector AORDroidCharacter::GetORAimPoint() const
{
	return GetActorLocation() + FVector(0, 0, 40);
}

APawn* AORDroidCharacter::FindPrey() const
{
	if (Team == EORTeam::Republic)
	{
		TArray<AActor*> Droids;
		UGameplayStatics::GetAllActorsOfClass(GetWorld(), AORDroidCharacter::StaticClass(), Droids);
		AActor* Best = nullptr;
		float BestD = 2400.f;
		for (AActor* Actor : Droids)
		{
			AORDroidCharacter* Other = Cast<AORDroidCharacter>(Actor);
			if (Other && Other != this && Other->IsORAlive() && Other->Team == EORTeam::Separatist)
			{
				const float D = FVector::Dist(GetActorLocation(), Other->GetActorLocation());
				if (D < BestD) { BestD = D; Best = Other; }
			}
		}
		return Cast<APawn>(Best);
	}
	return UGameplayStatics::GetPlayerPawn(GetWorld(), 0);
}

void AORDroidCharacter::FireBolt()
{
	APawn* Prey = FindPrey();
	if (!Prey)
	{
		return;
	}
	const FVector Start = GetActorLocation() + FVector(0, 0, 50) + GetActorForwardVector() * 40.f;
	const FVector Dir = (Prey->GetActorLocation() + FVector(0, 0, 40) - Start).GetSafeNormal();
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	if (AORBlasterBolt* Bolt = GetWorld()->SpawnActor<AORBlasterBolt>(Start, Dir.Rotation(), Params))
	{
		const float Dmg = Kind == EORDroidKind::B2 ? 18.f : (Kind == EORDroidKind::Droideka ? 16.f : 12.f);
		const FLinearColor Color = Team == EORTeam::Republic ? FLinearColor(0.2f, 0.5f, 1.f) : FLinearColor(1.f, 0.18f, 0.08f);
		Bolt->InitBolt(Dir, Team, this, Dmg, Kind == EORDroidKind::B1Marksman ? 4600.f : 3600.f, Color);
		const TCHAR* ShootPath = (Kind == EORDroidKind::B2)
			? TEXT("/Game/Anims/M2M/B2/AM_B2_Shoot.AM_B2_Shoot")
			: TEXT("/Game/Anims/M2M/B1/AM_B1_Shoot.AM_B1_Shoot");
		if (UAnimMontage* M = LoadObject<UAnimMontage>(nullptr, ShootPath))
		{
			if (UAnimInstance* Anim = GetMesh() ? GetMesh()->GetAnimInstance() : nullptr)
			{
				if (!Anim->IsAnyMontagePlaying()) { PlayAnimMontage(M, 1.1f); }
			}
		}
	}
}

void AORDroidCharacter::ApplyORDamage(const FORHitInfo& Hit, AActor* DamageInstigator)
{
	if (!IsORAlive() || StunLeft > 0.f && Hit.bForce)
	{
		if (!IsORAlive())
		{
			return;
		}
	}
	if (!IsORAlive())
	{
		return;
	}
	float Amount = Hit.Amount;
	if (bShield && Hit.bBolt && !Hit.bSaber)
	{
		Amount *= 0.25f;
	}
	if (Hit.bRend)
	{
		Amount *= 1.15f;
	}
	Health -= Amount;
	if (ACharacter* Self = this)
	{
		Self->LaunchCharacter(Hit.Direction.GetSafeNormal() * (Hit.bHeavy ? 420.f : 180.f), true, false);
	}
	if (Health <= 0.f)
	{
		Die(Hit);
	}
	else
	{
		const TCHAR* HitPath = (Kind == EORDroidKind::B2)
			? TEXT("/Game/Anims/M2M/B2/AM_B2_HitReact.AM_B2_HitReact")
			: TEXT("/Game/Anims/M2M/B1/AM_B1_HitReact.AM_B1_HitReact");
		if (UAnimMontage* M = LoadObject<UAnimMontage>(nullptr, HitPath))
		{
			PlayAnimMontage(M, 1.f);
		}
	}
}

void AORDroidCharacter::Dismember()
{
	const FVector Base = GetActorLocation();
	const FLinearColor Metal(0.45f, 0.42f, 0.36f);
	const FVector Offsets[] = {
		FVector(0, 0, 40), FVector(-20, 0, 20), FVector(20, 0, 20),
		FVector(-10, 0, -20), FVector(10, 0, -20), FVector(0, 0, 70)
	};
	for (int32 i = 0; i < 6; ++i)
	{
		AActor* Bit = UORVisuals::SpawnProp(GetWorld(), UORVisuals::Cube(), Base + Offsets[i], FRotator::ZeroRotator, FVector(0.12f, 0.10f, 0.18f), Metal, TEXT("ORDebris"), true);
		if (Bit)
		{
			if (UPrimitiveComponent* Prim = Cast<UPrimitiveComponent>(Bit->GetRootComponent()))
			{
				Prim->SetSimulatePhysics(true);
				Prim->AddImpulse(FVector(FMath::FRandRange(-200.f, 200.f), FMath::FRandRange(-200.f, 200.f), 280.f), NAME_None, true);
			}
			Bit->SetLifeSpan(6.f);
		}
	}
}

void AORDroidCharacter::Die(const FORHitInfo& Hit)
{
	bDead = true;
	Health = 0.f;
	GetCharacterMovement()->DisableMovement();
	GetCapsuleComponent()->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	UORVFX::DissolveBurst(GetWorld(), GetActorLocation(), FLinearColor(0.4f, 0.7f, 1.f));
	if (Hit.bSaber || Hit.bRend)
	{
		Dismember();
		UORVisuals::ClearParts(BodyParts);
		GetMesh()->SetHiddenInGame(true);
	}
	else
	{
		const TCHAR* DeathPath = (Kind == EORDroidKind::B2)
			? TEXT("/Game/Anims/M2M/B2/AM_B2_Death.AM_B2_Death")
			: TEXT("/Game/Anims/M2M/B1/AM_B1_Death.AM_B1_Death");
		if (UAnimMontage* M = LoadObject<UAnimMontage>(nullptr, DeathPath))
		{
			PlayAnimMontage(M, 1.f);
		}
		else
		{
			GetMesh()->SetCollisionEnabled(ECollisionEnabled::QueryAndPhysics);
			GetMesh()->SetSimulatePhysics(true);
		}
	}
	SetLifeSpan(7.f);
}

void AORDroidCharacter::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (OverrideLeft > 0.f)
	{
		OverrideLeft -= DeltaSeconds;
		if (OverrideLeft <= 0.f)
		{
			Team = EORTeam::Separatist;
		}
	}
	if (!IsORAlive())
	{
		return;
	}
	if (StunLeft > 0.f)
	{
		StunLeft -= DeltaSeconds;
		return;
	}
	APawn* Prey = FindPrey();
	if (!Prey)
	{
		return;
	}
	AORJediCharacter* Jedi = Cast<AORJediCharacter>(UGameplayStatics::GetPlayerPawn(GetWorld(), 0));
	if (Jedi && !Jedi->IsCombatEnabled() && Team == EORTeam::Separatist)
	{
		return;
	}
	const FVector To = Prey->GetActorLocation() - GetActorLocation();
	const float Dist = To.Size();
	const float Want = Kind == EORDroidKind::B1Marksman ? 1400.f : (Kind == EORDroidKind::Commando ? 180.f : 700.f);
	if (Dist > Want)
	{
		AddMovementInput(To.GetSafeNormal(), 1.f);
	}
	else if (Dist < Want * 0.45f)
	{
		AddMovementInput(-To.GetSafeNormal(), 0.6f);
	}
	SetActorRotation(FMath::RInterpTo(GetActorRotation(), To.Rotation(), DeltaSeconds, 4.f));
	FireCooldown -= DeltaSeconds;
	if (FireCooldown <= 0.f && Dist < 2200.f)
	{
		FireBolt();
		FireCooldown = Kind == EORDroidKind::Droideka ? 0.35f : (Kind == EORDroidKind::B1Marksman ? 1.4f : 1.1f);
	}
}
