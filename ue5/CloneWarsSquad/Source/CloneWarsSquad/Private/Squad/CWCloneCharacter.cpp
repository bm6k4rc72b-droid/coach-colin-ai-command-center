#include "Squad/CWCloneCharacter.h"
#include "Squad/CWSquadAIController.h"
#include "Core/CWVisuals.h"
#include "Core/CWGameState.h"
#include "Core/CWGameInstance.h"
#include "Combat/CWBlasterBolt.h"
#include "World/CWHackTerminal.h"
#include "World/CWDroidTower.h"
#include "Components/CapsuleComponent.h"
#include "Components/StaticMeshComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"

ACWCloneCharacter::ACWCloneCharacter()
{
	PrimaryActorTick.bCanEverTick = true;
	GetCapsuleComponent()->InitCapsuleSize(38.f, 92.f);
	bUseControllerRotationYaw = false;
	GetCharacterMovement()->bOrientRotationToMovement = true;
	GetCharacterMovement()->RotationRate = FRotator(0.f, 480.f, 0.f);
	GetCharacterMovement()->MaxWalkSpeed = 430.f;
	GetCharacterMovement()->GetNavAgentPropertiesRef().bCanCrouch = true;
	AutoPossessAI = EAutoPossessAI::PlacedInWorldOrSpawned;
	AIControllerClass = ACWSquadAIController::StaticClass();

	Rifle = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Rifle"));
	Rifle->SetupAttachment(RootComponent);
	Rifle->SetRelativeLocation(FVector(30.f, 16.f, 24.f));
	Rifle->SetRelativeScale3D(FVector(0.62f, 0.07f, 0.10f));
	Rifle->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	GetMesh()->SetHiddenInGame(true);
	GetMesh()->SetCollisionEnabled(ECollisionEnabled::NoCollision);
}

void ACWCloneCharacter::BeginPlay()
{
	Super::BeginPlay();
	if (UStaticMesh* Cube = UCWVisuals::Cube())
	{
		Rifle->SetStaticMesh(Cube);
		if (UMaterialInstanceDynamic* MID = UCWVisuals::Tint(Rifle, FLinearColor(0.1f, 0.1f, 0.11f)))
		{
			Rifle->SetMaterial(0, MID);
		}
	}
}

void ACWCloneCharacter::Configure(ECWCloneId InId, const FCWCloneMind& InMind)
{
	CloneId = InId;
	Mind = InMind;
	MaxHealth = 100.f + Mind.Nerve * 0.2f;
	Health = MaxHealth;
	for (UStaticMeshComponent* Part : BodyParts)
	{
		if (Part)
		{
			Part->DestroyComponent();
		}
	}
	BodyParts.Reset();
	UCWVisuals::BuildCloneBody(this, RootComponent, CloneId, BodyParts);
	SetTaskLabel(TEXT("With you"));
}

void ACWCloneCharacter::SetTaskLabel(const FString& Label)
{
	TaskLabel = Label;
}

FVector ACWCloneCharacter::GetCWAimPoint() const
{
	return GetActorLocation() + FVector(0.f, 0.f, 58.f);
}

void ACWCloneCharacter::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	FireCooldown = FMath::Max(0.f, FireCooldown - DeltaSeconds);
	if (bDown)
	{
		DownTimer -= DeltaSeconds;
		if (DownTimer <= 0.f)
		{
			bDown = false;
			Health = MaxHealth * 0.45f;
			SetTaskLabel(TEXT("Back up"));
			GetCharacterMovement()->SetMovementMode(MOVE_Walking);
		}
	}
}

void ACWCloneCharacter::ApplyCWDamage(float Amount, AActor* DamageInstigator, const FVector& HitDirection, bool bDeflectedBolt)
{
	if (bDown)
	{
		return;
	}
	const float Resist = 1.f - (Mind.Nerve / 100.f) * 0.22f;
	Health -= Amount * Resist;
	if (Health <= 0.f)
	{
		Health = 0.f;
		bDown = true;
		DownTimer = 18.f;
		SetTaskLabel(TEXT("Down"));
		GetCharacterMovement()->DisableMovement();
		Mind.AdjustTrust(-1.5f);
		if (UCWGameInstance* GI = GetGameInstance<UCWGameInstance>())
		{
			GI->SetMind(Mind);
		}
		if (ACWGameState* GS = GetWorld()->GetGameState<ACWGameState>())
		{
			GS->Caption(FString::Printf(TEXT("%s is down"), *GetDisplayName()));
		}
	}
}

void ACWCloneCharacter::FireAt(AActor* Target)
{
	if (!Target || bDown || FireCooldown > 0.f)
	{
		return;
	}
	FireCooldown = FMath::Lerp(0.28f, 0.12f, Mind.Aim / 100.f);
	FVector Aim = Target->GetActorLocation() + FVector(0, 0, 50.f);
	if (ICWDamageable* Dmg = Cast<ICWDamageable>(Target))
	{
		Aim = Dmg->GetCWAimPoint();
	}
	const float Spread = FMath::Lerp(6.5f, 1.4f, Mind.Aim / 100.f);
	Aim += FMath::VRand() * Spread * 8.f;
	const FVector Muzzle = GetActorLocation() + FVector(0, 0, 48.f) + GetActorForwardVector() * 40.f;
	const FVector Dir = (Aim - Muzzle).GetSafeNormal();
	SetActorRotation(FRotator(0.f, Dir.Rotation().Yaw, 0.f));

	FActorSpawnParameters Params;
	Params.Owner = this;
	Params.Instigator = this;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	if (ACWBlasterBolt* Bolt = GetWorld()->SpawnActor<ACWBlasterBolt>(Muzzle, Dir.Rotation(), Params))
	{
		Bolt->InitBolt(Dir, ECWTeam::Republic, this, 11.f + Mind.Aim * 0.04f, 4300.f, FLinearColor(0.18f, 0.42f, 1.f));
	}
}

void ACWCloneCharacter::FireRocketAt(const FVector& Target)
{
	if (bDown)
	{
		return;
	}
	const FVector Muzzle = GetActorLocation() + FVector(0, 0, 70.f) + GetActorForwardVector() * 40.f;
	const FVector Dir = (Target - Muzzle).GetSafeNormal();
	FActorSpawnParameters Params;
	Params.Owner = this;
	Params.Instigator = this;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	if (ACWBlasterBolt* Bolt = GetWorld()->SpawnActor<ACWBlasterBolt>(Muzzle, Dir.Rotation(), Params))
	{
		Bolt->InitBolt(Dir, ECWTeam::Republic, this, 220.f, 2800.f, FLinearColor(1.f, 0.45f, 0.08f));
		Bolt->SetActorScale3D(FVector(2.2f));
		Bolt->Damage = 220.f;
	}
	Mind.Train(ECWSkill::Demo, 2.4f);
}

bool ACWCloneCharacter::TryHack(AActor* Terminal, float DeltaSeconds)
{
	ACWHackTerminal* Term = Cast<ACWHackTerminal>(Terminal);
	if (!Term || Term->bHacked || bDown)
	{
		return Term && Term->bHacked;
	}
	const float Dist = FVector::Dist(GetActorLocation(), Term->GetActorLocation());
	if (Dist > 220.f)
	{
		return false;
	}
	SetActorRotation((Term->GetActorLocation() - GetActorLocation()).Rotation());
	const float Rate = 0.08f + Mind.Hack / 100.f * 0.18f;
	HackProgress += DeltaSeconds * Rate;
	Term->SetProgress(HackProgress);
	SetTaskLabel(TEXT("Hacking console"));
	if (HackProgress >= 1.f)
	{
		Term->CompleteHack(this);
		Mind.Train(ECWSkill::Hack, 4.f);
		Mind.AdjustTrust(1.2f);
		HackProgress = 0.f;
		return true;
	}
	return false;
}

void ACWCloneCharacter::ResetHack()
{
	HackProgress = 0.f;
}
