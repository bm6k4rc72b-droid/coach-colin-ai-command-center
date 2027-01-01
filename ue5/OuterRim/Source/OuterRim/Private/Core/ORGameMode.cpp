#include "Core/ORGameMode.h"
#include "Core/ORGameState.h"
#include "Core/ORGameInstance.h"
#include "Player/ORJediCharacter.h"
#include "Player/ORPlayerController.h"
#include "World/ORMissionDirector.h"
#include "Core/ORTypes.h"
#include "Kismet/GameplayStatics.h"
#include "OuterRim.h"

AORGameMode::AORGameMode()
{
	DefaultPawnClass = AORJediCharacter::StaticClass();
	PlayerControllerClass = AORPlayerController::StaticClass();
	GameStateClass = AORGameState::StaticClass();
}

void AORGameMode::BeginPlay()
{
	Super::BeginPlay();
	TArray<AActor*> Existing;
	UGameplayStatics::GetAllActorsOfClass(GetWorld(), AORMissionDirector::StaticClass(), Existing);
	if (Existing.Num())
	{
		Director = Cast<AORMissionDirector>(Existing[0]);
	}
	else
	{
		FActorSpawnParameters Params;
		Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		Director = GetWorld()->SpawnActor<AORMissionDirector>(FVector::ZeroVector, FRotator::ZeroRotator, Params);
	}
	if (AORPlayerController* PC = Cast<AORPlayerController>(GetWorld()->GetFirstPlayerController()))
	{
		PC->BindDirector(Director);
	}
	const FString MapName = GetWorld()->GetMapName();
	if (MapName.Contains(TEXT("Battle3")) && Director)
	{
		Director->SpawnBoss(EORBossId::Dooku, FVector(800.f, 0.f, 140.f));
	}
	UE_LOG(LogOuterRim, Log, TEXT("Outer Rim game mode started on %s"), *MapName);
}

void AORGameMode::RestartPlayer(AController* NewPlayer)
{
	Super::RestartPlayer(NewPlayer);
	if (AORPlayerController* PC = Cast<AORPlayerController>(NewPlayer))
	{
		if (Director)
		{
			PC->BindDirector(Director);
		}
	}
}
