#include "Core/N9GameInstance.h"
#include "Core/N9SaveGame.h"
#include "Kismet/GameplayStatics.h"
#include "GameFramework/GameUserSettings.h"
#include "Ninth.h"

void UN9GameInstance::Init()
{
	Super::Init();
	LoadCampaign();
	if (UGameUserSettings* Settings = UGameUserSettings::GetGameUserSettings())
	{
		Settings->SetOverallScalabilityLevel(1);
		Settings->SetGlobalIlluminationQuality(0);
		Settings->SetReflectionQuality(0);
		Settings->SetViewDistanceQuality(1);
		Settings->SetShadowQuality(1);
		Settings->SetAntiAliasingQuality(1);
		Settings->ApplySettings(false);
	}
}

void UN9GameInstance::LoadCampaign()
{
	if (USaveGame* Raw = UGameplayStatics::LoadGameFromSlot(TEXT("NinthCampaign"), 0))
	{
		if (UN9SaveGame* Save = Cast<UN9SaveGame>(Raw))
		{
			MissionIndex = Save->MissionIndex;
			Cash = Save->Cash;
			Hour = Save->Hour;
			Hero = Save->Hero;
			bOwnBat = Save->bOwnBat;
			bOwnPistol = Save->bOwnPistol;
			bOwnSmg = Save->bOwnSmg;
			bOwnShot = Save->bOwnShot;
			AmmoPistol = Save->AmmoPistol;
			AmmoSmg = Save->AmmoSmg;
			AmmoShot = Save->AmmoShot;
		}
	}
}

void UN9GameInstance::SaveCampaign()
{
	UN9SaveGame* Save = Cast<UN9SaveGame>(UGameplayStatics::CreateSaveGameObject(UN9SaveGame::StaticClass()));
	if (!Save)
	{
		return;
	}
	Save->MissionIndex = MissionIndex;
	Save->Cash = Cash;
	Save->Hour = Hour;
	Save->Hero = Hero;
	Save->bOwnBat = bOwnBat;
	Save->bOwnPistol = bOwnPistol;
	Save->bOwnSmg = bOwnSmg;
	Save->bOwnShot = bOwnShot;
	Save->AmmoPistol = AmmoPistol;
	Save->AmmoSmg = AmmoSmg;
	Save->AmmoShot = AmmoShot;
	UGameplayStatics::SaveGameToSlot(Save, TEXT("NinthCampaign"), 0);
}

void UN9GameInstance::ToggleHighSettings()
{
	bHighSettings = !bHighSettings;
	if (UGameUserSettings* Settings = UGameUserSettings::GetGameUserSettings())
	{
		const int32 Level = bHighSettings ? 2 : 1;
		Settings->SetOverallScalabilityLevel(Level);
		Settings->SetGlobalIlluminationQuality(bHighSettings ? 2 : 0);
		Settings->SetReflectionQuality(bHighSettings ? 1 : 0);
		Settings->SetViewDistanceQuality(bHighSettings ? 2 : 1);
		Settings->ApplySettings(false);
	}
	UE_LOG(LogNinth, Log, TEXT("High settings %s"), bHighSettings ? TEXT("on") : TEXT("off"));
}
