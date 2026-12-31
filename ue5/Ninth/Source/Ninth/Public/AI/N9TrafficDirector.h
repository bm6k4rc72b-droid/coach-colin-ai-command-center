#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "N9TrafficDirector.generated.h"

class AN9Vehicle;

UCLASS()
class NINTH_API AN9TrafficDirector : public AActor
{
	GENERATED_BODY()

public:
	AN9TrafficDirector();
	virtual void Tick(float DeltaSeconds) override;
	AN9Vehicle* SpawnCar(const FVector& At, float Yaw, uint8 Kind, bool bTraffic);

	UPROPERTY() TArray<TObjectPtr<AN9Vehicle>> Cars;
	int32 WantedTraffic = 18;
	int32 WantedParked = 16;
	float SpawnT = 0.f;
};
