#pragma once

#include "CoreMinimal.h"
#include "GameFramework/SaveGame.h"
#include "Core/CWTypes.h"
#include "CWSaveGame.generated.h"

UCLASS()
class CLONEWARSSQUAD_API UCWSaveGame : public USaveGame
{
	GENERATED_BODY()

public:
	UPROPERTY(SaveGame)
	int32 SaveVersion = 1;

	UPROPERTY(SaveGame)
	TArray<FCWCloneMind> Squad;

	UPROPERTY(SaveGame)
	int32 MissionsCompleted = 0;

	UPROPERTY(SaveGame)
	int32 LoudWins = 0;

	UPROPERTY(SaveGame)
	int32 QuietWins = 0;

	UPROPERTY(SaveGame)
	bool bUseLumen = false;

	UPROPERTY(SaveGame)
	ECWPlayerKit LastKit = ECWPlayerKit::Jedi;
};
