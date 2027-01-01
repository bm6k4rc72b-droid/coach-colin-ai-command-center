#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Core/ORTypes.h"
#include "ORMissionDirector.generated.h"

class AORJediCharacter;
class AORBossCharacter;
class AORWorldBuilder;

UCLASS()
class OUTERRIM_API AORMissionDirector : public AActor
{
	GENERATED_BODY()

public:
	AORMissionDirector();
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

	void StartMission();
	void StartCampaignBattle(int32 Index);
	void SpawnBoss(EORBossId Boss, const FVector& Location);
	FString GetBattleName(int32 Index) const;

	UPROPERTY()
	TObjectPtr<AORWorldBuilder> Builder;

	UPROPERTY()
	TObjectPtr<AORBossCharacter> ActiveBoss;

	EORMissionPhase Phase = EORMissionPhase::Loadout;
	int32 Checkpoint = 0;
	bool bAlliesSpawned = false;

protected:
	void SetPhase(EORMissionPhase NewPhase, const FString& Objective, const FString& Hint);
	void SpawnGroup(int32 Group);
	void SpawnAllies();
	int32 CountLiveDroids() const;
	AORJediCharacter* Jedi() const;
};
