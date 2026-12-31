#pragma once

#include "CoreMinimal.h"
#include "GameFramework/PlayerController.h"
#include "N9PlayerController.generated.h"

class UN9HudWidget;
class AN9MissionDirector;
class AN9WantedSystem;

UCLASS()
class NINTH_API AN9PlayerController : public APlayerController
{
	GENERATED_BODY()

public:
	AN9PlayerController();
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;
	virtual void SetupInputComponent() override;

	void BindDirectors(AN9MissionDirector* InMissions, AN9WantedSystem* InWanted);

	UPROPERTY() TObjectPtr<UN9HudWidget> Hud;
	UPROPERTY() TObjectPtr<AN9MissionDirector> Missions;
	UPROPERTY() TObjectPtr<AN9WantedSystem> Wanted;
};
