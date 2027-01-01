#include "AI/ORCloneCharacter.h"
#include "AI/ORDroidCharacter.h"
#include "Core/ORVisuals.h"
#include "Core/ORCharacterSlot.h"
#include "Combat/ORBlasterBolt.h"
#include "Player/ORJediCharacter.h"
#include "Components/CapsuleComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Animation/AnimInstance.h"
#include "Animation/AnimMontage.h"

AORCloneCharacter::AORCloneCharacter()
{
	PrimaryActorTick.bCanEverTick = true;
	GetCapsuleComponent()->InitCapsuleSize(38.f, 92.f);
	GetCharacterMovement()->MaxWalkSpeed = 380.f;
	GetCharacterMovement()->bOrientRotationToMovement = true;
	GetMesh()->SetRelativeLocation(FVector(0.f, 0.f, -92.f));
	GetMesh()->SetRelativeRotation(FRotator(0.f, -90.f, 0.f));
	GetMesh()->SetCollisionEnabled(ECollisionEnabled::NoCollision);
}

void AORCloneCharacter::BeginPlay()
{
	Super::BeginPlay();
	Configure(CloneId);
}

void AORCloneCharacter::Configure(EORCloneId InId)
{
	CloneId = InId;
	Health = InId == EORCloneId::Rex ? 110.f : 90.f;
	UORVisuals::ClearParts(BodyParts);
	FName SlotId = TEXT("Rex");
	if (InId == EORCloneId::Cody) SlotId = TEXT("Cody");
	else if (InId == EORCloneId::Trooper501) SlotId = TEXT("Trooper501");
	else if (InId == EORCloneId::Trooper212) SlotId = TEXT("Trooper212");
	UORCharacterSlot* SlotAsset = UORVisuals::LoadSlot(SlotId);
	if (!UORVisuals::TryApplySlot(GetMesh(), SlotAsset, false))
	{
		GetMesh()->SetHiddenInGame(true);
		UORVisuals::BuildCloneBody(this, RootComponent, CloneId, BodyParts);
	}
}

FVector AORCloneCharacter::GetORAimPoint() const
{
	return GetActorLocation() + FVector(0, 0, 40);
}

void AORCloneCharacter::ApplyORDamage(const FORHitInfo& Hit, AActor* DamageInstigator)
{
	Health -= Hit.Amount;
	if (Health <= 0.f)
	{
		Health = 0.f;
		GetCharacterMovement()->DisableMovement();
		if (UAnimMontage* M = LoadObject<UAnimMontage>(nullptr, TEXT("/Game/Anims/M2M/Clone/AM_Clone_Death.AM_Clone_Death")))
		{
			PlayAnimMontage(M, 1.f);
		}
	}
	else if (UAnimMontage* M = LoadObject<UAnimMontage>(nullptr, TEXT("/Game/Anims/M2M/Clone/AM_Clone_HitReact.AM_Clone_HitReact")))
	{
		PlayAnimMontage(M, 1.f);
	}
}

void AORCloneCharacter::FireBolt()
{
	TArray<AActor*> Droids;
	UGameplayStatics::GetAllActorsOfClass(GetWorld(), AORDroidCharacter::StaticClass(), Droids);
	AORDroidCharacter* Best = nullptr;
	float BestD = 2200.f;
	for (AActor* Actor : Droids)
	{
		AORDroidCharacter* D = Cast<AORDroidCharacter>(Actor);
		if (D && D->IsORAlive() && D->GetORTeam() == EORTeam::Separatist)
		{
			const float Dist = FVector::Dist(GetActorLocation(), D->GetActorLocation());
			if (Dist < BestD) { BestD = Dist; Best = D; }
		}
	}
	if (!Best)
	{
		return;
	}
	const FVector Start = GetActorLocation() + FVector(0, 0, 50) + GetActorForwardVector() * 40.f;
	const FVector Dir = (Best->GetORAimPoint() - Start).GetSafeNormal();
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	if (AORBlasterBolt* Bolt = GetWorld()->SpawnActor<AORBlasterBolt>(Start, Dir.Rotation(), Params))
	{
		Bolt->InitBolt(Dir, EORTeam::Republic, this, 11.f, 4000.f, FLinearColor(0.2f, 0.5f, 1.f));
		if (UAnimMontage* M = LoadObject<UAnimMontage>(nullptr, TEXT("/Game/Anims/M2M/Clone/AM_Clone_Shoot.AM_Clone_Shoot")))
		{
			if (UAnimInstance* Anim = GetMesh() ? GetMesh()->GetAnimInstance() : nullptr)
			{
				if (!Anim->IsAnyMontagePlaying()) { PlayAnimMontage(M, 1.15f); }
			}
		}
	}
}

void AORCloneCharacter::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (Health <= 0.f)
	{
		return;
	}
	APawn* Jedi = UGameplayStatics::GetPlayerPawn(GetWorld(), 0);
	if (AORJediCharacter* J = Cast<AORJediCharacter>(Jedi))
	{
		if (!J->IsCombatEnabled())
		{
			return;
		}
		const FVector Follow = J->GetActorLocation() - GetActorForwardVector() * 180.f + GetActorRightVector() * (CloneId == EORCloneId::Rex ? -140.f : 140.f);
		const FVector To = Follow - GetActorLocation();
		if (To.Size() > 160.f)
		{
			AddMovementInput(To.GetSafeNormal(), 1.f);
		}
	}
	FireCooldown -= DeltaSeconds;
	if (FireCooldown <= 0.f)
	{
		FireBolt();
		FireCooldown = 0.85f;
	}
}
