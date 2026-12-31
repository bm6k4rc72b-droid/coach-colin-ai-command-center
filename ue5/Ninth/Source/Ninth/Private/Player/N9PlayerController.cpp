#include "Player/N9PlayerController.h"
#include "UI/N9HudWidget.h"
#include "Mission/N9MissionDirector.h"
#include "Law/N9WantedSystem.h"
#include "Blueprint/UserWidget.h"

AN9PlayerController::AN9PlayerController()
{
	bShowMouseCursor = false;
}

void AN9PlayerController::BeginPlay()
{
	Super::BeginPlay();
	Hud = CreateWidget<UN9HudWidget>(this, UN9HudWidget::StaticClass());
	if (Hud)
	{
		Hud->AddToViewport(10);
	}
	SetInputMode(FInputModeGameOnly());
}

void AN9PlayerController::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
}

void AN9PlayerController::SetupInputComponent()
{
	Super::SetupInputComponent();
}

void AN9PlayerController::BindDirectors(AN9MissionDirector* InMissions, AN9WantedSystem* InWanted)
{
	Missions = InMissions;
	Wanted = InWanted;
}
