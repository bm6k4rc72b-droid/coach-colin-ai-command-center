#pragma once

#include "CoreMinimal.h"
#include "Blueprint/UserWidget.h"
#include "Core/G90Types.h"
#include "G90HudWidget.generated.h"

class UCanvasPanel;
class UTextBlock;
class UBorder;
class UVerticalBox;
class UButton;
class AG90MatchDirector;

UCLASS()
class GRIDIRON90_API UG90HudWidget : public UUserWidget
{
	GENERATED_BODY()

public:
	virtual void NativeOnInitialized() override;
	virtual void NativeConstruct() override;
	virtual void NativeTick(const FGeometry& MyGeometry, float InDeltaTime) override;

	void SetDirector(AG90MatchDirector* InDirector);

	UFUNCTION() void OnPlay0();
	UFUNCTION() void OnPlay1();
	UFUNCTION() void OnPlay2();
	UFUNCTION() void OnPlay3();
	UFUNCTION() void OnPlay4();
	UFUNCTION() void OnPlay5();
	UFUNCTION() void OnPlay6();
	UFUNCTION() void OnPlay7();
	UFUNCTION() void OnPickSF();
	UFUNCTION() void OnPickDEN();
	UFUNCTION() void OnStart();

protected:
	void BuildTree();
	UTextBlock* MakeText(const FName& Name, const FString& Value, int32 Size, const FLinearColor& Color);
	UButton* MakeButton(const FName& Name, const FString& Label);
	void Refresh();
	void ChoosePlay(int32 Index);

	UPROPERTY() TObjectPtr<UCanvasPanel> RootCanvas;
	UPROPERTY() TObjectPtr<UTextBlock> ScoreText;
	UPROPERTY() TObjectPtr<UTextBlock> DownText;
	UPROPERTY() TObjectPtr<UTextBlock> WhoText;
	UPROPERTY() TObjectPtr<UTextBlock> BannerText;
	UPROPERTY() TObjectPtr<UTextBlock> HelpText;
	UPROPERTY() TObjectPtr<UBorder> CallBorder;
	UPROPERTY() TObjectPtr<UTextBlock> CallWho;
	UPROPERTY() TObjectPtr<UVerticalBox> PlayBox;
	UPROPERTY() TArray<TObjectPtr<UButton>> PlayButtons;
	UPROPERTY() TArray<TObjectPtr<UTextBlock>> PlayLabels;
	UPROPERTY() TObjectPtr<UBorder> TitleBorder;
	UPROPERTY() TObjectPtr<UBorder> SelectBorder;

	TWeakObjectPtr<AG90MatchDirector> Director;
	bool bShowSelect = false;
};
