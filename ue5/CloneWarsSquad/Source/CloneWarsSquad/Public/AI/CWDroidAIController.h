#pragma once

#include "CoreMinimal.h"
#include "AIController.h"
#include "CWDroidAIController.generated.h"

class ACWDroidCharacter;

UCLASS()
class CLONEWARSSQUAD_API ACWDroidAIController : public AAIController
{
	GENERATED_BODY()

public:
	ACWDroidAIController();
	virtual void Tick(float DeltaSeconds) override;

protected:
	AActor* PickRepublicTarget() const;
	bool CanSee(AActor* Target) const;
	void Investigate(const FVector& Loc);

	float SenseTimer = 0.f;
	float PatrolTimer = 0.f;
	FVector Home = FVector::ZeroVector;
	bool bHasHome = false;
};
