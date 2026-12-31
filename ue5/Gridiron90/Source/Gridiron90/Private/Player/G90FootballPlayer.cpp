#include "Player/G90FootballPlayer.h"
#include "Core/G90Visuals.h"
#include "Core/G90Roster.h"
#include "Components/CapsuleComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/TextRenderComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "PhysicsEngine/PhysicalAnimationComponent.h"
#include "PhysicsEngine/PhysicsConstraintComponent.h"
#include "Engine/SkeletalMesh.h"
#include "Misc/Paths.h"

AG90FootballPlayer::AG90FootballPlayer()
{
	PrimaryActorTick.bCanEverTick = true;
	GetCapsuleComponent()->InitCapsuleSize(34.f, 88.f);
	GetCapsuleComponent()->SetCollisionProfileName(TEXT("Pawn"));
	bUseControllerRotationYaw = false;
	GetCharacterMovement()->bOrientRotationToMovement = false;
	GetCharacterMovement()->MaxWalkSpeed = 620.f;
	GetCharacterMovement()->BrakingDecelerationWalking = 1800.f;
	GetCharacterMovement()->GroundFriction = 6.f;
	GetMesh()->SetHiddenInGame(true);
	GetMesh()->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	OptionalBody = CreateDefaultSubobject<USkeletalMeshComponent>(TEXT("OptionalBody"));
	OptionalBody->SetupAttachment(GetCapsuleComponent());
	OptionalBody->SetHiddenInGame(true);
	OptionalBody->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	PhysicalAnimation = CreateDefaultSubobject<UPhysicalAnimationComponent>(TEXT("PhysicalAnimation"));
}

void AG90FootballPlayer::BeginPlay()
{
	Super::BeginPlay();
	PhysicalAnimation->SetSkeletalMeshComponent(OptionalBody);
}

void AG90FootballPlayer::SetupPlayer(EG90TeamId InTeam, EG90Role InRole, const FG90PlayerRec& InRec, bool bHomeJersey)
{
	Team = InTeam;
	PositionRole = InRole;
	Rec = InRec;
	BodyParts.Reset();
	UG90Visuals::BuildFootballBody(this, GetCapsuleComponent(), UG90Roster::Team(Team), Rec, bHomeJersey, BodyParts, NumberPlate);
	RestRel.Reset();
	for (UStaticMeshComponent* Part : BodyParts)
	{
		if (Part)
		{
			RestRel.Add(Part->GetRelativeTransform());
		}
	}
	const float Speed = 380.f + Rec.Spd * 3.4f;
	GetCharacterMovement()->MaxWalkSpeed = Speed;
	GetCharacterMovement()->MaxAcceleration = 900.f + Rec.Acc * 8.f;
	TryAssignImportedArt();
}

void AG90FootballPlayer::TryAssignImportedArt()
{
	const FString MeshPath = FString::Printf(TEXT("/Game/Art/Players/%s_%d.%s_%d"), Team == EG90TeamId::SF ? TEXT("SF") : TEXT("DEN"), Rec.Num, Team == EG90TeamId::SF ? TEXT("SF") : TEXT("DEN"), Rec.Num);
	if (USkeletalMesh* Imported = LoadObject<USkeletalMesh>(nullptr, *MeshPath))
	{
		OptionalBody->SetSkeletalMeshAsset(Imported);
		OptionalBody->SetHiddenInGame(false);
		for (UStaticMeshComponent* Part : BodyParts)
		{
			if (Part)
			{
				Part->SetHiddenInGame(true);
			}
		}
		if (NumberPlate)
		{
			NumberPlate->SetHiddenInGame(true);
		}
		PhysicalAnimation->SetSkeletalMeshComponent(OptionalBody);
	}
}

void AG90FootballPlayer::ResetForPlay(const FVector& Location, float Yaw)
{
	RecoverFromHit();
	SetActorLocation(Location);
	SetActorRotation(FRotator(0.f, Yaw, 0.f));
	GetCharacterMovement()->StopMovementImmediately();
	GetCharacterMovement()->SetMovementMode(MOVE_Walking);
	bHasBall = false;
	bDown = false;
	DownTime = 0.f;
	bDiving = false;
	Juke = 0.f;
	Route = EG90Route::None;
	RouteTime = 0.f;
	CoverTarget.Reset();
}

void AG90FootballPlayer::DriveToward(const FVector& Target, float Speed, float DeltaSeconds)
{
	if (bRagdoll || bDown)
	{
		return;
	}
	FVector Delta = Target - GetActorLocation();
	Delta.Z = 0.f;
	const float Dist = Delta.Size();
	if (Dist < 8.f)
	{
		GetCharacterMovement()->StopMovementImmediately();
		return;
	}
	const FVector Dir = Delta / Dist;
	const float UseSpeed = Speed * (0.55f + Rec.Spd / 180.f);
	AddMovementInput(Dir, FMath::Clamp(UseSpeed / FMath::Max(1.f, GetCharacterMovement()->MaxWalkSpeed), 0.2f, 1.f));
	FaceYaw(Dir.Rotation().Yaw);
}

void AG90FootballPlayer::UserDrive(const FVector2D& Axis, bool bSprint, float DeltaSeconds)
{
	if (bRagdoll || bDown)
	{
		return;
	}
	FVector Dir(Axis.Y, Axis.X, 0.f);
	if (Dir.SizeSquared() < 0.02f)
	{
		return;
	}
	Dir.Normalize();
	const float Scale = bSprint ? 1.18f : 1.f;
	AddMovementInput(Dir, Scale);
	FaceYaw(Dir.Rotation().Yaw);
}

void AG90FootballPlayer::FaceYaw(float Yaw)
{
	SetActorRotation(FRotator(0.f, Yaw, 0.f));
}

FVector AG90FootballPlayer::GetPlanarVelocity() const
{
	FVector V = GetVelocity();
	V.Z = 0.f;
	return V;
}

void AG90FootballPlayer::StartRagdoll(const FVector& Impulse, float BlendSeconds)
{
	if (bRagdoll)
	{
		return;
	}
	bRagdoll = true;
	bDown = true;
	PhysBlend = 0.15f;
	BlendTarget = 1.f;
	RecoverTimer = 2.3f;
	GetCharacterMovement()->DisableMovement();
	GetCapsuleComponent()->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	if (OptionalBody && OptionalBody->GetSkeletalMeshAsset())
	{
		OptionalBody->SetCollisionProfileName(TEXT("Ragdoll"));
		OptionalBody->SetAllBodiesSimulatePhysics(true);
		OptionalBody->SetSimulatePhysics(true);
		FPhysicalAnimationData Data;
		Data.bIsLocalSimulation = false;
		Data.OrientationStrength = 400.f;
		Data.AngularVelocityStrength = 80.f;
		Data.PositionStrength = 400.f;
		Data.VelocityStrength = 80.f;
		PhysicalAnimation->ApplyPhysicalAnimationSettingsBelow(TEXT("pelvis"), Data, true);
		PhysicalAnimation->SetStrengthMultiplyer(0.35f);
		OptionalBody->AddImpulse(Impulse, NAME_None, true);
		return;
	}

	for (int32 i = 0; i < BodyParts.Num(); ++i)
	{
		UStaticMeshComponent* Part = BodyParts[i];
		if (!Part)
		{
			continue;
		}
		Part->DetachFromComponent(FDetachmentTransformRules::KeepWorldTransform);
		Part->SetCollisionEnabled(ECollisionEnabled::QueryAndPhysics);
		Part->SetCollisionProfileName(TEXT("PhysicsActor"));
		Part->SetSimulatePhysics(true);
		Part->SetEnableGravity(true);
		Part->SetLinearDamping(0.4f);
		Part->SetAngularDamping(0.6f);
		const float Scale = (i == 1 || i == 2) ? 1.f : 0.45f;
		Part->AddImpulse(Impulse * Scale, NAME_None, true);
	}
	BuildConstraints();
}

void AG90FootballPlayer::BuildConstraints()
{
	ClearConstraints();
	auto Link = [this](int32 A, int32 B, const TCHAR* Name)
	{
		if (!BodyParts.IsValidIndex(A) || !BodyParts.IsValidIndex(B) || !BodyParts[A] || !BodyParts[B])
		{
			return;
		}
		UPhysicsConstraintComponent* C = NewObject<UPhysicsConstraintComponent>(this, Name);
		C->SetupAttachment(GetCapsuleComponent());
		C->RegisterComponent();
		C->SetConstrainedComponents(BodyParts[A], NAME_None, BodyParts[B], NAME_None);
		C->SetLinearXLimit(ELinearConstraintMotion::LCM_Limited, 8.f);
		C->SetLinearYLimit(ELinearConstraintMotion::LCM_Limited, 8.f);
		C->SetLinearZLimit(ELinearConstraintMotion::LCM_Limited, 8.f);
		C->SetAngularSwing1Limit(EAngularConstraintMotion::ACM_Limited, 40.f);
		C->SetAngularSwing2Limit(EAngularConstraintMotion::ACM_Limited, 40.f);
		C->SetAngularTwistLimit(EAngularConstraintMotion::ACM_Limited, 30.f);
		Constraints.Add(C);
	};
	Link(0, 1, TEXT("HipsChest"));
	Link(1, 2, TEXT("ChestPads"));
	Link(2, 4, TEXT("PadsHelm"));
	Link(1, 6, TEXT("ChestArmR"));
	Link(1, 7, TEXT("ChestArmL"));
	Link(0, 8, TEXT("HipsLegR"));
	Link(0, 9, TEXT("HipsLegL"));
}

void AG90FootballPlayer::ClearConstraints()
{
	for (UPhysicsConstraintComponent* C : Constraints)
	{
		if (C)
		{
			C->BreakConstraint();
			C->DestroyComponent();
		}
	}
	Constraints.Reset();
}

void AG90FootballPlayer::RecoverFromHit()
{
	ClearConstraints();
	if (OptionalBody && OptionalBody->GetSkeletalMeshAsset())
	{
		OptionalBody->SetSimulatePhysics(false);
		OptionalBody->SetAllBodiesSimulatePhysics(false);
		OptionalBody->AttachToComponent(GetCapsuleComponent(), FAttachmentTransformRules::SnapToTargetNotIncludingScale);
		PhysicalAnimation->SetStrengthMultiplyer(0.f);
	}
	for (int32 i = 0; i < BodyParts.Num(); ++i)
	{
		UStaticMeshComponent* Part = BodyParts[i];
		if (!Part)
		{
			continue;
		}
		Part->SetSimulatePhysics(false);
		Part->AttachToComponent(GetCapsuleComponent(), FAttachmentTransformRules::KeepRelativeTransform);
		if (RestRel.IsValidIndex(i))
		{
			Part->SetRelativeTransform(RestRel[i]);
		}
		Part->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	}
	GetCapsuleComponent()->SetCollisionEnabled(ECollisionEnabled::QueryAndPhysics);
	GetCharacterMovement()->SetMovementMode(MOVE_Walking);
	bRagdoll = false;
	bDown = false;
	PhysBlend = 0.f;
	BlendTarget = 0.f;
	RecoverTimer = 0.f;
}

void AG90FootballPlayer::ApplyPhysicalBlend(float DeltaSeconds)
{
	PhysBlend = FMath::FInterpTo(PhysBlend, BlendTarget, DeltaSeconds, 4.5f);
	if (OptionalBody && OptionalBody->GetSkeletalMeshAsset())
	{
		PhysicalAnimation->SetStrengthMultiplyer(FMath::Lerp(0.85f, 0.08f, PhysBlend));
	}
	else
	{
		for (UStaticMeshComponent* Part : BodyParts)
		{
			if (Part && Part->IsSimulatingPhysics())
			{
				Part->SetLinearDamping(FMath::Lerp(2.4f, 0.25f, PhysBlend));
			}
		}
	}
}

void AG90FootballPlayer::AnimateStride(float DeltaSeconds)
{
	if (bRagdoll)
	{
		return;
	}
	const float Speed = GetPlanarVelocity().Size();
	Stride += DeltaSeconds * (4.f + Speed * 0.012f);
	const float Swing = FMath::Sin(Stride) * FMath::Clamp(Speed / 500.f, 0.f, 1.f) * 18.f;
	if (BodyParts.IsValidIndex(6) && BodyParts[6]) BodyParts[6]->SetRelativeRotation(FRotator(0.f, 0.f, 75.f + Swing));
	if (BodyParts.IsValidIndex(7) && BodyParts[7]) BodyParts[7]->SetRelativeRotation(FRotator(0.f, 0.f, -75.f - Swing));
	if (BodyParts.IsValidIndex(8) && BodyParts[8]) BodyParts[8]->SetRelativeRotation(FRotator(Swing, 0.f, 0.f));
	if (BodyParts.IsValidIndex(9) && BodyParts[9]) BodyParts[9]->SetRelativeRotation(FRotator(-Swing, 0.f, 0.f));
}

void AG90FootballPlayer::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	JukeCd = FMath::Max(0.f, JukeCd - DeltaSeconds);
	if (JukeCd <= 0.f)
	{
		Juke = 0.f;
	}
	if (bRagdoll)
	{
		ApplyPhysicalBlend(DeltaSeconds);
		RecoverTimer -= DeltaSeconds;
		if (BodyParts.IsValidIndex(0) && BodyParts[0] && BodyParts[0]->IsSimulatingPhysics())
		{
			SetActorLocation(BodyParts[0]->GetComponentLocation() + FVector(0, 0, 40.f));
		}
		if (RecoverTimer <= 0.f)
		{
			RecoverFromHit();
			bDown = true;
			DownTime = 0.7f;
		}
		return;
	}
	if (bDown)
	{
		DownTime -= DeltaSeconds;
		if (DownTime <= 0.f)
		{
			bDown = false;
		}
	}
	AnimateStride(DeltaSeconds);
}
