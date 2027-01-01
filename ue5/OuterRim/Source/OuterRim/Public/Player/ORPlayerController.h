#pragma once

#include "CoreMinimal.h"
#include "GameFramework/PlayerController.h"
#include "ORPlayerController.generated.h"

class UORHudWidget;
class AORMissionDirector;
class UInputAction;
class UInputMappingContext;

UCLASS()
class OUTERRIM_API AORPlayerController : public APlayerController
{
	GENERATED_BODY()

public:
	AORPlayerController();
	virtual void BeginPlay() override;
	virtual void SetupInputComponent() override;
	virtual void Tick(float DeltaSeconds) override;
	void BindDirector(AORMissionDirector* InDirector);

	UPROPERTY()
	TObjectPtr<UORHudWidget> Hud;

protected:
	void BuildHudInput();
	void OnLumenToggle();
	void OnBattle1();
	void OnBattle2();
	void OnBattle3();
	void OnBattle4();
	void OnBattle5();
	void OnBattle6();
	void TravelBattle(int32 Index);

	UPROPERTY()
	TObjectPtr<AORMissionDirector> Director;
	UPROPERTY()
	TObjectPtr<UInputMappingContext> HudMapping;
	UPROPERTY()
	TObjectPtr<UInputAction> LumenAction;
	UPROPERTY()
	TObjectPtr<UInputAction> Battle1Action;
	UPROPERTY()
	TObjectPtr<UInputAction> Battle2Action;
	UPROPERTY()
	TObjectPtr<UInputAction> Battle3Action;
	UPROPERTY()
	TObjectPtr<UInputAction> Battle4Action;
	UPROPERTY()
	TObjectPtr<UInputAction> Battle5Action;
	UPROPERTY()
	TObjectPtr<UInputAction> Battle6Action;
};
