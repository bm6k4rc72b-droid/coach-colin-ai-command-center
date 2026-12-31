#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "N9WantedSystem.generated.h"

class AN9Vehicle;
class AN9Pedestrian;
class AN9Character;

UCLASS()
class NINTH_API AN9WantedSystem : public AActor
{
	GENERATED_BODY()

public:
	AN9WantedSystem();
	virtual void Tick(float DeltaSeconds) override;

	void Crime(float Points, const FVector& At);
	void Clear();
	void SetHold(bool bHold);

	UPROPERTY(BlueprintReadOnly) float Heat = 0.f;
	UPROPERTY(BlueprintReadOnly) int32 Lamps = 0;
	UPROPERTY(BlueprintReadOnly) bool bSeen = false;
	UPROPERTY(BlueprintReadOnly) FVector LastSeen = FVector::ZeroVector;
	UPROPERTY(BlueprintReadOnly) float LostT = 0.f;
	UPROPERTY() bool bHold = false;

	UPROPERTY() TArray<TObjectPtr<AN9Vehicle>> Units;
	UPROPERTY() TArray<TObjectPtr<AN9Pedestrian>> Officers;
	UPROPERTY() TObjectPtr<AActor> Helicopter;

protected:
	void SyncState();
	void SpawnUnit();
	void TickChase(float DeltaSeconds, AN9Character* Hero);
	void TickHeli(float DeltaSeconds, AN9Character* Hero);
	bool CanSee(AN9Character* Hero) const;

	float SpawnT = 0.f;
	float SeenT = 0.f;
};
