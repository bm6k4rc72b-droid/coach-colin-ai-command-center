#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameStateBase.h"
#include "Core/N9Types.h"
#include "N9GameState.generated.h"

UCLASS()
class NINTH_API AN9GameState : public AGameStateBase
{
	GENERATED_BODY()

public:
	UPROPERTY(BlueprintReadOnly) int32 Cash = 120;
	UPROPERTY(BlueprintReadOnly) int32 Lamps = 0;
	UPROPERTY(BlueprintReadOnly) float Heat = 0.f;
	UPROPERTY(BlueprintReadOnly) float Hour = 16.6f;
	UPROPERTY(BlueprintReadOnly) EN9Hero Hero = EN9Hero::Nell;
	UPROPERTY(BlueprintReadOnly) FString Objective;
	UPROPERTY(BlueprintReadOnly) FString Hint;
	UPROPERTY(BlueprintReadOnly) FString Radio = TEXT("99.1 Low Tide");
	UPROPERTY(BlueprintReadOnly) FString Place = TEXT("Tannery");
	UPROPERTY(BlueprintReadOnly) float Health = 100.f;
	UPROPERTY(BlueprintReadOnly) float Armour = 0.f;
	UPROPERTY(BlueprintReadOnly) FString WeaponName = TEXT("Hands");
	UPROPERTY(BlueprintReadOnly) int32 Mag = 0;
	UPROPERTY(BlueprintReadOnly) int32 Reserve = 0;
	UPROPERTY(BlueprintReadOnly) bool bInVehicle = false;
	UPROPERTY(BlueprintReadOnly) float SpeedMph = 0.f;
	UPROPERTY(BlueprintReadOnly) bool bSeen = false;
	UPROPERTY(BlueprintReadOnly) FVector SearchAt = FVector::ZeroVector;
};
