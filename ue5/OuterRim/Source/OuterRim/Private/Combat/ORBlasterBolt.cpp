#include "Combat/ORBlasterBolt.h"
#include "Core/ORDamageable.h"
#include "Core/ORVisuals.h"
#include "Player/ORJediCharacter.h"
#include "FX/ORVFX.h"
#include "Components/SphereComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/PointLightComponent.h"
#include "GameFramework/ProjectileMovementComponent.h"
#include "Kismet/GameplayStatics.h"

AORBlasterBolt::AORBlasterBolt()
{
	PrimaryActorTick.bCanEverTick = true;

	Collision = CreateDefaultSubobject<USphereComponent>(TEXT("Collision"));
	Collision->InitSphereRadius(10.f);
	Collision->SetCollisionEnabled(ECollisionEnabled::QueryOnly);
	Collision->SetCollisionObjectType(ECC_WorldDynamic);
	Collision->SetCollisionResponseToAllChannels(ECR_Overlap);
	Collision->SetCollisionResponseToChannel(ECC_WorldStatic, ECR_Block);
	Collision->SetCollisionResponseToChannel(ECC_Camera, ECR_Ignore);
	Collision->SetNotifyRigidBodyCollision(true);
	Collision->SetGenerateOverlapEvents(true);
	RootComponent = Collision;

	Mesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Mesh"));
	Mesh->SetupAttachment(RootComponent);
	Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	Mesh->SetRelativeScale3D(FVector(0.22f, 0.06f, 0.06f));

	Glow = CreateDefaultSubobject<UPointLightComponent>(TEXT("Glow"));
	Glow->SetupAttachment(RootComponent);
	Glow->SetIntensity(1800.f);
	Glow->SetAttenuationRadius(160.f);
	Glow->SetCastShadows(false);
	Glow->SetMobility(EComponentMobility::Movable);

	Movement = CreateDefaultSubobject<UProjectileMovementComponent>(TEXT("Movement"));
	Movement->UpdatedComponent = Collision;
	Movement->InitialSpeed = 3800.f;
	Movement->MaxSpeed = 5200.f;
	Movement->bRotationFollowsVelocity = true;
	Movement->ProjectileGravityScale = 0.f;

	InitialLifeSpan = 3.4f;
}

void AORBlasterBolt::BeginPlay()
{
	Super::BeginPlay();
	if (UStaticMesh* Sphere = UORVisuals::Sphere())
	{
		Mesh->SetStaticMesh(Sphere);
	}
	Collision->OnComponentHit.AddDynamic(this, &AORBlasterBolt::OnHit);
	Collision->OnComponentBeginOverlap.AddDynamic(this, &AORBlasterBolt::OnOverlap);
}

void AORBlasterBolt::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (Team != EORTeam::Separatist || bDeflected)
	{
		return;
	}
	if (APlayerController* PC = GetWorld() ? GetWorld()->GetFirstPlayerController() : nullptr)
	{
		if (AORJediCharacter* Jedi = Cast<AORJediCharacter>(PC->GetPawn()))
		{
			Jedi->TryDeflectBolt(this);
		}
	}
}

void AORBlasterBolt::InitBolt(const FVector& Direction, EORTeam InTeam, AActor* InShooter, float InDamage, float Speed, const FLinearColor& Color)
{
	Team = InTeam;
	Shooter = InShooter;
	Damage = InDamage;
	const FVector Dir = Direction.GetSafeNormal();
	SetActorRotation(Dir.Rotation());
	Movement->Velocity = Dir * Speed;
	Movement->InitialSpeed = Speed;
	Movement->MaxSpeed = Speed + 400.f;
	Glow->SetLightColor(Color);
	if (UMaterialInstanceDynamic* MID = UORVisuals::Tint(Mesh, Color, 14.f))
	{
		Mesh->SetMaterial(0, MID);
	}
}

void AORBlasterBolt::Deflect(AActor* NewShooter, const FVector& NewDir, bool bPerfect)
{
	bDeflected = true;
	Team = EORTeam::Republic;
	Shooter = NewShooter;
	Damage *= bPerfect ? 2.4f : 1.f;
	const FVector Dir = NewDir.GetSafeNormal();
	SetActorRotation(Dir.Rotation());
	Movement->Velocity = Dir * 4600.f;
	UORVFX::ParryFlash(GetWorld(), GetActorLocation());
}

void AORBlasterBolt::OnHit(UPrimitiveComponent* HitComp, AActor* Other, UPrimitiveComponent* OtherComp, FVector NormalImpulse, const FHitResult& Hit)
{
	if (Other && Other != Shooter.Get())
	{
		if (IORDamageable* Dmg = Cast<IORDamageable>(Other))
		{
			FORHitInfo Info;
			Info.Amount = Damage;
			Info.bBolt = true;
			Info.Direction = GetVelocity().GetSafeNormal();
			Dmg->ApplyORDamage(Info, Shooter.Get());
		}
	}
	UORVFX::Burst(GetWorld(), GetActorLocation(), FLinearColor(1.f, 0.3f, 0.15f), 0.6f);
	Destroy();
}

void AORBlasterBolt::OnOverlap(UPrimitiveComponent* Overlapped, AActor* Other, UPrimitiveComponent* OtherComp, int32 BodyIndex, bool bFromSweep, const FHitResult& Sweep)
{
	if (!Other || Other == this || Other == Shooter.Get())
	{
		return;
	}
	if (IORDamageable* Dmg = Cast<IORDamageable>(Other))
	{
		if (Dmg->GetORTeam() == Team)
		{
			return;
		}
		FORHitInfo Info;
		Info.Amount = Damage;
		Info.bBolt = true;
		Info.Direction = GetVelocity().GetSafeNormal();
		Dmg->ApplyORDamage(Info, Shooter.Get());
		UORVFX::Burst(GetWorld(), GetActorLocation(), Team == EORTeam::Republic ? FLinearColor(0.3f, 0.6f, 1.f) : FLinearColor(1.f, 0.25f, 0.12f), 0.7f);
		Destroy();
	}
}
