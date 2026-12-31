#include "UI/CWHudWidget.h"
#include "World/CWMissionDirector.h"
#include "Squad/CWCloneCharacter.h"
#include "Player/CWJediCharacter.h"
#include "Core/CWGameState.h"
#include "Core/CWOrderParser.h"
#include "Blueprint/WidgetTree.h"
#include "Components/CanvasPanel.h"
#include "Components/CanvasPanelSlot.h"
#include "Components/TextBlock.h"
#include "Components/VerticalBox.h"
#include "Components/VerticalBoxSlot.h"
#include "Components/Border.h"
#include "Components/EditableTextBox.h"
#include "Components/Button.h"
#include "Components/HorizontalBox.h"
#include "Kismet/GameplayStatics.h"
#include "GameFramework/PlayerController.h"

void UCWHudWidget::NativeOnInitialized()
{
	Super::NativeOnInitialized();
	BuildTree();
}

void UCWHudWidget::NativeConstruct()
{
	Super::NativeConstruct();
	SetVisibility(ESlateVisibility::SelfHitTestInvisible);
}

UTextBlock* UCWHudWidget::MakeText(const FName& Name, const FString& Value, int32 Size, const FLinearColor& Color)
{
	UTextBlock* Text = WidgetTree->ConstructWidget<UTextBlock>(UTextBlock::StaticClass(), Name);
	Text->SetText(FText::FromString(Value));
	FSlateFontInfo Font = Text->GetFont();
	Font.Size = Size;
	Text->SetFont(Font);
	Text->SetColorAndOpacity(FSlateColor(Color));
	return Text;
}

void UCWHudWidget::BuildTree()
{
	if (!WidgetTree || RootCanvas)
	{
		return;
	}
	RootCanvas = WidgetTree->ConstructWidget<UCanvasPanel>(UCanvasPanel::StaticClass(), TEXT("Root"));
	WidgetTree->RootWidget = RootCanvas;

	SquadBox = WidgetTree->ConstructWidget<UVerticalBox>(UVerticalBox::StaticClass(), TEXT("SquadBox"));
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(SquadBox))
	{
		PanelSlot->SetAnchors(FAnchors(0.f, 1.f, 0.f, 1.f));
		PanelSlot->SetAlignment(FVector2D(0.f, 1.f));
		PanelSlot->SetPosition(FVector2D(28.f, -28.f));
		PanelSlot->SetAutoSize(true);
	}

	CompassText = MakeText(TEXT("Compass"), TEXT("N"), 18, FLinearColor(0.95f, 0.86f, 0.62f));
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(CompassText))
	{
		PanelSlot->SetAnchors(FAnchors(0.5f, 0.f, 0.5f, 0.f));
		PanelSlot->SetAlignment(FVector2D(0.5f, 0.f));
		PanelSlot->SetPosition(FVector2D(0.f, 18.f));
		PanelSlot->SetAutoSize(true);
	}

	ObjectiveText = MakeText(TEXT("Objective"), TEXT("Pick your kit"), 16, FLinearColor(0.85f, 0.9f, 1.f));
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(ObjectiveText))
	{
		PanelSlot->SetAnchors(FAnchors(0.5f, 0.f, 0.5f, 0.f));
		PanelSlot->SetAlignment(FVector2D(0.5f, 0.f));
		PanelSlot->SetPosition(FVector2D(0.f, 48.f));
		PanelSlot->SetAutoSize(true);
	}

	AmmoText = MakeText(TEXT("Ammo"), TEXT("SABER"), 20, FLinearColor(0.4f, 0.7f, 1.f));
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(AmmoText))
	{
		PanelSlot->SetAnchors(FAnchors(1.f, 1.f, 1.f, 1.f));
		PanelSlot->SetAlignment(FVector2D(1.f, 1.f));
		PanelSlot->SetPosition(FVector2D(-32.f, -32.f));
		PanelSlot->SetAutoSize(true);
	}

	HealthText = MakeText(TEXT("Health"), TEXT("HP 140"), 16, FLinearColor(0.7f, 1.f, 0.7f));
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(HealthText))
	{
		PanelSlot->SetAnchors(FAnchors(1.f, 1.f, 1.f, 1.f));
		PanelSlot->SetAlignment(FVector2D(1.f, 1.f));
		PanelSlot->SetPosition(FVector2D(-32.f, -64.f));
		PanelSlot->SetAutoSize(true);
	}

	CaptionText = MakeText(TEXT("Caption"), TEXT(""), 18, FLinearColor(1.f, 0.92f, 0.7f));
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(CaptionText))
	{
		PanelSlot->SetAnchors(FAnchors(0.5f, 1.f, 0.5f, 1.f));
		PanelSlot->SetAlignment(FVector2D(0.5f, 1.f));
		PanelSlot->SetPosition(FVector2D(0.f, -90.f));
		PanelSlot->SetAutoSize(true);
	}

	WheelBorder = WidgetTree->ConstructWidget<UBorder>(UBorder::StaticClass(), TEXT("WheelBorder"));
	WheelBorder->SetBrushColor(FLinearColor(0.02f, 0.03f, 0.05f, 0.72f));
	WheelBorder->SetVisibility(ESlateVisibility::Collapsed);
	WheelText = MakeText(TEXT("WheelText"), TEXT("FOCUS FIRE\nSUPPRESS     FLANK\n     HOLD"), 18, FLinearColor::White);
	WheelBorder->AddChild(WheelText);
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(WheelBorder))
	{
		PanelSlot->SetAnchors(FAnchors(1.f, 1.f, 1.f, 1.f));
		PanelSlot->SetAlignment(FVector2D(1.f, 1.f));
		PanelSlot->SetPosition(FVector2D(-40.f, -120.f));
		PanelSlot->SetSize(FVector2D(280.f, 180.f));
	}

	CommandBox = WidgetTree->ConstructWidget<UEditableTextBox>(UEditableTextBox::StaticClass(), TEXT("CommandBox"));
	CommandBox->SetHintText(FText::FromString(TEXT("Order: Rex, breach tower  |  Echo, hack the console")));
	CommandBox->SetVisibility(ESlateVisibility::Collapsed);
	CommandBox->OnTextCommitted.AddDynamic(this, &UCWHudWidget::OnCommandCommitted);
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(CommandBox))
	{
		PanelSlot->SetAnchors(FAnchors(0.5f, 1.f, 0.5f, 1.f));
		PanelSlot->SetAlignment(FVector2D(0.5f, 1.f));
		PanelSlot->SetPosition(FVector2D(0.f, -140.f));
		PanelSlot->SetSize(FVector2D(640.f, 40.f));
	}

	LoadoutBorder = WidgetTree->ConstructWidget<UBorder>(UBorder::StaticClass(), TEXT("Loadout"));
	LoadoutBorder->SetBrushColor(FLinearColor(0.04f, 0.03f, 0.02f, 0.82f));
	UVerticalBox* LoadCol = WidgetTree->ConstructWidget<UVerticalBox>(UVerticalBox::StaticClass(), TEXT("LoadCol"));
	LoadCol->AddChildToVerticalBox(MakeText(TEXT("LoadTitle"), TEXT("GEONOSIS ASSAULT"), 28, FLinearColor(1.f, 0.78f, 0.4f)));
	LoadCol->AddChildToVerticalBox(MakeText(TEXT("LoadHint"), TEXT("Pick armour and weapons first. The droids wait."), 16, FLinearColor(0.9f, 0.85f, 0.7f)));

	UButton* JediBtn = WidgetTree->ConstructWidget<UButton>(UButton::StaticClass(), TEXT("JediBtn"));
	JediBtn->AddChild(MakeText(TEXT("JediLbl"), TEXT("Jedi  —  saber, deflect, Force push"), 18, FLinearColor::White));
	JediBtn->OnClicked.AddDynamic(this, &UCWHudWidget::OnJediClicked);
	LoadCol->AddChildToVerticalBox(JediBtn);

	UButton* CloneBtn = WidgetTree->ConstructWidget<UButton>(UButton::StaticClass(), TEXT("CloneBtn"));
	CloneBtn->AddChild(MakeText(TEXT("CloneLbl"), TEXT("Clone trooper  —  DC-15 blaster"), 18, FLinearColor::White));
	CloneBtn->OnClicked.AddDynamic(this, &UCWHudWidget::OnCloneClicked);
	LoadCol->AddChildToVerticalBox(CloneBtn);

	LoadoutBorder->AddChild(LoadCol);
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(LoadoutBorder))
	{
		PanelSlot->SetAnchors(FAnchors(0.5f, 0.5f, 0.5f, 0.5f));
		PanelSlot->SetAlignment(FVector2D(0.5f, 0.5f));
		PanelSlot->SetSize(FVector2D(560.f, 260.f));
	}
}

void UCWHudWidget::SetDirector(ACWMissionDirector* InDirector)
{
	Director = InDirector;
}

void UCWHudWidget::ToggleOrderWheel(bool bShow)
{
	bWheelOpen = bShow;
	if (WheelBorder)
	{
		WheelBorder->SetVisibility(bShow ? ESlateVisibility::Visible : ESlateVisibility::Collapsed);
	}
}

void UCWHudWidget::ToggleCommandBox(bool bShow)
{
	bCommandOpen = bShow;
	if (!CommandBox)
	{
		return;
	}
	CommandBox->SetVisibility(bShow ? ESlateVisibility::Visible : ESlateVisibility::Collapsed);
	if (APlayerController* PC = GetOwningPlayer())
	{
		if (bShow)
		{
			PC->SetShowMouseCursor(true);
			FInputModeGameAndUI Mode;
			Mode.SetWidgetToFocus(CommandBox->TakeWidget());
			Mode.SetLockMouseToViewportBehavior(EMouseLockMode::DoNotLock);
			PC->SetInputMode(Mode);
			CommandBox->SetKeyboardFocus();
		}
		else
		{
			PC->SetShowMouseCursor(bLoadoutOpen);
			if (!bLoadoutOpen)
			{
				PC->SetInputMode(FInputModeGameOnly());
			}
		}
	}
}

void UCWHudWidget::ToggleLoadout(bool bShow)
{
	bLoadoutOpen = bShow;
	if (LoadoutBorder)
	{
		LoadoutBorder->SetVisibility(bShow ? ESlateVisibility::Visible : ESlateVisibility::Collapsed);
	}
	if (APlayerController* PC = GetOwningPlayer())
	{
		PC->SetShowMouseCursor(bShow);
		if (bShow)
		{
			FInputModeGameAndUI Mode;
			Mode.SetLockMouseToViewportBehavior(EMouseLockMode::DoNotLock);
			PC->SetInputMode(Mode);
		}
		else
		{
			PC->SetInputMode(FInputModeGameOnly());
		}
	}
}

void UCWHudWidget::OnCommandCommitted(const FText& Text, ETextCommit::Type CommitType)
{
	if (CommitType == ETextCommit::OnEnter)
	{
		SubmitCommandText();
	}
}

void UCWHudWidget::SubmitCommandText()
{
	if (!CommandBox || !Director.IsValid())
	{
		return;
	}
	const FString Line = CommandBox->GetText().ToString();
	CommandBox->SetText(FText::GetEmpty());
	ToggleCommandBox(false);
	Director->IssueParsedOrder(UCWOrderParser::Parse(Line));
}

void UCWHudWidget::OnJediClicked()
{
	if (Director.IsValid())
	{
		Director->ConfirmLoadout(ECWPlayerKit::Jedi);
	}
	ToggleLoadout(false);
}

void UCWHudWidget::OnCloneClicked()
{
	if (Director.IsValid())
	{
		Director->ConfirmLoadout(ECWPlayerKit::CloneTrooper);
	}
	ToggleLoadout(false);
}

void UCWHudWidget::ChooseWheelByMouse()
{
	if (!bWheelOpen || !Director.IsValid())
	{
		return;
	}
	APlayerController* PC = GetOwningPlayer();
	if (!PC)
	{
		return;
	}
	float MX = 0.f, MY = 0.f;
	PC->GetMousePosition(MX, MY);
	int32 SX = 0, SY = 0;
	PC->GetViewportSize(SX, SY);
	const FVector2D Center(SX * 0.82f, SY * 0.78f);
	const FVector2D Delta(MX - Center.X, Center.Y - MY);
	ECWOrder Order = ECWOrder::Hold;
	if (FMath::Abs(Delta.X) > FMath::Abs(Delta.Y))
	{
		Order = Delta.X > 0.f ? ECWOrder::Flank : ECWOrder::Suppress;
	}
	else
	{
		Order = Delta.Y > 0.f ? ECWOrder::FocusFire : ECWOrder::Hold;
	}
	Director->IssueWheelOrder(Order);
}

void UCWHudWidget::NativeTick(const FGeometry& MyGeometry, float InDeltaTime)
{
	Super::NativeTick(MyGeometry, InDeltaTime);
	RefreshSquad();
	RefreshCompass();
	RefreshObjective();
	RefreshAmmo();
	RefreshWheel();
	if (ACWGameState* GS = GetWorld() ? GetWorld()->GetGameState<ACWGameState>() : nullptr)
	{
		if (CaptionText)
		{
			CaptionText->SetText(FText::FromString(GS->LastOrderCaption));
		}
	}
}

void UCWHudWidget::RefreshSquad()
{
	if (!SquadBox || !Director.IsValid())
	{
		return;
	}
	SquadBox->ClearChildren();
	for (ACWCloneCharacter* C : Director->GetSquad())
	{
		if (!C) continue;
		const FString Line = FString::Printf(TEXT("%s   %d    %s    trust %d"),
			*C->GetDisplayName().ToUpper(),
			FMath::RoundToInt(C->GetHealth()),
			*C->GetTaskLabel(),
			FMath::RoundToInt(C->Mind.Trust));
		UTextBlock* Row = MakeText(*FString::Printf(TEXT("Row_%s"), *C->GetDisplayName()), Line, 15, CWCloneTint(C->CloneId) + FLinearColor(0.5f, 0.5f, 0.5f));
		SquadBox->AddChildToVerticalBox(Row);
	}
}

void UCWHudWidget::RefreshCompass()
{
	APawn* Pawn = GetOwningPlayerPawn();
	if (!Pawn || !CompassText)
	{
		return;
	}
	const float Yaw = FMath::UnwindDegrees(Pawn->GetControlRotation().Yaw);
	const TCHAR* Dir = TEXT("N");
	if (Yaw >= -22.5f && Yaw < 22.5f) Dir = TEXT("N");
	else if (Yaw >= 22.5f && Yaw < 67.5f) Dir = TEXT("NE");
	else if (Yaw >= 67.5f && Yaw < 112.5f) Dir = TEXT("E");
	else if (Yaw >= 112.5f && Yaw < 157.5f) Dir = TEXT("SE");
	else if (Yaw >= 157.5f || Yaw < -157.5f) Dir = TEXT("S");
	else if (Yaw >= -157.5f && Yaw < -112.5f) Dir = TEXT("SW");
	else if (Yaw >= -112.5f && Yaw < -67.5f) Dir = TEXT("W");
	else Dir = TEXT("NW");
	CompassText->SetText(FText::FromString(FString::Printf(TEXT("%s   %.0f"), Dir, Yaw)));
}

void UCWHudWidget::RefreshObjective()
{
	ACWGameState* GS = GetWorld() ? GetWorld()->GetGameState<ACWGameState>() : nullptr;
	APawn* Pawn = GetOwningPlayerPawn();
	if (!GS || !ObjectiveText)
	{
		return;
	}
	FString Line = GS->ObjectiveTitle + TEXT("  —  ") + GS->ObjectiveDetail;
	if (Pawn && !GS->ObjectiveLocation.IsNearlyZero())
	{
		const int32 Metres = FMath::RoundToInt(FVector::Dist(Pawn->GetActorLocation(), GS->ObjectiveLocation) / 100.f);
		Line += FString::Printf(TEXT("   [%dm]"), Metres);
	}
	ObjectiveText->SetText(FText::FromString(Line));
}

void UCWHudWidget::RefreshAmmo()
{
	ACWJediCharacter* Jedi = Cast<ACWJediCharacter>(GetOwningPlayerPawn());
	if (!Jedi)
	{
		return;
	}
	if (AmmoText)
	{
		AmmoText->SetText(FText::FromString(Jedi->IsCloneKit()
			? FString::Printf(TEXT("DC-15   %d"), Jedi->GetAmmo())
			: TEXT("LIGHTSABER")));
	}
	if (HealthText)
	{
		HealthText->SetText(FText::FromString(FString::Printf(TEXT("HP  %d"), FMath::RoundToInt(Jedi->GetHealth()))));
	}
}

void UCWHudWidget::RefreshWheel()
{
	if (WheelText && bWheelOpen)
	{
		WheelText->SetText(FText::FromString(TEXT("   FOCUS FIRE\nSUPPRESS      FLANK\n      HOLD\nRelease Tab to issue")));
	}
}
