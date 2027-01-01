#pragma once

#include "CoreMinimal.h"
#include "UObject/Interface.h"
#include "Core/ORTypes.h"
#include "ORDamageable.generated.h"

UINTERFACE(MinimalAPI, BlueprintType)
class UORDamageable : public UInterface
{
	GENERATED_BODY()
};

class OUTERRIM_API IORDamageable
{
	GENERATED_BODY()

public:
	virtual void ApplyORDamage(const FORHitInfo& Hit, AActor* DamageInstigator) = 0;
	virtual bool IsORAlive() const = 0;
	virtual EORTeam GetORTeam() const = 0;
	virtual FVector GetORAimPoint() const = 0;
};
