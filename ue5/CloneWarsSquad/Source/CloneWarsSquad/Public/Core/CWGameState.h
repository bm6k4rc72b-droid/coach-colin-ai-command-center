#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameStateBase.h"
#include "Core/CWTypes.h"
#include "CWGameState.generated.h"

DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FCWOnAlarmChanged, ECWAlarm, NewAlarm);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FCWOnCaption, const FString&, Line);

UCLASS()
class CLONEWARSSQUAD_API ACWGameState : public AGameStateBase
{
	GENERATED_BODY()

public:
	ACWGameState();

	UPROPERTY(BlueprintReadOnly, Category = "CloneWars")
	ECWAlarm Alarm = ECWAlarm::Quiet;

	UPROPERTY(BlueprintReadOnly, Category = "CloneWars")
	ECWMissionPhase Phase = ECWMissionPhase::Loadout;

	UPROPERTY(BlueprintReadOnly, Category = "CloneWars")
	ECWMissionPath Path = ECWMissionPath::Undecided;

	UPROPERTY(BlueprintReadOnly, Category = "CloneWars")
	bool bWeaponsFree = false;

	UPROPERTY(BlueprintReadOnly, Category = "CloneWars")
	bool bTowerDown = false;

	UPROPERTY(BlueprintReadOnly, Category = "CloneWars")
	bool bArrayDisabled = false;

	UPROPERTY(BlueprintReadOnly, Category = "CloneWars")
	FString ObjectiveTitle = TEXT("Pick your kit");

	UPROPERTY(BlueprintReadOnly, Category = "CloneWars")
	FString ObjectiveDetail = TEXT("The assault has not started. Choose Jedi or clone armour.");

	UPROPERTY(BlueprintReadOnly, Category = "CloneWars")
	FVector ObjectiveLocation = FVector::ZeroVector;

	UPROPERTY(BlueprintReadOnly, Category = "CloneWars")
	FString LastOrderCaption;

	UPROPERTY(BlueprintAssignable)
	FCWOnAlarmChanged OnAlarmChanged;

	UPROPERTY(BlueprintAssignable)
	FCWOnCaption OnCaption;

	UFUNCTION(BlueprintCallable, Category = "CloneWars")
	void SetAlarm(ECWAlarm NewAlarm);

	UFUNCTION(BlueprintCallable, Category = "CloneWars")
	void RaiseAlarm(ECWAlarm AtLeast);

	UFUNCTION(BlueprintCallable, Category = "CloneWars")
	void SetObjective(const FString& Title, const FString& Detail, const FVector& Location);

	UFUNCTION(BlueprintCallable, Category = "CloneWars")
	void Caption(const FString& Line);

	UFUNCTION(BlueprintPure, Category = "CloneWars")
	bool IsCombatHot() const { return Alarm >= ECWAlarm::Combat || bWeaponsFree; }
};
