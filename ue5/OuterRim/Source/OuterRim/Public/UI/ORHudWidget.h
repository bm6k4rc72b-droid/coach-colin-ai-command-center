#pragma once

#include "CoreMinimal.h"
#include "Blueprint/UserWidget.h"
#include "ORHudWidget.generated.h"

class UCanvasPanel;
class UTextBlock;
class AORMissionDirector;
class AORJediCharacter;

UCLASS()
class OUTERRIM_API UORHudWidget : public UUserWidget
{
	GENERATED_BODY()

public:
	virtual void NativeOnInitialized() override;
	virtual void NativeConstruct() override;
	virtual void NativeTick(const FGeometry& MyGeometry, float InDeltaTime) override;

	void SetDirector(AORMissionDirector* InDirector);

protected:
	void BuildTree();
	UTextBlock* MakeText(const FName& Name, const FString& Value, int32 Size, const FLinearColor& Color);

	UPROPERTY()
	TObjectPtr<UCanvasPanel> RootCanvas;
	UPROPERTY()
	TObjectPtr<UTextBlock> TitleText;
	UPROPERTY()
	TObjectPtr<UTextBlock> ObjectiveText;
	UPROPERTY()
	TObjectPtr<UTextBlock> HintText;
	UPROPERTY()
	TObjectPtr<UTextBlock> StatsText;
	UPROPERTY()
	TObjectPtr<UTextBlock> BossText;
	UPROPERTY()
	TObjectPtr<UTextBlock> WheelText;
	UPROPERTY()
	TObjectPtr<UTextBlock> CaptionText;
	UPROPERTY()
	TObjectPtr<AORMissionDirector> Director;
};
