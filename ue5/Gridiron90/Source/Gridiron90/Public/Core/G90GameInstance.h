#pragma once

#include "CoreMinimal.h"
#include "Engine/GameInstance.h"
#include "Core/G90Types.h"
#include "G90GameInstance.generated.h"

UCLASS()
class GRIDIRON90_API UG90GameInstance : public UGameInstance
{
	GENERATED_BODY()

public:
	virtual void Init() override;

	UFUNCTION(BlueprintCallable, Category = "Gridiron90|Render")
	void ApplyPerformanceDefaults();

	UFUNCTION(BlueprintCallable, Category = "Gridiron90|Render")
	void SetHighQuality(bool bEnabled);

	UFUNCTION(BlueprintPure, Category = "Gridiron90|Render")
	bool IsHighQuality() const { return bHighQuality; }

	UPROPERTY(BlueprintReadWrite, Category = "Gridiron90")
	EG90TeamId UserTeam = EG90TeamId::SF;

	UPROPERTY(BlueprintReadWrite, Category = "Gridiron90")
	EG90TeamId HomeTeam = EG90TeamId::SF;

private:
	bool bHighQuality = false;
};
