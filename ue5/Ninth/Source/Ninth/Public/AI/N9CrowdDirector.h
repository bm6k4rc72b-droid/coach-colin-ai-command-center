#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "N9CrowdDirector.generated.h"

class AN9Pedestrian;

UCLASS()
class NINTH_API AN9CrowdDirector : public AActor
{
	GENERATED_BODY()

public:
	AN9CrowdDirector();
	virtual void Tick(float DeltaSeconds) override;
	void ScareNear(const FVector& At, float Radius);

	UPROPERTY() TArray<TObjectPtr<AN9Pedestrian>> People;
	int32 WantedCount = 28;
	float SpawnT = 0.f;
};
