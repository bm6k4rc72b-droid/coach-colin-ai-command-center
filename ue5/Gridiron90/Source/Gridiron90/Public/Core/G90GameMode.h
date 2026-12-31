#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "G90GameMode.generated.h"

class AG90MatchDirector;

UCLASS()
class GRIDIRON90_API AG90GameMode : public AGameModeBase
{
	GENERATED_BODY()

public:
	AG90GameMode();
	virtual void BeginPlay() override;
	virtual void RestartPlayer(AController* NewPlayer) override;

	UPROPERTY()
	TObjectPtr<AG90MatchDirector> Director;
};
