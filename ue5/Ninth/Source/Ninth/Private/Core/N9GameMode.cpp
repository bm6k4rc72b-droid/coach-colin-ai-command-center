#include "Core/N9GameMode.h"
#include "Core/N9GameState.h"
#include "Core/N9GameInstance.h"
#include "Player/N9Character.h"
#include "Player/N9PlayerController.h"
#include "World/N9CityBuilder.h"
#include "World/N9DayNight.h"
#include "World/N9AudioDirector.h"
#include "Mission/N9MissionDirector.h"
#include "Law/N9WantedSystem.h"
#include "AI/N9CrowdDirector.h"
#include "AI/N9TrafficDirector.h"
#include "Ninth.h"
#include "Kismet/GameplayStatics.h"

template <typename T>
static T* FindOrSpawn(UWorld* World)
{
	TArray<AActor*> Found;
	UGameplayStatics::GetAllActorsOfClass(World, T::StaticClass(), Found);
	if (Found.Num())
	{
		return Cast<T>(Found[0]);
	}
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	return World->SpawnActor<T>(FVector::ZeroVector, FRotator::ZeroRotator, Params);
}

AN9GameMode::AN9GameMode()
{
	DefaultPawnClass = AN9Character::StaticClass();
	PlayerControllerClass = AN9PlayerController::StaticClass();
	GameStateClass = AN9GameState::StaticClass();
}

void AN9GameMode::BeginPlay()
{
	Super::BeginPlay();
	UWorld* World = GetWorld();
	City = FindOrSpawn<AN9CityBuilder>(World);
	DayNight = FindOrSpawn<AN9DayNight>(World);
	Audio = FindOrSpawn<AN9AudioDirector>(World);
	Wanted = FindOrSpawn<AN9WantedSystem>(World);
	Missions = FindOrSpawn<AN9MissionDirector>(World);
	Crowd = FindOrSpawn<AN9CrowdDirector>(World);
	Traffic = FindOrSpawn<AN9TrafficDirector>(World);
	if (City)
	{
		City->BuildIfNeeded();
	}

	if (AN9GameState* GS = World->GetGameState<AN9GameState>())
	{
		if (UN9GameInstance* GI = GetGameInstance<UN9GameInstance>())
		{
			GS->Cash = GI->Cash;
			GS->Hour = GI->Hour;
			GS->Hero = GI->Hero;
		}
	}
	if (AN9PlayerController* PC = Cast<AN9PlayerController>(World->GetFirstPlayerController()))
	{
		PC->BindDirectors(Missions, Wanted);
		if (City && PC->GetPawn())
		{
			const FVector Home = City->Place(TEXT("nellHome"));
			if (!Home.IsNearlyZero())
			{
				PC->GetPawn()->SetActorLocation(Home + FVector(0.f, 0.f, 120.f));
			}
		}
	}
	UE_LOG(LogNinth, Log, TEXT("Ninth & Nowhere game mode started."));
}

void AN9GameMode::RestartPlayer(AController* NewPlayer)
{
	Super::RestartPlayer(NewPlayer);
	if (City)
	{
		if (APawn* Pawn = NewPlayer ? NewPlayer->GetPawn() : nullptr)
		{
			const FVector Home = City->Place(TEXT("nellHome"));
			if (!Home.IsNearlyZero())
			{
				Pawn->SetActorLocation(Home + FVector(0, 0, 120));
			}
		}
	}
	if (AN9PlayerController* PC = Cast<AN9PlayerController>(NewPlayer))
	{
		PC->BindDirectors(Missions, Wanted);
	}
}
