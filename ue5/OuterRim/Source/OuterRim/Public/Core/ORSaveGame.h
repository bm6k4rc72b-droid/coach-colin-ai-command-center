#pragma once

#include "CoreMinimal.h"
#include "GameFramework/SaveGame.h"
#include "Core/ORTypes.h"
#include "ORSaveGame.generated.h"

UCLASS()
class OUTERRIM_API UORSaveGame : public USaveGame
{
	GENERATED_BODY()

public:
	UPROPERTY()
	EORJediId Jedi = EORJediId::Anakin;

	UPROPERTY()
	int32 Checkpoint = 0;

	UPROPERTY()
	int32 Level = 1;

	UPROPERTY()
	int32 XP = 0;

	UPROPERTY()
	int32 Bacta = 2;

	UPROPERTY()
	TArray<int32> ClearedBattles;

	UPROPERTY()
	bool bUseLumen = false;

	UPROPERTY()
	bool bStoryDone = false;
};
