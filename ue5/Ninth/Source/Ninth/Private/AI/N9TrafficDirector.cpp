#include "AI/N9TrafficDirector.h"
#include "Vehicle/N9Vehicle.h"
#include "Kismet/GameplayStatics.h"

AN9TrafficDirector::AN9TrafficDirector()
{
	PrimaryActorTick.bCanEverTick = true;
}

AN9Vehicle* AN9TrafficDirector::SpawnCar(const FVector& At, float Yaw, uint8 Kind, bool bTraffic)
{
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	AN9Vehicle* Car = GetWorld()->SpawnActor<AN9Vehicle>(At, FRotator(0.f, Yaw, 0.f), Params);
	if (!Car)
	{
		return nullptr;
	}
	const FLinearColor Paint(FMath::FRandRange(0.08f, 0.8f), FMath::FRandRange(0.08f, 0.7f), FMath::FRandRange(0.08f, 0.7f));
	Car->SetupKind(static_cast<EN9VehicleKind>(Kind), Kind == 1 ? FLinearColor(0.8f, 0.42f, 0.02f) : Kind == 4 ? FLinearColor(0.7f, 0.72f, 0.74f) : Paint);
	Car->bTraffic = bTraffic;
	Cars.Add(Car);
	return Car;
}

void AN9TrafficDirector::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	SpawnT -= DeltaSeconds;
	APawn* Player = UGameplayStatics::GetPlayerPawn(this, 0);
	if (!Player)
	{
		return;
	}
	Cars.RemoveAll([](AN9Vehicle* C) { return !IsValid(C); });
	int32 Moving = 0;
	for (AN9Vehicle* Car : Cars)
	{
		if (Car && Car->bTraffic) ++Moving;
	}
	if (SpawnT <= 0.f && Moving < WantedTraffic)
	{
		SpawnT = 0.5f;
		const FVector Origin = Player->GetActorLocation();
		const float Ang = FMath::FRandRange(0.f, 6.28f);
		const float Dist = FMath::FRandRange(3500.f, 9000.f);
		const FVector At = Origin + FVector(FMath::Cos(Ang) * Dist, FMath::Sin(Ang) * Dist, 80.f);
		if (AN9Vehicle* Car = SpawnCar(At, FMath::RadiansToDegrees(Ang) + 90.f, FMath::RandRange(0, 3), true))
		{
			Car->TrafficTarget = Origin + FVector(FMath::FRandRange(-4000.f, 4000.f), FMath::FRandRange(-4000.f, 4000.f), 0.f);
			Car->Cruise = FMath::FRandRange(900.f, 1400.f);
		}
	}
	for (int32 i = Cars.Num() - 1; i >= 0; --i)
	{
		AN9Vehicle* Car = Cars[i];
		if (!Car) continue;
		if (!Car->bOccupied && FVector::Dist(Car->GetActorLocation(), Player->GetActorLocation()) > 20000.f)
		{
			Car->Destroy();
			Cars.RemoveAt(i);
			continue;
		}
		if (Car->bTraffic && FVector::Dist2D(Car->GetActorLocation(), Car->TrafficTarget) < 400.f)
		{
			Car->TrafficTarget = Player->GetActorLocation() + FVector(FMath::FRandRange(-5000.f, 5000.f), FMath::FRandRange(-5000.f, 5000.f), 0.f);
		}
	}
}
