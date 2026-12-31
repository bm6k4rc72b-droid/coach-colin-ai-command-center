#include "Combat/CWBlasterBolt.h"
#include "Core/CWDamageable.h"
#include "Core/CWVisuals.h"
#include "Player/CWJediCharacter.h"
#include "Components/SphereComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/PointLightComponent.h"
#include "GameFramework/ProjectileMovementComponent.h"

ACWBlasterBolt::ACWBlasterBolt()
{
	PrimaryActorTick.bCanEverTick = true;

	Collision = CreateDefaultSubobject<USphereComponent>(TEXT("Collision"));
	Collision->InitSphereRadius(8.f);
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
	Mesh->SetRelativeScale3D(FVector(0.18f, 0.06f, 0.06f));

	Glow = CreateDefaultSubobject<UPointLightComponent>(TEXT("Glow"));
	Glow->SetupAttachment(RootComponent);
	Glow->SetIntensity(2500.f);
	Glow->SetAttenuationRadius(180.f);
	Glow->SetCastShadows(false);

	Movement = CreateDefaultSubobject<UProjectileMovementComponent>(TEXT("Movement"));
	Movement->UpdatedComponent = Collision;
	Movement->InitialSpeed = 4200.f;
	Movement->MaxSpeed = 5200.f;
	Movement->bRotationFollowsVelocity = true;
	Movement->ProjectileGravityScale = 0.f;
	Movement->bShouldBounce = false;

	InitialLifeSpan = 3.2f;
}

void ACWBlasterBolt::BeginPlay()
{
	Super::BeginPlay();
	if (UStaticMesh* Sphere = UCWVisuals::Sphere())
	{
		Mesh->SetStaticMesh(Sphere);
	}
	Collision->OnComponentHit.AddDynamic(this, &ACWBlasterBolt::OnHit);
	Collision->OnComponentBeginOverlap.AddDynamic(this, &ACWBlasterBolt::OnOverlap);
}

void ACWBlasterBolt::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (Team != ECWTeam::Separatist || bDeflected)
	{
		return;
	}
	if (ACWJediCharacter* Jedi = Cast<ACWJediCharacter>(GetWorld()->GetFirstPlayerController() ? GetWorld()->GetFirstPlayerController()->GetPawn() : nullptr))
	{
		Jedi->TryDeflectBolt(this);
	}
}

void ACWBlasterBolt::InitBolt(const FVector& Direction, ECWTeam InTeam, AActor* InShooter, float InDamage, float Speed, const FLinearColor& Color)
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
	if (UMaterialInstanceDynamic* MID = UCWVisuals::Tint(Mesh, Color, 12.f))
	{
		Mesh->SetMaterial(0, MID);
	}
	if (InShooter)
	{
		Collision->IgnoreActorWhenMoving(InShooter, true);
	}
}

void ACWBlasterBolt::Deflect(AActor* NewShooter, const FVector& NewDirection)
{
	bDeflected = true;
	Team = ECWTeam::Republic;
	Shooter = NewShooter;
	const FVector Dir = NewDirection.GetSafeNormal();
	Movement->Velocity = Dir * 4800.f;
	SetActorRotation(Dir.Rotation());
	Glow->SetLightColor(FLinearColor(0.25f, 0.55f, 1.f));
	if (UMaterialInstanceDynamic* MID = UCWVisuals::Tint(Mesh, FLinearColor(0.3f, 0.6f, 1.f), 14.f))
	{
		Mesh->SetMaterial(0, MID);
	}
	if (NewShooter)
	{
		Collision->IgnoreActorWhenMoving(NewShooter, true);
	}
}

void ACWBlasterBolt::OnHit(UPrimitiveComponent* HitComp, AActor* Other, UPrimitiveComponent* OtherComp, FVector NormalImpulse, const FHitResult& Hit)
{
	ResolveHit(Other, GetVelocity().GetSafeNormal());
}

void ACWBlasterBolt::OnOverlap(UPrimitiveComponent* Overlapped, AActor* Other, UPrimitiveComponent* OtherComp, int32 BodyIndex, bool bFromSweep, const FHitResult& Sweep)
{
	ResolveHit(Other, GetVelocity().GetSafeNormal());
}

void ACWBlasterBolt::ResolveHit(AActor* Other, const FVector& HitDir)
{
	if (!Other || Other == this || Other == Shooter.Get())
	{
		return;
	}
	if (ICWDamageable* Dmg = Cast<ICWDamageable>(Other))
	{
		if (Dmg->GetCWTeam() == Team && !bDeflected)
		{
			return;
		}
		Dmg->ApplyCWDamage(Damage, Shooter.Get(), HitDir, bDeflected);
		Destroy();
		return;
	}
	if (Other->ActorHasTag(TEXT("CWBuilt")) || Other->IsA(AActor::StaticClass()))
	{
		Destroy();
	}
}
