#pragma once

#include "CoreMinimal.h"
#include "AIController.h"
#include "Core/CWTypes.h"
#include "CWSquadAIController.generated.h"

class ACWCloneCharacter;
class ACWDroidCharacter;

UCLASS()
class CLONEWARSSQUAD_API ACWSquadAIController : public AAIController
{
	GENERATED_BODY()

public:
	ACWSquadAIController();

	virtual void OnPossess(APawn* InPawn) override;
	virtual void Tick(float DeltaSeconds) override;

	void IssueOrder(ECWOrder Order, AActor* Focus, const FVector& Location);
	void SetHoldFire(bool bHold);

	UPROPERTY(BlueprintReadOnly)
	ECWOrder Order = ECWOrder::Follow;

protected:
	ACWCloneCharacter* Clone() const;
	AActor* FindThreat() const;
	AActor* FindTerminal() const;
	AActor* FindTower() const;
	bool FindCover(const FVector& Threat, FVector& OutCover) const;
	void MoveToPoint(const FVector& Point, float Accept = 90.f);
	void TickFollow(float Dt);
	void TickHold(float Dt);
	void TickCover(float Dt);
	void TickSuppress(float Dt);
	void TickFlank(float Dt);
	void TickBreach(float Dt);
	void TickHack(float Dt);
	void TickFocus(float Dt);
	void MaybeShoot(AActor* Threat);

	TWeakObjectPtr<AActor> FocusActor;
	FVector OrderLocation = FVector::ZeroVector;
	FVector CoverPoint = FVector::ZeroVector;
	float RepathTimer = 0.f;
	float OrderAge = 0.f;
	float BreachTimer = 0.f;
	bool bHoldFire = true;
	bool bReached = false;
	int32 FollowSlot = 0;
};
