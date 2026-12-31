#include "World/N9AudioDirector.h"
#include "Core/N9GameState.h"
#include "Kismet/GameplayStatics.h"
#include "Sound/SoundBase.h"
#include "Ninth.h"

AN9AudioDirector::AN9AudioDirector()
{
	PrimaryActorTick.bCanEverTick = true;
}

const TArray<FString>& AN9AudioDirector::Stations()
{
	static TArray<FString> Names = {
		TEXT("Radio off"),
		TEXT("99.1 Low Tide"),
		TEXT("Block 1080"),
		TEXT("Goldtooth FM"),
		TEXT("Live Wire")
	};
	return Names;
}

void AN9AudioDirector::SetRadio(int32 Index)
{
	Station = (Index % Stations().Num() + Stations().Num()) % Stations().Num();
	StationName = Stations()[Station];
	if (AN9GameState* GS = GetWorld()->GetGameState<AN9GameState>())
	{
		GS->Radio = StationName;
	}
	PlayHook(TEXT("tune"), GetActorLocation());
}

void AN9AudioDirector::CycleRadio()
{
	SetRadio(Station + 1);
}

void AN9AudioDirector::PlayHook(FName Hook, const FVector& At)
{
	// Hooks only. Drop wavs at /Game/Audio/<Hook> later. Engine defaults are tried first.
	const FString Path = FString::Printf(TEXT("/Game/Audio/%s.%s"), *Hook.ToString(), *Hook.ToString());
	if (USoundBase* Sound = LoadObject<USoundBase>(nullptr, *Path))
	{
		UGameplayStatics::PlaySoundAtLocation(this, Sound, At);
		return;
	}
	UE_LOG(LogNinth, Verbose, TEXT("Audio hook %s (no wave assigned)"), *Hook.ToString());
}

void AN9AudioDirector::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (AN9GameState* GS = GetWorld()->GetGameState<AN9GameState>())
	{
		GS->Radio = StationName;
	}
}
