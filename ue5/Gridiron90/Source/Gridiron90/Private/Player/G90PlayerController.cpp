#include "Player/G90PlayerController.h"
#include "UI/G90HudWidget.h"
#include "World/G90MatchDirector.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "InputAction.h"
#include "InputMappingContext.h"
#include "Kismet/GameplayStatics.h"
#include "Blueprint/UserWidget.h"
#include "Engine/LocalPlayer.h"
#include "GameFramework/InputSettings.h"

AG90PlayerController::AG90PlayerController()
{
	bShowMouseCursor = true;
}

void AG90PlayerController::BeginPlay()
{
	Super::BeginPlay();
	Hud = CreateWidget<UG90HudWidget>(this, UG90HudWidget::StaticClass());
	if (Hud)
	{
		Hud->AddToViewport(10);
	}
	BuildInput();
	TArray<AActor*> Directors;
	UGameplayStatics::GetAllActorsOfClass(GetWorld(), AG90MatchDirector::StaticClass(), Directors);
	if (Directors.Num())
	{
		BindDirector(Cast<AG90MatchDirector>(Directors[0]));
	}
}

void AG90PlayerController::BindDirector(AG90MatchDirector* InDirector)
{
	Director = InDirector;
	if (Hud)
	{
		Hud->SetDirector(InDirector);
	}
}

void AG90PlayerController::BuildInput()
{
	if (Mapping)
	{
		if (UEnhancedInputLocalPlayerSubsystem* Sub = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(GetLocalPlayer()))
		{
			Sub->AddMappingContext(Mapping, 2);
		}
		return;
	}
	Mapping = NewObject<UInputMappingContext>(this, TEXT("G90_IMC"));
	auto Make = [this](const TCHAR* Name)
	{
		UInputAction* A = NewObject<UInputAction>(this, Name);
		A->ValueType = EInputActionValueType::Boolean;
		return A;
	};
	SnapAction = Make(TEXT("IA_Snap"));
	TabAction = Make(TEXT("IA_Tab"));
	JukeAction = Make(TEXT("IA_Juke"));
	DiveAction = Make(TEXT("IA_Dive"));
	HighAction = Make(TEXT("IA_High"));
	TeamSFAction = Make(TEXT("IA_SF"));
	TeamDENAction = Make(TEXT("IA_DEN"));
	SixAction = Make(TEXT("IA_Six"));
	SevenAction = Make(TEXT("IA_Seven"));
	EightAction = Make(TEXT("IA_Eight"));
	Mapping->MapKey(SixAction, EKeys::Six);
	Mapping->MapKey(SevenAction, EKeys::Seven);
	Mapping->MapKey(EightAction, EKeys::Eight);
	Mapping->MapKey(SnapAction, EKeys::SpaceBar);
	Mapping->MapKey(SnapAction, EKeys::Enter);
	Mapping->MapKey(SnapAction, EKeys::Gamepad_FaceButton_Bottom);
	Mapping->MapKey(TabAction, EKeys::Tab);
	Mapping->MapKey(TabAction, EKeys::Gamepad_FaceButton_Right);
	Mapping->MapKey(JukeAction, EKeys::Q);
	Mapping->MapKey(JukeAction, EKeys::Gamepad_FaceButton_Left);
	Mapping->MapKey(DiveAction, EKeys::E);
	Mapping->MapKey(DiveAction, EKeys::Gamepad_FaceButton_Top);
	Mapping->MapKey(HighAction, EKeys::F8);
	Mapping->MapKey(TeamSFAction, EKeys::F1);
	Mapping->MapKey(TeamDENAction, EKeys::F2);

	const FKey PassKeys[] = { EKeys::One, EKeys::Two, EKeys::Three, EKeys::Four, EKeys::Five };
	for (int32 i = 0; i < 5; ++i)
	{
		UInputAction* A = Make(*FString::Printf(TEXT("IA_Pass%d"), i + 1));
		PassActions.Add(A);
		Mapping->MapKey(A, PassKeys[i]);
	}
	Mapping->MapKey(PassActions[0], EKeys::Gamepad_DPad_Up);
	Mapping->MapKey(PassActions[1], EKeys::Gamepad_DPad_Right);
	Mapping->MapKey(PassActions[2], EKeys::Gamepad_DPad_Down);
	Mapping->MapKey(PassActions[3], EKeys::Gamepad_DPad_Left);
	Mapping->MapKey(PassActions[4], EKeys::Gamepad_LeftShoulder);

	for (int32 i = 0; i < 8; ++i)
	{
		UInputAction* A = Make(*FString::Printf(TEXT("IA_Pick%d"), i + 1));
		PickActions.Add(A);
	}

	if (UEnhancedInputLocalPlayerSubsystem* Sub = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(GetLocalPlayer()))
	{
		Sub->AddMappingContext(Mapping, 2);
	}
}

void AG90PlayerController::SetupInputComponent()
{
	Super::SetupInputComponent();
	if (!Mapping)
	{
		BuildInput();
	}
	if (UEnhancedInputComponent* In = Cast<UEnhancedInputComponent>(InputComponent))
	{
		In->BindAction(SnapAction, ETriggerEvent::Started, this, &AG90PlayerController::OnSnap);
		In->BindAction(TabAction, ETriggerEvent::Started, this, &AG90PlayerController::OnTab);
		In->BindAction(JukeAction, ETriggerEvent::Started, this, &AG90PlayerController::OnJuke);
		In->BindAction(DiveAction, ETriggerEvent::Started, this, &AG90PlayerController::OnDive);
		In->BindAction(HighAction, ETriggerEvent::Started, this, &AG90PlayerController::OnHigh);
		In->BindAction(TeamSFAction, ETriggerEvent::Started, this, &AG90PlayerController::OnTeamSF);
		In->BindAction(TeamDENAction, ETriggerEvent::Started, this, &AG90PlayerController::OnTeamDEN);
		In->BindAction(PassActions[0], ETriggerEvent::Started, this, &AG90PlayerController::OnPass1);
		In->BindAction(PassActions[1], ETriggerEvent::Started, this, &AG90PlayerController::OnPass2);
		In->BindAction(PassActions[2], ETriggerEvent::Started, this, &AG90PlayerController::OnPass3);
		In->BindAction(PassActions[3], ETriggerEvent::Started, this, &AG90PlayerController::OnPass4);
		In->BindAction(PassActions[4], ETriggerEvent::Started, this, &AG90PlayerController::OnPass5);
		In->BindAction(SixAction, ETriggerEvent::Started, this, &AG90PlayerController::OnKeySix);
		In->BindAction(SevenAction, ETriggerEvent::Started, this, &AG90PlayerController::OnKeySeven);
		In->BindAction(EightAction, ETriggerEvent::Started, this, &AG90PlayerController::OnKeyEight);
	}
}

void AG90PlayerController::PollGamepad()
{
	if (!Director)
	{
		return;
	}
	float LX = 0.f, LY = 0.f;
	GetInputAnalogStickState(EControllerAnalogStick::CAS_LeftStick, LX, LY);
	float MX = 0.f, MY = 0.f;
	if (IsInputKeyDown(EKeys::D) || IsInputKeyDown(EKeys::Right)) MX += 1.f;
	if (IsInputKeyDown(EKeys::A) || IsInputKeyDown(EKeys::Left)) MX -= 1.f;
	if (IsInputKeyDown(EKeys::W) || IsInputKeyDown(EKeys::Up)) MY += 1.f;
	if (IsInputKeyDown(EKeys::S) || IsInputKeyDown(EKeys::Down)) MY -= 1.f;
	FVector2D Axis(FMath::Abs(LX) > 0.18f ? LX : MX, FMath::Abs(LY) > 0.18f ? LY : MY);
	const bool bSprint = IsInputKeyDown(EKeys::LeftShift) || IsInputKeyDown(EKeys::RightShift) || IsInputKeyDown(EKeys::Gamepad_RightShoulder);
	Director->SetUserAxis(Axis, bSprint);
}

void AG90PlayerController::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	PollGamepad();
}

void AG90PlayerController::OnSnap() { if (Director) Director->SnapOrKick(); }
void AG90PlayerController::OnTab() { if (Director) Director->SwitchDefender(); }
void AG90PlayerController::OnJuke() { if (Director) Director->Juke(); }
void AG90PlayerController::OnDive() { if (Director) Director->Dive(); }
void AG90PlayerController::OnHigh() { if (Director) Director->ToggleHighQuality(); }

void AG90PlayerController::OnPass1()
{
	if (!Director) return;
	if (Director->GetPhase() == EG90Phase::Call || Director->GetPhase() == EG90Phase::Kickoff) Director->SelectPlay(0);
	else Director->ThrowToSlot(1);
}
void AG90PlayerController::OnPass2()
{
	if (!Director) return;
	if (Director->GetPhase() == EG90Phase::Call) Director->SelectPlay(1);
	else Director->ThrowToSlot(2);
}
void AG90PlayerController::OnPass3()
{
	if (!Director) return;
	if (Director->GetPhase() == EG90Phase::Call) Director->SelectPlay(2);
	else Director->ThrowToSlot(3);
}
void AG90PlayerController::OnPass4()
{
	if (!Director) return;
	if (Director->GetPhase() == EG90Phase::Call) Director->SelectPlay(3);
	else Director->ThrowToSlot(4);
}
void AG90PlayerController::OnPass5()
{
	if (!Director) return;
	if (Director->GetPhase() == EG90Phase::Call) Director->SelectPlay(4);
	else Director->ThrowToSlot(5);
}
void AG90PlayerController::OnPick1() { if (Director) Director->SelectPlay(0); }
void AG90PlayerController::OnPick2() { if (Director) Director->SelectPlay(1); }
void AG90PlayerController::OnPick3() { if (Director) Director->SelectPlay(2); }
void AG90PlayerController::OnPick4() { if (Director) Director->SelectPlay(3); }
void AG90PlayerController::OnPick5() { if (Director) Director->SelectPlay(4); }
void AG90PlayerController::OnPick6() { if (Director) Director->SelectPlay(5); }
void AG90PlayerController::OnPick7() { if (Director) Director->SelectPlay(6); }
void AG90PlayerController::OnPick8() { if (Director) Director->SelectPlay(7); }
void AG90PlayerController::OnKeySix() { if (Director && Director->GetPhase() == EG90Phase::Call) Director->SelectPlay(5); }
void AG90PlayerController::OnKeySeven() { if (Director && Director->GetPhase() == EG90Phase::Call) Director->SelectPlay(6); }
void AG90PlayerController::OnKeyEight() { if (Director && Director->GetPhase() == EG90Phase::Call) Director->SelectPlay(7); }
void AG90PlayerController::OnTeamSF()
{
	if (Director && (Director->GetPhase() == EG90Phase::Title || Director->GetPhase() == EG90Phase::Select))
	{
		Director->StartExhibition(EG90TeamId::SF);
	}
}
void AG90PlayerController::OnTeamDEN()
{
	if (Director && (Director->GetPhase() == EG90Phase::Title || Director->GetPhase() == EG90Phase::Select))
	{
		Director->StartExhibition(EG90TeamId::DEN);
	}
}
