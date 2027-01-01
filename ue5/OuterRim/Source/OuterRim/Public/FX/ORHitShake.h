#pragma once

#include "CoreMinimal.h"
#include "Camera/CameraShakeBase.h"
#include "ORHitShake.generated.h"

UCLASS()
class OUTERRIM_API UORHitShake : public UCameraShakeBase
{
	GENERATED_BODY()

public:
	UORHitShake(const FObjectInitializer& ObjectInitializer);
};
