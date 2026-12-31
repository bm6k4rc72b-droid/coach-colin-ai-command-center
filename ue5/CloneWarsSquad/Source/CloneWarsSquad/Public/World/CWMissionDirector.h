#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Core/CWTypes.h"
#include "CWMissionDirector.generated.h"

class ACWWorldBuilder;
class ACWCloneCharacter;
class ACWJediCharacter;

UCLASS()
class CLONEWARSSQUAD_API ACWMissionDirector : public AActor
{
	GENERATED_BODY()

public:
	ACWMissionDirector();
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

	UFUNCTION(BlueprintCallable)
	void ConfirmLoadout(ECWPlayerKit Kit);

	UFUNCTION(BlueprintCallable)
	void IssueParsedOrder(const FCWParsedOrder& Parsed);

	UFUNCTION(BlueprintCallable)
	void IssueWheelOrder(ECWOrder Order);

	ACWWorldBuilder* GetBuilder() const { return Builder; }

	TArray<ACWCloneCharacter*> GetSquad() const;

protected:
	void SpawnSquad();
	void SpawnDroids();
	void TickMission();
	void FinishMission(bool bQuiet);
	ACWCloneCharacter* BestFor(ECWOrder Order) const;
	void ApplyOrderTo(ACWCloneCharacter* Clone, ECWOrder Order);

	UPROPERTY()
	TObjectPtr<ACWWorldBuilder> Builder;

	UPROPERTY()
	TArray<TObjectPtr<ACWCloneCharacter>> Squad;

	bool bMissionLive = false;
	float MissionTime = 0.f;
};
