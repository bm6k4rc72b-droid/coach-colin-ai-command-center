#include "Law/N9WantedSystem.h"
#include "Core/N9GameState.h"
#include "Core/N9Visuals.h"
#include "Vehicle/N9Vehicle.h"
#include "AI/N9Pedestrian.h"
#include "AI/N9TrafficDirector.h"
#include "Player/N9Character.h"
#include "Kismet/GameplayStatics.h"
#include "Engine/StaticMeshActor.h"

AN9WantedSystem::AN9WantedSystem()
{
	PrimaryActorTick.bCanEverTick = true;
}

void AN9WantedSystem::Crime(float Points, const FVector& At)
{
	if (bHold)
	{
		return;
	}
	const int32 Was = Lamps;
	Heat = FMath::Min(5.99f, Heat + Points);
	Lamps = FMath::FloorToInt(Heat);
	LastSeen = At;
	SeenT = 3.f;
	bSeen = true;
	LostT = 0.f;
	if (Lamps > Was)
	{
		UE_LOG(LogTemp, Log, TEXT("Ninth wanted lamps %d"), Lamps);
	}
	SyncState();
}

void AN9WantedSystem::Clear()
{
	Heat = 0.f;
	Lamps = 0;
	bSeen = false;
	LostT = 0.f;
	for (AN9Vehicle* Unit : Units)
	{
		if (Unit) Unit->Destroy();
	}
	Units.Reset();
	for (AN9Pedestrian* Cop : Officers)
	{
		if (Cop) Cop->Destroy();
	}
	Officers.Reset();
	if (Helicopter)
	{
		Helicopter->Destroy();
		Helicopter = nullptr;
	}
	SyncState();
}

void AN9WantedSystem::SetHold(bool bHoldIn)
{
	bHold = bHoldIn;
}

void AN9WantedSystem::SyncState()
{
	if (AN9GameState* GS = GetWorld()->GetGameState<AN9GameState>())
	{
		GS->Lamps = Lamps;
		GS->Heat = Heat;
		GS->bSeen = bSeen;
		GS->SearchAt = LastSeen;
	}
}

bool AN9WantedSystem::CanSee(AN9Character* Hero) const
{
	if (!Hero) return false;
	for (AN9Vehicle* Unit : Units)
	{
		if (Unit && FVector::Dist(Unit->GetActorLocation(), Hero->GetActorLocation()) < 7500.f)
		{
			return true;
		}
	}
	for (AN9Pedestrian* Cop : Officers)
	{
		if (Cop && FVector::Dist(Cop->GetActorLocation(), Hero->GetActorLocation()) < 5000.f)
		{
			return true;
		}
	}
	if (Helicopter && FVector::Dist(Helicopter->GetActorLocation(), Hero->GetActorLocation()) < 7000.f)
	{
		return true;
	}
	return false;
}

void AN9WantedSystem::SpawnUnit()
{
	APawn* Player = UGameplayStatics::GetPlayerPawn(this, 0);
	if (!Player) return;
	const float Ang = FMath::FRandRange(0.f, 6.28f);
	const FVector At = LastSeen + FVector(FMath::Cos(Ang) * 8000.f, FMath::Sin(Ang) * 8000.f, 80.f);
	TArray<AActor*> Traffic;
	UGameplayStatics::GetAllActorsOfClass(GetWorld(), AN9TrafficDirector::StaticClass(), Traffic);
	AN9Vehicle* Unit = nullptr;
	if (Traffic.Num())
	{
		Unit = Cast<AN9TrafficDirector>(Traffic[0])->SpawnCar(At, 0.f, static_cast<uint8>(EN9VehicleKind::Police), false);
	}
	if (Unit)
	{
		Unit->bPolice = true;
		Unit->bSiren = true;
		Unit->bTraffic = true;
		Units.Add(Unit);
	}
}

void AN9WantedSystem::TickChase(float DeltaSeconds, AN9Character* Hero)
{
	const FVector Target = bSeen ? Hero->GetActorLocation() : LastSeen;
	for (AN9Vehicle* Unit : Units)
	{
		if (!Unit || Unit->IsWrecked()) continue;
		Unit->TrafficTarget = Target;
		Unit->bTraffic = true;
		if (FVector::Dist(Unit->GetActorLocation(), Hero->GetActorLocation()) < 900.f && !Hero->IsInVehicle())
		{
			FActorSpawnParameters Params;
			Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
			if (Officers.Num() < 5)
			{
				if (AN9Pedestrian* Cop = GetWorld()->SpawnActor<AN9Pedestrian>(Unit->GetActorLocation() + FVector(120, 0, 40), FRotator::ZeroRotator, Params))
				{
					Cop->Team = EN9Team::Police;
					Cop->SetFightTarget(Hero);
					Cop->Health = 90.f;
					Officers.Add(Cop);
				}
			}
			Unit->bTraffic = false;
		}
	}
	for (AN9Pedestrian* Cop : Officers)
	{
		if (!Cop || Cop->bDown) continue;
		Cop->SetFightTarget(Hero);
		if (Lamps < 3 && FVector::Dist(Cop->GetActorLocation(), Hero->GetActorLocation()) < 170.f && !Hero->IsInVehicle())
		{
			Hero->Hurt(8.f * DeltaSeconds);
		}
		else if (Lamps >= 3 && FVector::Dist(Cop->GetActorLocation(), Hero->GetActorLocation()) < 2200.f)
		{
			Hero->Hurt((Lamps >= 4 ? 10.f : 6.f) * DeltaSeconds);
		}
	}
}

void AN9WantedSystem::TickHeli(float DeltaSeconds, AN9Character* Hero)
{
	if (Lamps < 4)
	{
		return;
	}
	if (!Helicopter)
	{
		Helicopter = UN9Visuals::SpawnProp(GetWorld(), UN9Visuals::Sphere(), Hero->GetActorLocation() + FVector(0, 0, 2800), FRotator::ZeroRotator, FVector(4.f, 8.f, 2.f), FLinearColor(0.08f, 0.1f, 0.14f), TEXT("N9Heli"), false);
	}
	if (!Helicopter) return;
	const FVector Want = (bSeen ? Hero->GetActorLocation() : LastSeen) + FVector(0, 0, 2600);
	Helicopter->SetActorLocation(FMath::VInterpTo(Helicopter->GetActorLocation(), Want, DeltaSeconds, 1.2f));
	if (Lamps >= 5 && bSeen)
	{
		Hero->Hurt(7.f * DeltaSeconds);
	}
}

void AN9WantedSystem::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	AN9Character* Hero = Cast<AN9Character>(UGameplayStatics::GetPlayerCharacter(this, 0));
	if (!Hero)
	{
		if (APawn* Pawn = UGameplayStatics::GetPlayerPawn(this, 0))
		{
			if (AN9Vehicle* Car = Cast<AN9Vehicle>(Pawn))
			{
				Hero = Car->Driver;
			}
		}
	}
	if (Lamps <= 0 || !Hero)
	{
		SyncState();
		return;
	}
	if (CanSee(Hero))
	{
		bSeen = true;
		SeenT = 3.f;
		LastSeen = Hero->GetActorLocation();
		LostT = 0.f;
	}
	else
	{
		SeenT -= DeltaSeconds;
		if (SeenT <= 0.f)
		{
			bSeen = false;
			LostT += DeltaSeconds;
			if (LostT > 8.f + Lamps * 6.f)
			{
				Clear();
				return;
			}
		}
	}
	SpawnT -= DeltaSeconds;
	const int32 Want = Lamps;
	Units.RemoveAll([](AN9Vehicle* U) { return !IsValid(U); });
	if (SpawnT <= 0.f && Units.Num() < Want)
	{
		SpawnT = FMath::Max(1.4f, 5.f - Lamps * 0.6f);
		SpawnUnit();
	}
	TickChase(DeltaSeconds, Hero);
	TickHeli(DeltaSeconds, Hero);
	SyncState();
}
