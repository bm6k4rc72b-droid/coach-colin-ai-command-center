#pragma once

#include "CoreMinimal.h"
#include "UObject/Interface.h"
#include "Core/CWTypes.h"
#include "CWDamageable.generated.h"

UINTERFACE(MinimalAPI, BlueprintType)
class UCWDamageable : public UInterface
{
	GENERATED_BODY()
};

class CLONEWARSSQUAD_API ICWDamageable
{
	GENERATED_BODY()

public:
	virtual void ApplyCWDamage(float Amount, AActor* DamageInstigator, const FVector& HitDirection, bool bDeflectedBolt) = 0;
	virtual bool IsCWAlive() const = 0;
	virtual ECWTeam GetCWTeam() const = 0;
	virtual FVector GetCWAimPoint() const = 0;
};
