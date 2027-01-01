#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "ORGameMode.generated.h"

class AORMissionDirector;

UCLASS()
class OUTERRIM_API AORGameMode : public AGameModeBase
{
	GENERATED_BODY()

public:
	AORGameMode();
	virtual void BeginPlay() override;
	virtual void RestartPlayer(AController* NewPlayer) override;

	UPROPERTY()
	TObjectPtr<AORMissionDirector> Director;
};
