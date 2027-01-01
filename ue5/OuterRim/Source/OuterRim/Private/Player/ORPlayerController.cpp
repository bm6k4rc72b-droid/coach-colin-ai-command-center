#include "Player/ORPlayerController.h"
#include "UI/ORHudWidget.h"
#include "World/ORMissionDirector.h"
#include "Core/ORGameInstance.h"
#include "Core/ORGameState.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "InputAction.h"
#include "InputActionValue.h"
#include "InputMappingContext.h"
#include "Kismet/GameplayStatics.h"
#include "Blueprint/UserWidget.h"
#include "Engine/LocalPlayer.h"

AORPlayerController::AORPlayerController()
{
	bShowMouseCursor = false;
}

void AORPlayerController::BeginPlay()
{
	Super::BeginPlay();
	Hud = CreateWidget<UORHudWidget>(this, UORHudWidget::StaticClass());
	if (Hud)
	{
		Hud->AddToViewport(10);
	}
	BuildHudInput();
	TArray<AActor*> Directors;
	UGameplayStatics::GetAllActorsOfClass(GetWorld(), AORMissionDirector::StaticClass(), Directors);
	if (Directors.Num())
	{
		BindDirector(Cast<AORMissionDirector>(Directors[0]));
	}
}

void AORPlayerController::BindDirector(AORMissionDirector* InDirector)
{
	Director = InDirector;
	if (Hud)
	{
		Hud->SetDirector(InDirector);
	}
}

void AORPlayerController::BuildHudInput()
{
	HudMapping = NewObject<UInputMappingContext>(this, TEXT("OR_HUD_IMC"));
	auto Make = [this](const TCHAR* Name)
	{
		UInputAction* A = NewObject<UInputAction>(this, Name);
		A->ValueType = EInputActionValueType::Boolean;
		return A;
	};
	LumenAction = Make(TEXT("IA_Lumen"));
	Battle1Action = Make(TEXT("IA_B1"));
	Battle2Action = Make(TEXT("IA_B2"));
	Battle3Action = Make(TEXT("IA_B3"));
	Battle4Action = Make(TEXT("IA_B4"));
	Battle5Action = Make(TEXT("IA_B5"));
	Battle6Action = Make(TEXT("IA_B6"));
	HudMapping->MapKey(LumenAction, EKeys::F8);
	HudMapping->MapKey(Battle1Action, EKeys::One);
	HudMapping->MapKey(Battle2Action, EKeys::Two);
	HudMapping->MapKey(Battle3Action, EKeys::Three);
	HudMapping->MapKey(Battle4Action, EKeys::Four);
	HudMapping->MapKey(Battle5Action, EKeys::Five);
	HudMapping->MapKey(Battle6Action, EKeys::Six);
	if (UEnhancedInputLocalPlayerSubsystem* Sub = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(GetLocalPlayer()))
	{
		Sub->AddMappingContext(HudMapping, 2);
	}
}

void AORPlayerController::SetupInputComponent()
{
	Super::SetupInputComponent();
	if (!HudMapping)
	{
		BuildHudInput();
	}
	if (UEnhancedInputComponent* In = Cast<UEnhancedInputComponent>(InputComponent))
	{
		In->BindAction(LumenAction, ETriggerEvent::Started, this, &AORPlayerController::OnLumenToggle);
		In->BindAction(Battle1Action, ETriggerEvent::Started, this, &AORPlayerController::OnBattle1);
		In->BindAction(Battle2Action, ETriggerEvent::Started, this, &AORPlayerController::OnBattle2);
		In->BindAction(Battle3Action, ETriggerEvent::Started, this, &AORPlayerController::OnBattle3);
		In->BindAction(Battle4Action, ETriggerEvent::Started, this, &AORPlayerController::OnBattle4);
		In->BindAction(Battle5Action, ETriggerEvent::Started, this, &AORPlayerController::OnBattle5);
		In->BindAction(Battle6Action, ETriggerEvent::Started, this, &AORPlayerController::OnBattle6);
	}
}

void AORPlayerController::OnLumenToggle()
{
	if (UORGameInstance* GI = Cast<UORGameInstance>(GetGameInstance()))
	{
		GI->SetLumenEnabled(!GI->bUseLumen);
	}
}

void AORPlayerController::TravelBattle(int32 Index)
{
	AORGameState* GS = GetWorld() ? GetWorld()->GetGameState<AORGameState>() : nullptr;
	if (!GS || GS->Phase != EORMissionPhase::Hub)
	{
		return;
	}
	if (Director)
	{
		Director->StartCampaignBattle(Index);
	}
}

void AORPlayerController::OnBattle1() { TravelBattle(0); }
void AORPlayerController::OnBattle2() { TravelBattle(1); }
void AORPlayerController::OnBattle3() { TravelBattle(2); }
void AORPlayerController::OnBattle4() { TravelBattle(3); }
void AORPlayerController::OnBattle5() { TravelBattle(4); }
void AORPlayerController::OnBattle6() { TravelBattle(5); }

void AORPlayerController::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
}
