#pragma once

#include "CoreMinimal.h"
#include "GameFramework/PlayerController.h"
#include "CWPlayerController.generated.h"

class UCWHudWidget;
class ACWMissionDirector;
class UInputAction;
class UInputMappingContext;

UCLASS()
class CLONEWARSSQUAD_API ACWPlayerController : public APlayerController
{
	GENERATED_BODY()

public:
	ACWPlayerController();
	virtual void BeginPlay() override;
	virtual void SetupInputComponent() override;
	virtual void Tick(float DeltaSeconds) override;

	void BindDirector(ACWMissionDirector* InDirector);

	UPROPERTY()
	TObjectPtr<UCWHudWidget> Hud;

protected:
	void BuildHudInput();
	void OnWheelPressed();
	void OnWheelReleased();
	void OnTalk();
	void OnHack();
	void OnLumenToggle();
	void OnVoiceStub();

	UPROPERTY()
	TObjectPtr<ACWMissionDirector> Director;

	UPROPERTY()
	TObjectPtr<UInputMappingContext> HudMapping;
	UPROPERTY()
	TObjectPtr<UInputAction> WheelAction;
	UPROPERTY()
	TObjectPtr<UInputAction> TalkAction;
	UPROPERTY()
	TObjectPtr<UInputAction> UseAction;
	UPROPERTY()
	TObjectPtr<UInputAction> LumenAction;
	UPROPERTY()
	TObjectPtr<UInputAction> VoiceAction;
};
