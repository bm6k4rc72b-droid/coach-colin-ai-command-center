#pragma once

#include "CoreMinimal.h"
#include "Engine/GameInstance.h"
#include "Core/ORTypes.h"
#include "ORGameInstance.generated.h"

UCLASS()
class OUTERRIM_API UORGameInstance : public UGameInstance
{
	GENERATED_BODY()

public:
	virtual void Init() override;

	void LoadCampaign();
	void SaveCampaign();
	void ApplyPerformanceDefaults();
	void SetLumenEnabled(bool bEnabled);

	UPROPERTY(BlueprintReadOnly, Category = "OuterRim")
	EORJediId SelectedJedi = EORJediId::Anakin;

	UPROPERTY(BlueprintReadOnly, Category = "OuterRim")
	int32 Checkpoint = 0;

	UPROPERTY(BlueprintReadOnly, Category = "OuterRim")
	int32 CampaignLevel = 1;

	UPROPERTY(BlueprintReadOnly, Category = "OuterRim")
	int32 XP = 0;

	UPROPERTY(BlueprintReadOnly, Category = "OuterRim")
	int32 Bacta = 2;

	UPROPERTY(BlueprintReadOnly, Category = "OuterRim")
	TArray<int32> ClearedBattles;

	UPROPERTY(BlueprintReadOnly, Category = "OuterRim")
	bool bUseLumen = false;

	UPROPERTY(BlueprintReadOnly, Category = "OuterRim")
	bool bStoryDone = false;

	static const TCHAR* SaveSlotName;
};
