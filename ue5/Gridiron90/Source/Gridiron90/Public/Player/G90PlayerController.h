#pragma once

#include "CoreMinimal.h"
#include "GameFramework/PlayerController.h"
#include "G90PlayerController.generated.h"

class UG90HudWidget;
class AG90MatchDirector;
class UInputAction;
class UInputMappingContext;

UCLASS()
class GRIDIRON90_API AG90PlayerController : public APlayerController
{
	GENERATED_BODY()

public:
	AG90PlayerController();
	virtual void BeginPlay() override;
	virtual void SetupInputComponent() override;
	virtual void Tick(float DeltaSeconds) override;

	void BindDirector(AG90MatchDirector* InDirector);

	UPROPERTY()
	TObjectPtr<UG90HudWidget> Hud;

protected:
	void BuildInput();
	void PollGamepad();
	void OnSnap();
	void OnTab();
	void OnJuke();
	void OnDive();
	void OnHigh();
	void OnPass1();
	void OnPass2();
	void OnPass3();
	void OnPass4();
	void OnPass5();
	void OnPick1();
	void OnPick2();
	void OnPick3();
	void OnPick4();
	void OnPick5();
	void OnPick6();
	void OnPick7();
	void OnPick8();
	void OnKeySix();
	void OnKeySeven();
	void OnKeyEight();
	void OnTeamSF();
	void OnTeamDEN();

	UPROPERTY()
	TObjectPtr<AG90MatchDirector> Director;

	UPROPERTY() TObjectPtr<UInputMappingContext> Mapping;
	UPROPERTY() TObjectPtr<UInputAction> SnapAction;
	UPROPERTY() TObjectPtr<UInputAction> TabAction;
	UPROPERTY() TObjectPtr<UInputAction> JukeAction;
	UPROPERTY() TObjectPtr<UInputAction> DiveAction;
	UPROPERTY() TObjectPtr<UInputAction> HighAction;
	UPROPERTY() TArray<TObjectPtr<UInputAction>> PassActions;
	UPROPERTY() TArray<TObjectPtr<UInputAction>> PickActions;
	UPROPERTY() TObjectPtr<UInputAction> TeamSFAction;
	UPROPERTY() TObjectPtr<UInputAction> TeamDENAction;
	UPROPERTY() TObjectPtr<UInputAction> SixAction;
	UPROPERTY() TObjectPtr<UInputAction> SevenAction;
	UPROPERTY() TObjectPtr<UInputAction> EightAction;
};
