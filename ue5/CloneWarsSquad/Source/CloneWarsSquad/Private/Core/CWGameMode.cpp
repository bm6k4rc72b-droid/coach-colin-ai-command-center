#include "Core/CWGameMode.h"
#include "Core/CWGameState.h"
#include "Player/CWJediCharacter.h"
#include "Player/CWPlayerController.h"
#include "World/CWMissionDirector.h"
#include "CloneWarsSquad.h"

ACWGameMode::ACWGameMode()
{
	DefaultPawnClass = ACWJediCharacter::StaticClass();
	PlayerControllerClass = ACWPlayerController::StaticClass();
	GameStateClass = ACWGameState::StaticClass();
}

void ACWGameMode::BeginPlay()
{
	Super::BeginPlay();
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	Director = GetWorld()->SpawnActor<ACWMissionDirector>(FVector::ZeroVector, FRotator::ZeroRotator, Params);
	if (ACWPlayerController* PC = Cast<ACWPlayerController>(GetWorld()->GetFirstPlayerController()))
	{
		PC->BindDirector(Director);
	}
	UE_LOG(LogCloneWars, Log, TEXT("Clone Wars Squad game mode started."));
}

void ACWGameMode::RestartPlayer(AController* NewPlayer)
{
	Super::RestartPlayer(NewPlayer);
	if (ACWPlayerController* PC = Cast<ACWPlayerController>(NewPlayer))
	{
		if (Director)
		{
			PC->BindDirector(Director);
		}
	}
}
