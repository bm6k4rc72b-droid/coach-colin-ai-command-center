#pragma once

#include "CoreMinimal.h"
#include "Camera/CameraShakeBase.h"
#include "G90HitShake.generated.h"

UCLASS()
class GRIDIRON90_API UG90HitShake : public UCameraShakeBase
{
	GENERATED_BODY()

public:
	UG90HitShake(const FObjectInitializer& ObjectInitializer);
};
