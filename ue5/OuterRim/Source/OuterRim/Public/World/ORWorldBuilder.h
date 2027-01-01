#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "ORWorldBuilder.generated.h"

UCLASS()
class OUTERRIM_API AORWorldBuilder : public AActor
{
	GENERATED_BODY()

public:
	AORWorldBuilder();
	virtual void BeginPlay() override;
	void BuildChristophsis();
	void BuildLighting();

	static bool LevelLooksBuilt(UWorld* World);
};
