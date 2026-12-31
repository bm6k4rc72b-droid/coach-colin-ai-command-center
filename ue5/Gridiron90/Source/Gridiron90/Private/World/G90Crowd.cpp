#include "World/G90Crowd.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Core/G90Visuals.h"
#include "Core/G90Roster.h"

AG90Crowd::AG90Crowd()
{
	PrimaryActorTick.bCanEverTick = true;
	Bodies = CreateDefaultSubobject<UInstancedStaticMeshComponent>(TEXT("Bodies"));
	SetRootComponent(Bodies);
	Bodies->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	Bodies->SetCastShadow(false);
	Heads = CreateDefaultSubobject<UInstancedStaticMeshComponent>(TEXT("Heads"));
	Heads->SetupAttachment(Bodies);
	Heads->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	Heads->SetCastShadow(false);
}

void AG90Crowd::BeginPlay()
{
	Super::BeginPlay();
}

void AG90Crowd::BuildCrowd(EG90TeamId Stadium, bool bHighQuality)
{
	if (UStaticMesh* Cyl = UG90Visuals::Cylinder())
	{
		Bodies->SetStaticMesh(Cyl);
	}
	if (UStaticMesh* Sph = UG90Visuals::Sphere())
	{
		Heads->SetStaticMesh(Sph);
	}
	const FG90TeamInfo Info = UG90Roster::Team(Stadium);
	if (UMaterialInstanceDynamic* BodyMID = UG90Visuals::Tint(this, Info.Primary))
	{
		Bodies->SetMaterial(0, BodyMID);
	}
	if (UMaterialInstanceDynamic* HeadMID = UG90Visuals::Tint(this, FLinearColor(0.62f, 0.46f, 0.34f)))
	{
		Heads->SetMaterial(0, HeadMID);
	}

	Bodies->ClearInstances();
	Heads->ClearInstances();
	RestBodies.Reset();
	RestHeads.Reset();
	Phase.Reset();

	const int32 Rows = bHighQuality ? 10 : 6;
	const int32 Seats = bHighQuality ? 72 : 42;
	const float Inner = 6200.f;
	for (int32 Ring = 0; Ring < Rows; ++Ring)
	{
		const float Radius = Inner + Ring * 280.f;
		const float Height = 180.f + Ring * 160.f;
		for (int32 S = 0; S < Seats; ++S)
		{
			if (!bHighQuality && (S + Ring) % 2 == 0)
			{
				continue;
			}
			const float Ang = (2.f * PI * S) / Seats + Ring * 0.04f;
			const FVector Loc(FMath::Cos(Ang) * Radius, FMath::Sin(Ang) * Radius * 0.72f, Height);
			const FRotator Rot(0.f, FMath::RadiansToDegrees(Ang) + 180.f, 0.f);
			FTransform Body(Rot, Loc, FVector(0.28f, 0.22f, 0.55f));
			FTransform Head(Rot, Loc + FVector(0, 0, 62.f), FVector(0.22f, 0.22f, 0.22f));
			Bodies->AddInstance(Body, true);
			Heads->AddInstance(Head, true);
			RestBodies.Add(Body);
			RestHeads.Add(Head);
			Phase.Add(FMath::FRandRange(0.f, 6.28f));
		}
	}
}

void AG90Crowd::SetHype(float InHype)
{
	Hype = FMath::Clamp(InHype, 0.05f, 1.f);
}

void AG90Crowd::React(float Burst)
{
	Hype = FMath::Clamp(Hype + Burst, 0.05f, 1.f);
	ReactTimer = 1.4f;
}

void AG90Crowd::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	Time += DeltaSeconds;
	ReactTimer = FMath::Max(0.f, ReactTimer - DeltaSeconds);
	const float Amp = 8.f + Hype * 22.f + ReactTimer * 18.f;
	const int32 N = RestBodies.Num();
	for (int32 i = 0; i < N; ++i)
	{
		const float Bob = FMath::Sin(Time * (2.2f + Hype * 3.f) + Phase[i]) * Amp;
		FTransform Body = RestBodies[i];
		FTransform Head = RestHeads[i];
		Body.AddToTranslation(FVector(0, 0, Bob));
		Head.AddToTranslation(FVector(0, 0, Bob + ReactTimer * 10.f));
		Bodies->UpdateInstanceTransform(i, Body, true, false, true);
		Heads->UpdateInstanceTransform(i, Head, true, false, true);
	}
	if (N > 0)
	{
		Bodies->MarkRenderStateDirty();
		Heads->MarkRenderStateDirty();
	}
}
