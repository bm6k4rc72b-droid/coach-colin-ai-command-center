#pragma once

#include "CoreMinimal.h"
#include "Engine/GameInstance.h"
#include "Core/N9Types.h"
#include "N9GameInstance.generated.h"

UCLASS()
class NINTH_API UN9GameInstance : public UGameInstance
{
	GENERATED_BODY()

public:
	virtual void Init() override;

	void LoadCampaign();
	void SaveCampaign();
	void ToggleHighSettings();

	UPROPERTY() int32 MissionIndex = 0;
	UPROPERTY() int32 Cash = 120;
	UPROPERTY() float Hour = 16.6f;
	UPROPERTY() EN9Hero Hero = EN9Hero::Nell;
	UPROPERTY() bool bHighSettings = false;
	UPROPERTY() bool bOwnBat = true;
	UPROPERTY() bool bOwnPistol = false;
	UPROPERTY() bool bOwnSmg = false;
	UPROPERTY() bool bOwnShot = false;
	UPROPERTY() int32 AmmoPistol = 0;
	UPROPERTY() int32 AmmoSmg = 0;
	UPROPERTY() int32 AmmoShot = 0;
};
