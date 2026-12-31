#pragma once

#include "CoreMinimal.h"
#include "Engine/GameInstance.h"
#include "Core/CWTypes.h"
#include "CWGameInstance.generated.h"

class UCWSaveGame;

UCLASS()
class CLONEWARSSQUAD_API UCWGameInstance : public UGameInstance
{
	GENERATED_BODY()

public:
	virtual void Init() override;

	UFUNCTION(BlueprintCallable, Category = "CloneWars|Save")
	void LoadCampaign();

	UFUNCTION(BlueprintCallable, Category = "CloneWars|Save")
	void SaveCampaign();

	UFUNCTION(BlueprintCallable, Category = "CloneWars|Save")
	FCWCloneMind GetMind(ECWCloneId Id) const;

	UFUNCTION(BlueprintCallable, Category = "CloneWars|Save")
	void SetMind(const FCWCloneMind& Mind);

	UFUNCTION(BlueprintCallable, Category = "CloneWars|Render")
	void ApplyPerformanceDefaults();

	UFUNCTION(BlueprintCallable, Category = "CloneWars|Render")
	void SetLumenEnabled(bool bEnabled);

	UFUNCTION(BlueprintPure, Category = "CloneWars|Render")
	bool IsLumenEnabled() const { return bUseLumen; }

	UPROPERTY(BlueprintReadOnly, Category = "CloneWars|Save")
	TArray<FCWCloneMind> SquadMinds;

	UPROPERTY(BlueprintReadWrite, Category = "CloneWars")
	ECWPlayerKit SelectedKit = ECWPlayerKit::Jedi;

	UPROPERTY(BlueprintReadOnly, Category = "CloneWars|Save")
	int32 MissionsCompleted = 0;

	static const TCHAR* SlotName;

private:
	bool bUseLumen = false;
};
