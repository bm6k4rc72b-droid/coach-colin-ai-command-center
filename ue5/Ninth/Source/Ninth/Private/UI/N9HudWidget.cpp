#include "UI/N9HudWidget.h"
#include "Core/N9GameState.h"
#include "Mission/N9MissionDirector.h"
#include "Player/N9Character.h"
#include "Vehicle/N9Vehicle.h"
#include "Blueprint/WidgetTree.h"
#include "Components/CanvasPanel.h"
#include "Components/CanvasPanelSlot.h"
#include "Components/TextBlock.h"
#include "Components/Border.h"
#include "Kismet/GameplayStatics.h"
#include "Rendering/DrawElements.h"

void UN9HudWidget::NativeOnInitialized()
{
	Super::NativeOnInitialized();
	BuildTree();
}

void UN9HudWidget::NativeConstruct()
{
	Super::NativeConstruct();
	SetVisibility(ESlateVisibility::SelfHitTestInvisible);
}

UTextBlock* UN9HudWidget::MakeText(const FName& Name, const FString& Value, int32 Size, const FLinearColor& Color)
{
	UTextBlock* Text = WidgetTree->ConstructWidget<UTextBlock>(UTextBlock::StaticClass(), Name);
	Text->SetText(FText::FromString(Value));
	FSlateFontInfo Font = Text->GetFont();
	Font.Size = Size;
	Text->SetFont(Font);
	Text->SetColorAndOpacity(FSlateColor(Color));
	return Text;
}

void UN9HudWidget::BuildTree()
{
	if (!WidgetTree || RootCanvas)
	{
		return;
	}
	RootCanvas = WidgetTree->ConstructWidget<UCanvasPanel>(UCanvasPanel::StaticClass(), TEXT("Root"));
	WidgetTree->RootWidget = RootCanvas;

	ObjectiveText = MakeText(TEXT("Objective"), TEXT("Ninth & Nowhere"), 18, FLinearColor(1.f, 0.86f, 0.4f));
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(ObjectiveText))
	{
		PanelSlot->SetAnchors(FAnchors(0.5f, 0.f, 0.5f, 0.f));
		PanelSlot->SetAlignment(FVector2D(0.5f, 0.f));
		PanelSlot->SetPosition(FVector2D(0.f, 24.f));
		PanelSlot->SetAutoSize(true);
	}
	HintText = MakeText(TEXT("Hint"), TEXT(""), 14, FLinearColor(0.85f, 0.9f, 1.f));
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(HintText))
	{
		PanelSlot->SetAnchors(FAnchors(0.5f, 0.f, 0.5f, 0.f));
		PanelSlot->SetAlignment(FVector2D(0.5f, 0.f));
		PanelSlot->SetPosition(FVector2D(0.f, 50.f));
		PanelSlot->SetAutoSize(true);
	}
	CashText = MakeText(TEXT("Cash"), TEXT("$120"), 20, FLinearColor(0.7f, 1.f, 0.7f));
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(CashText))
	{
		PanelSlot->SetAnchors(FAnchors(1.f, 0.f, 1.f, 0.f));
		PanelSlot->SetAlignment(FVector2D(1.f, 0.f));
		PanelSlot->SetPosition(FVector2D(-28.f, 24.f));
		PanelSlot->SetAutoSize(true);
	}
	ClockText = MakeText(TEXT("Clock"), TEXT("4:35 pm"), 16, FLinearColor::White);
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(ClockText))
	{
		PanelSlot->SetAnchors(FAnchors(1.f, 0.f, 1.f, 0.f));
		PanelSlot->SetAlignment(FVector2D(1.f, 0.f));
		PanelSlot->SetPosition(FVector2D(-28.f, 50.f));
		PanelSlot->SetAutoSize(true);
	}
	HeatText = MakeText(TEXT("Heat"), TEXT(""), 18, FLinearColor(1.f, 0.85f, 0.2f));
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(HeatText))
	{
		PanelSlot->SetAnchors(FAnchors(1.f, 0.f, 1.f, 0.f));
		PanelSlot->SetAlignment(FVector2D(1.f, 0.f));
		PanelSlot->SetPosition(FVector2D(-28.f, 74.f));
		PanelSlot->SetAutoSize(true);
	}
	WeaponText = MakeText(TEXT("Weapon"), TEXT("Hands"), 16, FLinearColor(0.9f, 0.9f, 0.95f));
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(WeaponText))
	{
		PanelSlot->SetAnchors(FAnchors(1.f, 1.f, 1.f, 1.f));
		PanelSlot->SetAlignment(FVector2D(1.f, 1.f));
		PanelSlot->SetPosition(FVector2D(-28.f, -28.f));
		PanelSlot->SetAutoSize(true);
	}
	PlaceText = MakeText(TEXT("Place"), TEXT("Tannery"), 14, FLinearColor(0.8f, 0.85f, 0.9f));
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(PlaceText))
	{
		PanelSlot->SetAnchors(FAnchors(0.f, 1.f, 0.f, 1.f));
		PanelSlot->SetAlignment(FVector2D(0.f, 1.f));
		PanelSlot->SetPosition(FVector2D(28.f, -200.f));
		PanelSlot->SetAutoSize(true);
	}
	RadioText = MakeText(TEXT("Radio"), TEXT("99.1 Low Tide"), 13, FLinearColor(0.7f, 0.8f, 1.f));
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(RadioText))
	{
		PanelSlot->SetAnchors(FAnchors(0.f, 0.f, 0.f, 0.f));
		PanelSlot->SetPosition(FVector2D(28.f, 24.f));
		PanelSlot->SetAutoSize(true);
	}
	SpeedText = MakeText(TEXT("Speed"), TEXT(""), 22, FLinearColor::White);
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(SpeedText))
	{
		PanelSlot->SetAnchors(FAnchors(0.5f, 1.f, 0.5f, 1.f));
		PanelSlot->SetAlignment(FVector2D(0.5f, 1.f));
		PanelSlot->SetPosition(FVector2D(0.f, -36.f));
		PanelSlot->SetAutoSize(true);
	}
	MapPanel = WidgetTree->ConstructWidget<UBorder>(UBorder::StaticClass(), TEXT("MapPanel"));
	MapPanel->SetBrushColor(FLinearColor(0.04f, 0.07f, 0.1f, 0.72f));
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(MapPanel))
	{
		PanelSlot->SetAnchors(FAnchors(0.f, 1.f, 0.f, 1.f));
		PanelSlot->SetAlignment(FVector2D(0.f, 1.f));
		PanelSlot->SetPosition(FVector2D(24.f, -24.f));
		PanelSlot->SetSize(FVector2D(180.f, 160.f));
	}
}

void UN9HudWidget::NativeTick(const FGeometry& MyGeometry, float InDeltaTime)
{
	Super::NativeTick(MyGeometry, InDeltaTime);
	AN9GameState* GS = GetWorld() ? GetWorld()->GetGameState<AN9GameState>() : nullptr;
	if (!GS)
	{
		return;
	}
	if (ObjectiveText) ObjectiveText->SetText(FText::FromString(GS->Objective));
	if (HintText) HintText->SetText(FText::FromString(GS->Hint));
	if (CashText) CashText->SetText(FText::FromString(FString::Printf(TEXT("$%d"), GS->Cash)));
	const int32 H = FMath::FloorToInt(GS->Hour);
	const int32 M = FMath::FloorToInt(FMath::Frac(GS->Hour) * 60.f);
	const int32 H12 = (H % 12) == 0 ? 12 : (H % 12);
	if (ClockText) ClockText->SetText(FText::FromString(FString::Printf(TEXT("%d:%02d %s"), H12, M, H < 12 ? TEXT("am") : TEXT("pm"))));
	FString Lamps;
	for (int32 i = 0; i < 5; ++i) Lamps += i < GS->Lamps ? TEXT("*") : TEXT(".");
	if (GS->Lamps > 0 && !GS->bSeen) Lamps += TEXT(" search");
	if (HeatText) HeatText->SetText(FText::FromString(Lamps));
	if (WeaponText) WeaponText->SetText(FText::FromString(GS->bInVehicle ? FString::Printf(TEXT("%s"), *GS->WeaponName) : FString::Printf(TEXT("%s  %d/%d"), *GS->WeaponName, GS->Mag, GS->Reserve)));
	if (RadioText) RadioText->SetText(FText::FromString(GS->Radio));
	if (SpeedText) SpeedText->SetText(GS->bInVehicle ? FText::FromString(FString::Printf(TEXT("%d mph"), FMath::RoundToInt(GS->SpeedMph))) : FText::GetEmpty());
	if (APawn* Pawn = GetOwningPlayerPawn())
	{
		if (PlaceText) PlaceText->SetText(FText::FromString(GS->Place));
	}
}

int32 UN9HudWidget::NativePaint(const FPaintArgs& Args, const FGeometry& AllottedGeometry, const FSlateRect& MyCullingRect, FSlateWindowElementList& OutDrawElements, int32 LayerId, const FWidgetStyle& InWidgetStyle, bool bParentEnabled) const
{
	LayerId = Super::NativePaint(Args, AllottedGeometry, MyCullingRect, OutDrawElements, LayerId, InWidgetStyle, bParentEnabled);
	APawn* Pawn = GetOwningPlayerPawn();
	if (!Pawn)
	{
		return LayerId;
	}
	const FVector Loc = Pawn->GetActorLocation();
	const FVector2D Origin(24.f, AllottedGeometry.GetLocalSize().Y - 184.f);
	const FVector2D Size(180.f, 160.f);
	auto ToMap = [&](const FVector& W) {
		const float U = (W.X / 100.f + 376.f) / 752.f;
		const float V = (W.Y / 100.f + 412.f) / 858.f;
		return Origin + FVector2D(U * Size.X, V * Size.Y);
	};
	TArray<FVector2D> PlayerDot;
	const FVector2D P = ToMap(Loc);
	PlayerDot.Add(P);
	PlayerDot.Add(P + FVector2D(3.f, 0.f));
	FSlateDrawElement::MakeLines(OutDrawElements, LayerId + 1, AllottedGeometry.ToPaintGeometry(), PlayerDot, ESlateDrawEffect::None, FLinearColor::White, true, 4.f);

	TArray<AActor*> Missions;
	UGameplayStatics::GetAllActorsOfClass(GetWorld(), AN9MissionDirector::StaticClass(), Missions);
	if (Missions.Num())
	{
		AN9MissionDirector* Dir = Cast<AN9MissionDirector>(Missions[0]);
		if (Dir && Dir->bHasGoal)
		{
			TArray<FVector2D> GoalDot;
			const FVector2D G = ToMap(Dir->Goal);
			GoalDot.Add(G);
			GoalDot.Add(G + FVector2D(4.f, 0.f));
			FSlateDrawElement::MakeLines(OutDrawElements, LayerId + 1, AllottedGeometry.ToPaintGeometry(), GoalDot, ESlateDrawEffect::None, FLinearColor(1.f, 0.8f, 0.2f), true, 5.f);
		}
	}
	return LayerId + 2;
}
