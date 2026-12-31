#include "UI/G90HudWidget.h"
#include "World/G90MatchDirector.h"
#include "Core/G90GameState.h"
#include "Core/G90Roster.h"
#include "Blueprint/WidgetTree.h"
#include "Components/CanvasPanel.h"
#include "Components/CanvasPanelSlot.h"
#include "Components/TextBlock.h"
#include "Components/VerticalBox.h"
#include "Components/VerticalBoxSlot.h"
#include "Components/Border.h"
#include "Components/Button.h"
#include "Kismet/GameplayStatics.h"

void UG90HudWidget::NativeOnInitialized()
{
	Super::NativeOnInitialized();
	BuildTree();
}

void UG90HudWidget::NativeConstruct()
{
	Super::NativeConstruct();
	SetVisibility(ESlateVisibility::SelfHitTestInvisible);
}

void UG90HudWidget::SetDirector(AG90MatchDirector* InDirector)
{
	Director = InDirector;
}

UTextBlock* UG90HudWidget::MakeText(const FName& Name, const FString& Value, int32 Size, const FLinearColor& Color)
{
	UTextBlock* Text = WidgetTree->ConstructWidget<UTextBlock>(UTextBlock::StaticClass(), Name);
	Text->SetText(FText::FromString(Value));
	FSlateFontInfo Font = Text->GetFont();
	Font.Size = Size;
	Text->SetFont(Font);
	Text->SetColorAndOpacity(FSlateColor(Color));
	return Text;
}

UButton* UG90HudWidget::MakeButton(const FName& Name, const FString& Label)
{
	UButton* Button = WidgetTree->ConstructWidget<UButton>(UButton::StaticClass(), Name);
	UTextBlock* Text = MakeText(*FString::Printf(TEXT("%s_L"), *Name.ToString()), Label, 16, FLinearColor(0.95f, 0.93f, 0.88f));
	Button->AddChild(Text);
	return Button;
}

void UG90HudWidget::BuildTree()
{
	if (!WidgetTree || RootCanvas)
	{
		return;
	}
	RootCanvas = WidgetTree->ConstructWidget<UCanvasPanel>(UCanvasPanel::StaticClass(), TEXT("Root"));
	WidgetTree->RootWidget = RootCanvas;

	ScoreText = MakeText(TEXT("Score"), TEXT("SF 0   DEN 0    Q1 5:00"), 22, FLinearColor(0.98f, 0.94f, 0.82f));
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(ScoreText))
	{
		PanelSlot->SetAnchors(FAnchors(0.5f, 0.f, 0.5f, 0.f));
		PanelSlot->SetAlignment(FVector2D(0.5f, 0.f));
		PanelSlot->SetPosition(FVector2D(0.f, 16.f));
		PanelSlot->SetAutoSize(true);
	}
	DownText = MakeText(TEXT("Down"), TEXT("1st & 10"), 16, FLinearColor(0.85f, 0.9f, 1.f));
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(DownText))
	{
		PanelSlot->SetAnchors(FAnchors(0.5f, 0.f, 0.5f, 0.f));
		PanelSlot->SetAlignment(FVector2D(0.5f, 0.f));
		PanelSlot->SetPosition(FVector2D(0.f, 46.f));
		PanelSlot->SetAutoSize(true);
	}
	WhoText = MakeText(TEXT("Who"), TEXT(""), 15, FLinearColor(0.9f, 0.82f, 0.55f));
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(WhoText))
	{
		PanelSlot->SetAnchors(FAnchors(0.f, 1.f, 0.f, 1.f));
		PanelSlot->SetAlignment(FVector2D(0.f, 1.f));
		PanelSlot->SetPosition(FVector2D(24.f, -28.f));
		PanelSlot->SetAutoSize(true);
	}
	BannerText = MakeText(TEXT("Banner"), TEXT(""), 28, FLinearColor(1.f, 0.86f, 0.35f));
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(BannerText))
	{
		PanelSlot->SetAnchors(FAnchors(0.5f, 0.38f, 0.5f, 0.38f));
		PanelSlot->SetAlignment(FVector2D(0.5f, 0.5f));
		PanelSlot->SetAutoSize(true);
	}
	HelpText = MakeText(TEXT("Help"), TEXT("WASD move  1-5 pass  Tab switch  Space snap  F8 quality"), 13, FLinearColor(0.75f, 0.78f, 0.8f));
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(HelpText))
	{
		PanelSlot->SetAnchors(FAnchors(1.f, 1.f, 1.f, 1.f));
		PanelSlot->SetAlignment(FVector2D(1.f, 1.f));
		PanelSlot->SetPosition(FVector2D(-24.f, -24.f));
		PanelSlot->SetAutoSize(true);
	}

	TitleBorder = WidgetTree->ConstructWidget<UBorder>(UBorder::StaticClass(), TEXT("TitleBorder"));
	TitleBorder->SetBrushColor(FLinearColor(0.05f, 0.05f, 0.07f, 0.82f));
	UVerticalBox* TitleBox = WidgetTree->ConstructWidget<UVerticalBox>(UVerticalBox::StaticClass(), TEXT("TitleBox"));
	TitleBox->AddChildToVerticalBox(MakeText(TEXT("TitleH"), TEXT("GRIDIRON '90"), 36, FLinearColor(0.95f, 0.82f, 0.4f)));
	TitleBox->AddChildToVerticalBox(MakeText(TEXT("TitleS"), TEXT("1990 49ers vs Broncos  ·  personal exhibition"), 16, FLinearColor(0.85f, 0.85f, 0.85f)));
	UButton* StartBtn = MakeButton(TEXT("StartBtn"), TEXT("Play"));
	StartBtn->OnClicked.AddDynamic(this, &UG90HudWidget::OnStart);
	TitleBox->AddChildToVerticalBox(StartBtn);
	TitleBorder->AddChild(TitleBox);
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(TitleBorder))
	{
		PanelSlot->SetAnchors(FAnchors(0.5f, 0.5f, 0.5f, 0.5f));
		PanelSlot->SetAlignment(FVector2D(0.5f, 0.5f));
		PanelSlot->SetAutoSize(true);
	}

	SelectBorder = WidgetTree->ConstructWidget<UBorder>(UBorder::StaticClass(), TEXT("SelectBorder"));
	SelectBorder->SetBrushColor(FLinearColor(0.05f, 0.05f, 0.07f, 0.86f));
	UVerticalBox* SelectBox = WidgetTree->ConstructWidget<UVerticalBox>(UVerticalBox::StaticClass(), TEXT("SelectBox"));
	SelectBox->AddChildToVerticalBox(MakeText(TEXT("SelH"), TEXT("Pick your sideline"), 22, FLinearColor::White));
	UButton* SFBtn = MakeButton(TEXT("SFBtn"), TEXT("San Francisco 49ers  14-2  George Seifert  ·  Candlestick"));
	SFBtn->OnClicked.AddDynamic(this, &UG90HudWidget::OnPickSF);
	UButton* DENBtn = MakeButton(TEXT("DENBtn"), TEXT("Denver Broncos  5-11  Dan Reeves  ·  Mile High"));
	DENBtn->OnClicked.AddDynamic(this, &UG90HudWidget::OnPickDEN);
	SelectBox->AddChildToVerticalBox(SFBtn);
	SelectBox->AddChildToVerticalBox(DENBtn);
	SelectBorder->AddChild(SelectBox);
	SelectBorder->SetVisibility(ESlateVisibility::Collapsed);
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(SelectBorder))
	{
		PanelSlot->SetAnchors(FAnchors(0.5f, 0.5f, 0.5f, 0.5f));
		PanelSlot->SetAlignment(FVector2D(0.5f, 0.5f));
		PanelSlot->SetAutoSize(true);
	}

	CallBorder = WidgetTree->ConstructWidget<UBorder>(UBorder::StaticClass(), TEXT("CallBorder"));
	CallBorder->SetBrushColor(FLinearColor(0.04f, 0.05f, 0.07f, 0.88f));
	UVerticalBox* CallRoot = WidgetTree->ConstructWidget<UVerticalBox>(UVerticalBox::StaticClass(), TEXT("CallRoot"));
	CallWho = MakeText(TEXT("CallWho"), TEXT("Play call"), 20, FLinearColor(0.95f, 0.86f, 0.5f));
	CallRoot->AddChildToVerticalBox(CallWho);
	PlayBox = WidgetTree->ConstructWidget<UVerticalBox>(UVerticalBox::StaticClass(), TEXT("PlayBox"));
	CallRoot->AddChildToVerticalBox(PlayBox);
	PlayButtons.Reset();
	PlayLabels.Reset();
	for (int32 i = 0; i < 8; ++i)
	{
		UButton* B = MakeButton(*FString::Printf(TEXT("PlayBtn%d"), i), TEXT("Play"));
		UTextBlock* Label = Cast<UTextBlock>(B->GetChildAt(0));
		PlayLabels.Add(Label);
		PlayButtons.Add(B);
		PlayBox->AddChildToVerticalBox(B);
	}
	PlayButtons[0]->OnClicked.AddDynamic(this, &UG90HudWidget::OnPlay0);
	PlayButtons[1]->OnClicked.AddDynamic(this, &UG90HudWidget::OnPlay1);
	PlayButtons[2]->OnClicked.AddDynamic(this, &UG90HudWidget::OnPlay2);
	PlayButtons[3]->OnClicked.AddDynamic(this, &UG90HudWidget::OnPlay3);
	PlayButtons[4]->OnClicked.AddDynamic(this, &UG90HudWidget::OnPlay4);
	PlayButtons[5]->OnClicked.AddDynamic(this, &UG90HudWidget::OnPlay5);
	PlayButtons[6]->OnClicked.AddDynamic(this, &UG90HudWidget::OnPlay6);
	PlayButtons[7]->OnClicked.AddDynamic(this, &UG90HudWidget::OnPlay7);
	CallBorder->AddChild(CallRoot);
	CallBorder->SetVisibility(ESlateVisibility::Collapsed);
	if (UCanvasPanelSlot* PanelSlot = RootCanvas->AddChildToCanvas(CallBorder))
	{
		PanelSlot->SetAnchors(FAnchors(0.f, 0.5f, 0.f, 0.5f));
		PanelSlot->SetAlignment(FVector2D(0.f, 0.5f));
		PanelSlot->SetPosition(FVector2D(24.f, 0.f));
		PanelSlot->SetAutoSize(true);
	}
}

void UG90HudWidget::ChoosePlay(int32 Index)
{
	if (Director.IsValid())
	{
		Director->SelectPlay(Index);
	}
}

void UG90HudWidget::OnPlay0() { ChoosePlay(0); }
void UG90HudWidget::OnPlay1() { ChoosePlay(1); }
void UG90HudWidget::OnPlay2() { ChoosePlay(2); }
void UG90HudWidget::OnPlay3() { ChoosePlay(3); }
void UG90HudWidget::OnPlay4() { ChoosePlay(4); }
void UG90HudWidget::OnPlay5() { ChoosePlay(5); }
void UG90HudWidget::OnPlay6() { ChoosePlay(6); }
void UG90HudWidget::OnPlay7() { ChoosePlay(7); }
void UG90HudWidget::OnPickSF() { if (Director.IsValid()) Director->StartExhibition(EG90TeamId::SF); }
void UG90HudWidget::OnPickDEN() { if (Director.IsValid()) Director->StartExhibition(EG90TeamId::DEN); }
void UG90HudWidget::OnStart()
{
	bShowSelect = true;
	if (TitleBorder) TitleBorder->SetVisibility(ESlateVisibility::Collapsed);
	if (SelectBorder) SelectBorder->SetVisibility(ESlateVisibility::Visible);
}

void UG90HudWidget::Refresh()
{
	AG90GameState* GS = GetWorld() ? GetWorld()->GetGameState<AG90GameState>() : nullptr;
	AG90MatchDirector* Dir = Director.Get();
	if (!GS || !Dir)
	{
		return;
	}
	ScoreText->SetText(FText::FromString(FString::Printf(TEXT("SF %d    DEN %d     Q%d %s"), GS->ScoreSF, GS->ScoreDEN, GS->Quarter, *G90FormatClock(GS->Clock))));
	DownText->SetText(FText::FromString(FString::Printf(TEXT("%d%s & %d   ball %d   %s"), GS->Down, *G90DownSuffix(GS->Down), GS->ToGo, FMath::RoundToInt(GS->BallOn), *UG90Roster::Team(GS->Possession).Abbr)));
	WhoText->SetText(FText::FromString(GS->ControlledName));
	BannerText->SetText(FText::FromString(GS->Banner));

	const EG90Phase Phase = Dir->GetPhase();
	if (Phase != EG90Phase::Title)
	{
		bShowSelect = false;
	}
	if (TitleBorder)
	{
		TitleBorder->SetVisibility((Phase == EG90Phase::Title && !bShowSelect) ? ESlateVisibility::Visible : ESlateVisibility::Collapsed);
	}
	if (SelectBorder)
	{
		SelectBorder->SetVisibility((Phase == EG90Phase::Title && bShowSelect) ? ESlateVisibility::Visible : ESlateVisibility::Collapsed);
	}
	const bool bCall = Phase == EG90Phase::Call || Phase == EG90Phase::Kickoff;
	if (CallBorder)
	{
		CallBorder->SetVisibility(bCall ? ESlateVisibility::Visible : ESlateVisibility::Collapsed);
	}
	if (!bCall)
	{
		return;
	}
	if (Phase == EG90Phase::Kickoff)
	{
		CallWho->SetText(FText::FromString(TEXT("Kickoff")));
		for (int32 i = 0; i < PlayButtons.Num(); ++i)
		{
			PlayButtons[i]->SetVisibility(i == 0 ? ESlateVisibility::Visible : ESlateVisibility::Collapsed);
			if (PlayLabels[i]) PlayLabels[i]->SetText(FText::FromString(TEXT("Kick off   Space")));
		}
		return;
	}
	const bool bOff = Dir->UserOnOffense();
	CallWho->SetText(FText::FromString(bOff ? TEXT("Offense") : TEXT("Defense")));
	if (bOff)
	{
		const TArray<FG90OffPlay>& Plays = UG90Roster::OffensePlays();
		for (int32 i = 0; i < PlayButtons.Num(); ++i)
		{
			const bool bOn = Plays.IsValidIndex(i);
			PlayButtons[i]->SetVisibility(bOn ? ESlateVisibility::Visible : ESlateVisibility::Collapsed);
			if (bOn && PlayLabels[i])
			{
				PlayLabels[i]->SetText(FText::FromString(FString::Printf(TEXT("%s   %s"), *Plays[i].Name, *Plays[i].Form)));
			}
		}
	}
	else
	{
		const TArray<FG90DefPlay>& Plays = UG90Roster::DefensePlays();
		for (int32 i = 0; i < PlayButtons.Num(); ++i)
		{
			const bool bOn = Plays.IsValidIndex(i);
			PlayButtons[i]->SetVisibility(bOn ? ESlateVisibility::Visible : ESlateVisibility::Collapsed);
			if (bOn && PlayLabels[i])
			{
				PlayLabels[i]->SetText(FText::FromString(FString::Printf(TEXT("%s   %s"), *Plays[i].Name, *Plays[i].Form)));
			}
		}
	}
}

void UG90HudWidget::NativeTick(const FGeometry& MyGeometry, float InDeltaTime)
{
	Super::NativeTick(MyGeometry, InDeltaTime);
	Refresh();
}
