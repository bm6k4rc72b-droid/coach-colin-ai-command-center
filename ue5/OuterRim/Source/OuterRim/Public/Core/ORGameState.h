#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameStateBase.h"
#include "Core/ORTypes.h"
#include "ORGameState.generated.h"

UCLASS()
class OUTERRIM_API AORGameState : public AGameStateBase
{
	GENERATED_BODY()

public:
	UPROPERTY(BlueprintReadOnly, Category = "OuterRim")
	EORMissionPhase Phase = EORMissionPhase::Loadout;

	UPROPERTY(BlueprintReadOnly, Category = "OuterRim")
	FString Objective;

	UPROPERTY(BlueprintReadOnly, Category = "OuterRim")
	FString Hint;

	UPROPERTY(BlueprintReadOnly, Category = "OuterRim")
	FString Caption;

	UPROPERTY(BlueprintReadOnly, Category = "OuterRim")
	FString BossName;

	UPROPERTY(BlueprintReadOnly, Category = "OuterRim")
	float BossHealth = 0.f;

	UPROPERTY(BlueprintReadOnly, Category = "OuterRim")
	float BossMaxHealth = 0.f;

	UPROPERTY(BlueprintReadOnly, Category = "OuterRim")
	bool bCombatLive = false;
};
