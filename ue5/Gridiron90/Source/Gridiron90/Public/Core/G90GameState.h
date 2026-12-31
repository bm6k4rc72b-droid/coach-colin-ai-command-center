#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameStateBase.h"
#include "Core/G90Types.h"
#include "G90GameState.generated.h"

UCLASS()
class GRIDIRON90_API AG90GameState : public AGameStateBase
{
	GENERATED_BODY()

public:
	AG90GameState();

	UPROPERTY(BlueprintReadOnly, Category = "Gridiron90")
	EG90Phase Phase = EG90Phase::Title;

	UPROPERTY(BlueprintReadOnly, Category = "Gridiron90")
	EG90TeamId UserTeam = EG90TeamId::SF;

	UPROPERTY(BlueprintReadOnly, Category = "Gridiron90")
	EG90TeamId Possession = EG90TeamId::SF;

	UPROPERTY(BlueprintReadOnly, Category = "Gridiron90")
	EG90TeamId HomeTeam = EG90TeamId::SF;

	UPROPERTY(BlueprintReadOnly, Category = "Gridiron90")
	int32 ScoreSF = 0;

	UPROPERTY(BlueprintReadOnly, Category = "Gridiron90")
	int32 ScoreDEN = 0;

	UPROPERTY(BlueprintReadOnly, Category = "Gridiron90")
	int32 Quarter = 1;

	UPROPERTY(BlueprintReadOnly, Category = "Gridiron90")
	float Clock = G90QuarterSeconds;

	UPROPERTY(BlueprintReadOnly, Category = "Gridiron90")
	int32 Down = 1;

	UPROPERTY(BlueprintReadOnly, Category = "Gridiron90")
	int32 ToGo = 10;

	UPROPERTY(BlueprintReadOnly, Category = "Gridiron90")
	float BallOn = 35.f;

	UPROPERTY(BlueprintReadOnly, Category = "Gridiron90")
	int32 DriveDir = 1;

	UPROPERTY(BlueprintReadOnly, Category = "Gridiron90")
	FString Banner;

	UPROPERTY(BlueprintReadOnly, Category = "Gridiron90")
	FString ControlledName;

	UPROPERTY(BlueprintReadOnly, Category = "Gridiron90")
	float CrowdHype = 0.25f;

	UPROPERTY(BlueprintReadOnly, Category = "Gridiron90")
	float SlowMo = 1.f;

	int32 ScoreOf(EG90TeamId Team) const { return Team == EG90TeamId::SF ? ScoreSF : ScoreDEN; }
	void AddScore(EG90TeamId Team, int32 Pts);
};
