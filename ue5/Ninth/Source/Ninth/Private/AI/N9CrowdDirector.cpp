#include "AI/N9CrowdDirector.h"
#include "AI/N9Pedestrian.h"
#include "World/N9CityBuilder.h"
#include "Kismet/GameplayStatics.h"
#include "Engine/World.h"

AN9CrowdDirector::AN9CrowdDirector()
{
	PrimaryActorTick.bCanEverTick = true;
}

void AN9CrowdDirector::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	SpawnT -= DeltaSeconds;
	APawn* Player = UGameplayStatics::GetPlayerPawn(this, 0);
	if (!Player)
	{
		return;
	}
	People.RemoveAll([](AN9Pedestrian* P) { return !IsValid(P); });
	if (SpawnT <= 0.f && People.Num() < WantedCount)
	{
		SpawnT = 0.4f;
		const FVector Origin = Player->GetActorLocation();
		const float Ang = FMath::FRandRange(0.f, 6.28f);
		const float Dist = FMath::FRandRange(1800.f, 7000.f);
		const FVector At = Origin + FVector(FMath::Cos(Ang) * Dist, FMath::Sin(Ang) * Dist, 100.f);
		FActorSpawnParameters Params;
		Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AdjustIfPossibleButAlwaysSpawn;
		if (AN9Pedestrian* Ped = GetWorld()->SpawnActor<AN9Pedestrian>(At, FRotator::ZeroRotator, Params))
		{
			Ped->WalkTarget = Origin + FVector(FMath::FRandRange(-2000.f, 2000.f), FMath::FRandRange(-2000.f, 2000.f), 0.f);
			People.Add(Ped);
		}
	}
	for (int32 i = People.Num() - 1; i >= 0; --i)
	{
		AN9Pedestrian* Ped = People[i];
		if (!Ped) continue;
		if (FVector::Dist(Ped->GetActorLocation(), Player->GetActorLocation()) > 14000.f)
		{
			Ped->Destroy();
			People.RemoveAt(i);
			continue;
		}
		if (FVector::Dist2D(Ped->GetActorLocation(), Ped->WalkTarget) < 120.f)
		{
			Ped->WalkTarget = Ped->GetActorLocation() + FVector(FMath::FRandRange(-2500.f, 2500.f), FMath::FRandRange(-2500.f, 2500.f), 0.f);
		}
	}
}

void AN9CrowdDirector::ScareNear(const FVector& At, float Radius)
{
	for (AN9Pedestrian* Ped : People)
	{
		if (Ped && FVector::Dist(Ped->GetActorLocation(), At) < Radius)
		{
			Ped->Scare(At);
		}
	}
}
