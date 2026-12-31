#pragma once

#include "CoreMinimal.h"
#include "GameFramework/SaveGame.h"
#include "Core/N9Types.h"
#include "N9SaveGame.generated.h"

UCLASS()
class NINTH_API UN9SaveGame : public USaveGame
{
	GENERATED_BODY()

public:
	UPROPERTY() int32 MissionIndex = 0;
	UPROPERTY() int32 Cash = 120;
	UPROPERTY() float Hour = 16.6f;
	UPROPERTY() EN9Hero Hero = EN9Hero::Nell;
	UPROPERTY() FVector Pos = FVector::ZeroVector;
	UPROPERTY() bool bOwnBat = true;
	UPROPERTY() bool bOwnPistol = false;
	UPROPERTY() bool bOwnSmg = false;
	UPROPERTY() bool bOwnShot = false;
	UPROPERTY() int32 AmmoPistol = 0;
	UPROPERTY() int32 AmmoSmg = 0;
	UPROPERTY() int32 AmmoShot = 0;
};
