#pragma once

#include "CoreMinimal.h"
#include "Blueprint/UserWidget.h"
#include "Core/CWTypes.h"
#include "CWHudWidget.generated.h"

class UCanvasPanel;
class UTextBlock;
class UProgressBar;
class UBorder;
class UVerticalBox;
class UEditableTextBox;
class UButton;
class ACWMissionDirector;
class ACWCloneCharacter;

UCLASS()
class CLONEWARSSQUAD_API UCWHudWidget : public UUserWidget
{
	GENERATED_BODY()

public:
	virtual void NativeOnInitialized() override;
	virtual void NativeConstruct() override;
	virtual void NativeTick(const FGeometry& MyGeometry, float InDeltaTime) override;

	void SetDirector(ACWMissionDirector* InDirector);
	void ToggleOrderWheel(bool bShow);
	void ToggleCommandBox(bool bShow);
	void ToggleLoadout(bool bShow);
	bool IsCommandOpen() const { return bCommandOpen; }
	bool IsWheelOpen() const { return bWheelOpen; }
	bool IsLoadoutOpen() const { return bLoadoutOpen; }
	void SubmitCommandText();
	void ChooseWheelByMouse();

	UFUNCTION()
	void OnCommandCommitted(const FText& Text, ETextCommit::Type CommitType);

	UFUNCTION()
	void OnJediClicked();

	UFUNCTION()
	void OnCloneClicked();

protected:
	void BuildTree();
	UTextBlock* MakeText(const FName& Name, const FString& Value, int32 Size, const FLinearColor& Color);
	void RefreshSquad();
	void RefreshCompass();
	void RefreshObjective();
	void RefreshAmmo();
	void RefreshWheel();

	UPROPERTY()
	TObjectPtr<UCanvasPanel> RootCanvas;
	UPROPERTY()
	TObjectPtr<UVerticalBox> SquadBox;
	UPROPERTY()
	TObjectPtr<UTextBlock> CompassText;
	UPROPERTY()
	TObjectPtr<UTextBlock> ObjectiveText;
	UPROPERTY()
	TObjectPtr<UTextBlock> AmmoText;
	UPROPERTY()
	TObjectPtr<UTextBlock> CaptionText;
	UPROPERTY()
	TObjectPtr<UTextBlock> WheelText;
	UPROPERTY()
	TObjectPtr<UBorder> WheelBorder;
	UPROPERTY()
	TObjectPtr<UBorder> LoadoutBorder;
	UPROPERTY()
	TObjectPtr<UEditableTextBox> CommandBox;
	UPROPERTY()
	TObjectPtr<UTextBlock> HealthText;

	TWeakObjectPtr<ACWMissionDirector> Director;
	bool bCommandOpen = false;
	bool bWheelOpen = false;
	bool bLoadoutOpen = true;
};
