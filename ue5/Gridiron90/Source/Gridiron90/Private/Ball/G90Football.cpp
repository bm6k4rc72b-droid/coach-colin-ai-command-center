#include "Ball/G90Football.h"
#include "Components/SphereComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Core/G90Visuals.h"

AG90Football::AG90Football()
{
	PrimaryActorTick.bCanEverTick = true;
	Collision = CreateDefaultSubobject<USphereComponent>(TEXT("Collision"));
	Collision->InitSphereRadius(12.f);
	Collision->SetCollisionProfileName(TEXT("OverlapAllDynamic"));
	SetRootComponent(Collision);
	Mesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Mesh"));
	Mesh->SetupAttachment(Collision);
	Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
}

void AG90Football::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (Carrier.IsValid() && !bInAir)
	{
		SetActorLocation(Carrier->GetActorLocation() + FVector(18.f, 8.f, 40.f));
		return;
	}
	if (!bLive)
	{
		return;
	}
	FVector Vel = GetVelocity();
	if (bInAir)
	{
		// Movement is applied by MatchDirector through SetActorLocation for deterministic catches.
	}
	Mesh->AddLocalRotation(FRotator(0.f, 720.f * DeltaSeconds, 0.f));
}

void AG90Football::Place(const FVector& Location)
{
	Carrier.Reset();
	bLive = false;
	bInAir = false;
	SetActorLocation(Location);
	if (UStaticMesh* BallMesh = UG90Visuals::Sphere())
	{
		Mesh->SetStaticMesh(BallMesh);
		Mesh->SetRelativeScale3D(FVector(0.22f, 0.14f, 0.14f));
		if (UMaterialInstanceDynamic* MID = UG90Visuals::Tint(this, FLinearColor(0.42f, 0.22f, 0.12f)))
		{
			Mesh->SetMaterial(0, MID);
		}
	}
}

void AG90Football::AttachToCarrier(AActor* InCarrier)
{
	Carrier = InCarrier;
	bLive = true;
	bInAir = false;
}

void AG90Football::ThrowToward(const FVector& From, const FVector& Target, const FVector& TargetVel, float ThrowSkill)
{
	Carrier.Reset();
	bLive = true;
	bInAir = true;
	SetActorLocation(From);
}

void AG90Football::Kick(const FVector& From, const FVector& Velocity)
{
	Carrier.Reset();
	bLive = true;
	bInAir = true;
	SetActorLocation(From);
}

void AG90Football::Drop()
{
	Carrier.Reset();
	bInAir = false;
}
