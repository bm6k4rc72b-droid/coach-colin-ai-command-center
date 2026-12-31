#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "N9DayNight.generated.h"

class ADirectionalLight;
class ASkyLight;
class ASkyAtmosphere;
class AExponentialHeightFog;

UCLASS()
class NINTH_API AN9DayNight : public AActor
{
	GENERATED_BODY()

public:
	AN9DayNight();
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

	UPROPERTY(BlueprintReadOnly) float Hour = 16.6f;
	UPROPERTY() TObjectPtr<ADirectionalLight> Sun;
	UPROPERTY() TObjectPtr<ASkyLight> Sky;
	UPROPERTY() TObjectPtr<ASkyAtmosphere> Atmosphere;
	UPROPERTY() TObjectPtr<AExponentialHeightFog> Fog;

protected:
	void EnsureLights();
	void ApplyHour();
};
