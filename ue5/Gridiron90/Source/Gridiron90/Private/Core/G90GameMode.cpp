#include "Core/G90GameMode.h"
#include "Core/G90GameState.h"
#include "Core/G90GameInstance.h"
#include "Camera/G90CameraPawn.h"
#include "Player/G90PlayerController.h"
#include "World/G90MatchDirector.h"
#include "Gridiron90.h"

AG90GameMode::AG90GameMode()
{
	DefaultPawnClass = AG90CameraPawn::StaticClass();
	PlayerControllerClass = AG90PlayerController::StaticClass();
	GameStateClass = AG90GameState::StaticClass();
}

void AG90GameMode::BeginPlay()
{
	Super::BeginPlay();
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	Director = GetWorld()->SpawnActor<AG90MatchDirector>(FVector::ZeroVector, FRotator::ZeroRotator, Params);
	if (AG90PlayerController* PC = Cast<AG90PlayerController>(GetWorld()->GetFirstPlayerController()))
	{
		PC->BindDirector(Director);
	}
	UE_LOG(LogGridiron90, Log, TEXT("Gridiron 90 game mode started."));
}

void AG90GameMode::RestartPlayer(AController* NewPlayer)
{
	Super::RestartPlayer(NewPlayer);
	if (AG90PlayerController* PC = Cast<AG90PlayerController>(NewPlayer))
	{
		if (Director)
		{
			PC->BindDirector(Director);
		}
	}
}
