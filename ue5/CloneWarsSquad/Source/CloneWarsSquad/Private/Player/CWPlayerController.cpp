#include "Player/CWPlayerController.h"
#include "UI/CWHudWidget.h"
#include "World/CWMissionDirector.h"
#include "World/CWHackTerminal.h"
#include "Core/CWGameInstance.h"
#include "Core/CWGameState.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "InputAction.h"
#include "InputMappingContext.h"
#include "Kismet/GameplayStatics.h"
#include "Blueprint/UserWidget.h"
#include "Engine/LocalPlayer.h"

ACWPlayerController::ACWPlayerController()
{
	bShowMouseCursor = false;
}

void ACWPlayerController::BeginPlay()
{
	Super::BeginPlay();
	Hud = CreateWidget<UCWHudWidget>(this, UCWHudWidget::StaticClass());
	if (Hud)
	{
		Hud->AddToViewport(10);
		Hud->ToggleLoadout(true);
	}
	BuildHudInput();
	TArray<AActor*> Directors;
	UGameplayStatics::GetAllActorsOfClass(GetWorld(), ACWMissionDirector::StaticClass(), Directors);
	if (Directors.Num())
	{
		BindDirector(Cast<ACWMissionDirector>(Directors[0]));
	}
}

void ACWPlayerController::BindDirector(ACWMissionDirector* InDirector)
{
	Director = InDirector;
	if (Hud)
	{
		Hud->SetDirector(InDirector);
	}
}

void ACWPlayerController::BuildHudInput()
{
	HudMapping = NewObject<UInputMappingContext>(this, TEXT("CW_HUD_IMC"));
	auto Make = [this](const TCHAR* Name)
	{
		UInputAction* A = NewObject<UInputAction>(this, Name);
		A->ValueType = EInputActionValueType::Boolean;
		return A;
	};
	WheelAction = Make(TEXT("IA_Wheel"));
	TalkAction = Make(TEXT("IA_Talk"));
	UseAction = Make(TEXT("IA_Use"));
	LumenAction = Make(TEXT("IA_Lumen"));
	VoiceAction = Make(TEXT("IA_Voice"));
	HudMapping->MapKey(WheelAction, EKeys::Tab);
	HudMapping->MapKey(TalkAction, EKeys::T);
	HudMapping->MapKey(UseAction, EKeys::E);
	HudMapping->MapKey(LumenAction, EKeys::F8);
	HudMapping->MapKey(VoiceAction, EKeys::V);
	if (UEnhancedInputLocalPlayerSubsystem* Sub = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(GetLocalPlayer()))
	{
		Sub->AddMappingContext(HudMapping, 2);
	}
}

void ACWPlayerController::SetupInputComponent()
{
	Super::SetupInputComponent();
	if (!WheelAction)
	{
		BuildHudInput();
	}
	if (UEnhancedInputComponent* In = Cast<UEnhancedInputComponent>(InputComponent))
	{
		In->BindAction(WheelAction, ETriggerEvent::Started, this, &ACWPlayerController::OnWheelPressed);
		In->BindAction(WheelAction, ETriggerEvent::Completed, this, &ACWPlayerController::OnWheelReleased);
		In->BindAction(TalkAction, ETriggerEvent::Started, this, &ACWPlayerController::OnTalk);
		In->BindAction(UseAction, ETriggerEvent::Started, this, &ACWPlayerController::OnHack);
		In->BindAction(LumenAction, ETriggerEvent::Started, this, &ACWPlayerController::OnLumenToggle);
		In->BindAction(VoiceAction, ETriggerEvent::Started, this, &ACWPlayerController::OnVoiceStub);
	}
}

void ACWPlayerController::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
}

void ACWPlayerController::OnWheelPressed()
{
	if (Hud && !Hud->IsLoadoutOpen())
	{
		Hud->ToggleOrderWheel(true);
		bShowMouseCursor = true;
	}
}

void ACWPlayerController::OnWheelReleased()
{
	if (Hud && Hud->IsWheelOpen())
	{
		Hud->ChooseWheelByMouse();
		Hud->ToggleOrderWheel(false);
		if (!Hud->IsCommandOpen() && !Hud->IsLoadoutOpen())
		{
			bShowMouseCursor = false;
			SetInputMode(FInputModeGameOnly());
		}
	}
}

void ACWPlayerController::OnTalk()
{
	if (!Hud || Hud->IsLoadoutOpen())
	{
		return;
	}
	Hud->ToggleCommandBox(!Hud->IsCommandOpen());
}

void ACWPlayerController::OnHack()
{
	TArray<AActor*> Terms;
	UGameplayStatics::GetAllActorsOfClass(GetWorld(), ACWHackTerminal::StaticClass(), Terms);
	APawn* P = GetPawn();
	for (AActor* A : Terms)
	{
		if (ACWHackTerminal* Term = Cast<ACWHackTerminal>(A))
		{
			Term->TryPlayerHack(P);
		}
	}
}

void ACWPlayerController::OnLumenToggle()
{
	if (UCWGameInstance* GI = GetGameInstance<UCWGameInstance>())
	{
		GI->SetLumenEnabled(!GI->IsLumenEnabled());
		if (ACWGameState* GS = GetWorld()->GetGameState<ACWGameState>())
		{
			GS->Caption(GI->IsLumenEnabled() ? TEXT("Lumen on (heavier on the APU)") : TEXT("Lumen off"));
		}
	}
}

void ACWPlayerController::OnVoiceStub()
{
	// Windows speech recognition is not wired in this slice. Open the same text box
	// dictation apps (Wispr Flow, Windows Win+H) type into.
	if (ACWGameState* GS = GetWorld()->GetGameState<ACWGameState>())
	{
		GS->Caption(TEXT("Voice stub: press T, then dictate with Wispr Flow or Win+H."));
	}
	OnTalk();
}
