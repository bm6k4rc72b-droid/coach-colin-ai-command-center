#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "CWGameMode.generated.h"

class ACWMissionDirector;

UCLASS()
class CLONEWARSSQUAD_API ACWGameMode : public AGameModeBase
{
	GENERATED_BODY()

public:
	ACWGameMode();
	virtual void BeginPlay() override;
	virtual void RestartPlayer(AController* NewPlayer) override;

	UPROPERTY()
	TObjectPtr<ACWMissionDirector> Director;
};
