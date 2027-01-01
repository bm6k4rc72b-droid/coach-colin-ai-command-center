#include "UI/ORHudWidget.h"
#include "World/ORMissionDirector.h"
#include "Player/ORJediCharacter.h"
#include "Core/ORGameState.h"
#include "Blueprint/WidgetTree.h"
#include "Components/CanvasPanel.h"
#include "Components/CanvasPanelSlot.h"
#include "Components/TextBlock.h"
#include "Kismet/GameplayStatics.h"

void UORHudWidget::NativeOnInitialized()
{
	Super::NativeOnInitialized();
	BuildTree();
}

void UORHudWidget::NativeConstruct()
{
	Super::NativeConstruct();
	SetVisibility(ESlateVisibility::SelfHitTestInvisible);
}

void UORHudWidget::SetDirector(AORMissionDirector* InDirector)
{
	Director = InDirector;
}

UTextBlock* UORHudWidget::MakeText(const FName& Name, const FString& Value, int32 Size, const FLinearColor& Color)
{
	UTextBlock* Text = WidgetTree->ConstructWidget<UTextBlock>(UTextBlock::StaticClass(), Name);
	Text->SetText(FText::FromString(Value));
	FSlateFontInfo Font = Text->GetFont();
	Font.Size = Size;
	Text->SetFont(Font);
	Text->SetColorAndOpacity(FSlateColor(Color));
	return Text;
}

void UORHudWidget::BuildTree()
{
	if (!WidgetTree || RootCanvas)
	{
		return;
	}
	RootCanvas = WidgetTree->ConstructWidget<UCanvasPanel>(UCanvasPanel::StaticClass(), TEXT("Root"));
	WidgetTree->RootWidget = RootCanvas;
	const FLinearColor Gold(0.72f, 0.62f, 0.38f);
	const FLinearColor Pale(0.82f, 0.86f, 0.92f);

	TitleText = MakeText(TEXT("Title"), TEXT("CLONE WARS: THE OUTER RIM"), 22, Gold);
	if (UCanvasPanelSlot* CanvasSlot = RootCanvas->AddChildToCanvas(TitleText))
	{
		CanvasSlot->SetAnchors(FAnchors(0.5f, 0.f, 0.5f, 0.f));
		CanvasSlot->SetAlignment(FVector2D(0.5f, 0.f));
		CanvasSlot->SetPosition(FVector2D(0.f, 18.f));
		CanvasSlot->SetAutoSize(true);
	}
	ObjectiveText = MakeText(TEXT("Objective"), TEXT(""), 18, Pale);
	if (UCanvasPanelSlot* CanvasSlot = RootCanvas->AddChildToCanvas(ObjectiveText))
	{
		CanvasSlot->SetPosition(FVector2D(28.f, 56.f));
		CanvasSlot->SetAutoSize(true);
	}
	HintText = MakeText(TEXT("Hint"), TEXT(""), 14, FLinearColor(0.6f, 0.68f, 0.78f));
	if (UCanvasPanelSlot* CanvasSlot = RootCanvas->AddChildToCanvas(HintText))
	{
		CanvasSlot->SetPosition(FVector2D(28.f, 82.f));
		CanvasSlot->SetAutoSize(true);
	}
	StatsText = MakeText(TEXT("Stats"), TEXT(""), 15, Pale);
	if (UCanvasPanelSlot* CanvasSlot = RootCanvas->AddChildToCanvas(StatsText))
	{
		CanvasSlot->SetAnchors(FAnchors(0.f, 1.f, 0.f, 1.f));
		CanvasSlot->SetAlignment(FVector2D(0.f, 1.f));
		CanvasSlot->SetPosition(FVector2D(28.f, -28.f));
		CanvasSlot->SetAutoSize(true);
	}
	BossText = MakeText(TEXT("Boss"), TEXT(""), 16, FLinearColor(0.9f, 0.35f, 0.28f));
	if (UCanvasPanelSlot* CanvasSlot = RootCanvas->AddChildToCanvas(BossText))
	{
		CanvasSlot->SetAnchors(FAnchors(0.5f, 0.f, 0.5f, 0.f));
		CanvasSlot->SetAlignment(FVector2D(0.5f, 0.f));
		CanvasSlot->SetPosition(FVector2D(0.f, 48.f));
		CanvasSlot->SetAutoSize(true);
	}
	WheelText = MakeText(TEXT("Wheel"), TEXT(""), 16, Gold);
	if (UCanvasPanelSlot* CanvasSlot = RootCanvas->AddChildToCanvas(WheelText))
	{
		CanvasSlot->SetAnchors(FAnchors(0.5f, 0.5f, 0.5f, 0.5f));
		CanvasSlot->SetAlignment(FVector2D(0.5f, 0.5f));
		CanvasSlot->SetAutoSize(true);
	}
	CaptionText = MakeText(TEXT("Caption"), TEXT(""), 16, Pale);
	if (UCanvasPanelSlot* CanvasSlot = RootCanvas->AddChildToCanvas(CaptionText))
	{
		CanvasSlot->SetAnchors(FAnchors(0.5f, 1.f, 0.5f, 1.f));
		CanvasSlot->SetAlignment(FVector2D(0.5f, 1.f));
		CanvasSlot->SetPosition(FVector2D(0.f, -80.f));
		CanvasSlot->SetAutoSize(true);
	}
}

void UORHudWidget::NativeTick(const FGeometry& MyGeometry, float InDeltaTime)
{
	Super::NativeTick(MyGeometry, InDeltaTime);
	AORJediCharacter* Jedi = Cast<AORJediCharacter>(UGameplayStatics::GetPlayerPawn(GetWorld(), 0));
	AORGameState* GS = GetWorld() ? GetWorld()->GetGameState<AORGameState>() : nullptr;
	if (ObjectiveText && GS)
	{
		ObjectiveText->SetText(FText::FromString(GS->Objective));
	}
	if (HintText && GS)
	{
		HintText->SetText(FText::FromString(GS->Hint));
	}
	if (CaptionText && GS)
	{
		CaptionText->SetText(FText::FromString(GS->Caption));
	}
	if (BossText && GS)
	{
		if (GS->BossMaxHealth > 0.f && GS->BossHealth > 0.f)
		{
			BossText->SetText(FText::FromString(FString::Printf(TEXT("%s  %.0f / %.0f"), *GS->BossName, GS->BossHealth, GS->BossMaxHealth)));
		}
		else
		{
			BossText->SetText(FText::GetEmpty());
		}
	}
	if (StatsText && Jedi)
	{
		StatsText->SetText(FText::FromString(FString::Printf(
			TEXT("%s\nHP %.0f/%.0f   Force %.0f   Stamina %.0f   Fury %.0f   Bacta %d\nZ ignite  LMB cut  RMB guard  Q push  E pull  F lightning  R throw  X barrier  Y Rend  T fury  H bacta  G wheel"),
			*Jedi->GetJediName(), Jedi->GetHealth(), Jedi->GetMaxHealth(), Jedi->GetForce(), Jedi->GetStamina(), Jedi->GetFury(), Jedi->GetBacta())));
	}
	if (WheelText && Jedi)
	{
		if (Jedi->IsWheelOpen())
		{
			static const TCHAR* Names[] = { TEXT("Force heal"), TEXT("Droid override"), TEXT("Force stasis"), TEXT("Force slam"), TEXT("Seeker sparks"), TEXT("LAAT strike") };
			const int32 Idx = static_cast<int32>(Jedi->GetWheelPower());
			WheelText->SetText(FText::FromString(FString::Printf(TEXT("POWER WHEEL\n%s"), Names[FMath::Clamp(Idx, 0, 5)])));
		}
		else
		{
			WheelText->SetText(FText::GetEmpty());
		}
	}
}
