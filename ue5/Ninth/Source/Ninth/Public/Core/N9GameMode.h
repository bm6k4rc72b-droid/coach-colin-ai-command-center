#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "N9GameMode.generated.h"

class AN9CityBuilder;
class AN9MissionDirector;
class AN9WantedSystem;
class AN9DayNight;
class AN9CrowdDirector;
class AN9TrafficDirector;
class AN9AudioDirector;
class AN9Character;

UCLASS()
class NINTH_API AN9GameMode : public AGameModeBase
{
	GENERATED_BODY()

public:
	AN9GameMode();
	virtual void BeginPlay() override;
	virtual void RestartPlayer(AController* NewPlayer) override;

	UPROPERTY() TObjectPtr<AN9CityBuilder> City;
	UPROPERTY() TObjectPtr<AN9MissionDirector> Missions;
	UPROPERTY() TObjectPtr<AN9WantedSystem> Wanted;
	UPROPERTY() TObjectPtr<AN9DayNight> DayNight;
	UPROPERTY() TObjectPtr<AN9CrowdDirector> Crowd;
	UPROPERTY() TObjectPtr<AN9TrafficDirector> Traffic;
	UPROPERTY() TObjectPtr<AN9AudioDirector> Audio;
};
