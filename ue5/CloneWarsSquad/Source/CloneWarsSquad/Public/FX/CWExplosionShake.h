#pragma once

#include "CoreMinimal.h"
#include "Camera/CameraShakeBase.h"
#include "CWExplosionShake.generated.h"

UCLASS()
class CLONEWARSSQUAD_API UCWExplosionShake : public UCameraShakeBase
{
	GENERATED_BODY()

public:
	UCWExplosionShake(const FObjectInitializer& ObjectInitializer);
};
