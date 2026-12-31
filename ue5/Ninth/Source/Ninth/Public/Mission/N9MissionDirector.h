#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Core/N9Types.h"
#include "N9MissionDirector.generated.h"

class AN9Character;
class AN9Vehicle;
class AN9Pedestrian;

UCLASS()
class NINTH_API AN9MissionDirector : public AActor
{
	GENERATED_BODY()

public:
	AN9MissionDirector();
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

	void TryStartNearby(AN9Character* Hero);
	void StartJob(int32 Index);
	void Fail(const FString& Why);
	void Complete();
	TArray<FN9JobDef> Jobs() const;

	UPROPERTY(BlueprintReadOnly) int32 Active = -1;
	UPROPERTY(BlueprintReadOnly) int32 Step = 0;
	UPROPERTY(BlueprintReadOnly) FString Objective;
	UPROPERTY(BlueprintReadOnly) FVector Goal = FVector::ZeroVector;
	UPROPERTY(BlueprintReadOnly) bool bHasGoal = false;

	UPROPERTY() TObjectPtr<AN9Vehicle> JobCar;
	UPROPERTY() TObjectPtr<AN9Pedestrian> JobNpc;
	UPROPERTY() TArray<TObjectPtr<AN9Pedestrian>> JobFoes;

protected:
	void TickJob(float DeltaSeconds, AN9Character* Hero);
	void SetGoal(const FVector& At, const FString& Text);
	void ClearJobActors();
	void SpawnFoes(const FVector& At, int32 Count, EN9Team Team);
	bool Near(AN9Character* Hero, const FVector& At, float Radius) const;

	float StepT = 0.f;
	int32 Doors = 0;
	bool bPhoto = false;
};
