#include "Core/ORGameInstance.h"
#include "Core/ORSaveGame.h"
#include "OuterRim.h"
#include "Kismet/GameplayStatics.h"
#include "HAL/IConsoleManager.h"
#include "GameFramework/GameUserSettings.h"

const TCHAR* UORGameInstance::SaveSlotName = TEXT("OuterRimCampaign");

static void ORSetCVarInt(const TCHAR* Name, int32 Value)
{
	if (IConsoleVariable* Var = IConsoleManager::Get().FindConsoleVariable(Name))
	{
		Var->Set(Value, ECVF_SetByGameSetting);
	}
}

static void ORSetCVarFloat(const TCHAR* Name, float Value)
{
	if (IConsoleVariable* Var = IConsoleManager::Get().FindConsoleVariable(Name))
	{
		Var->Set(Value, ECVF_SetByGameSetting);
	}
}

void UORGameInstance::Init()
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
		Settings->SetPostProcessingQuality(1);
		Settings->SetTextureQuality(1);
		Settings->SetVisualEffectQuality(1);
		Settings->SetFoliageQuality(0);
		Settings->SetShadingQuality(1);
		Settings->ApplySettings(false);
	}
	ApplyPerformanceDefaults();
}

void UORGameInstance::LoadCampaign()
{
	if (USaveGame* Loaded = UGameplayStatics::LoadGameFromSlot(SaveSlotName, 0))
	{
		if (UORSaveGame* Save = Cast<UORSaveGame>(Loaded))
		{
			SelectedJedi = Save->Jedi;
			Checkpoint = Save->Checkpoint;
			CampaignLevel = Save->Level;
			XP = Save->XP;
			Bacta = Save->Bacta;
			ClearedBattles = Save->ClearedBattles;
			bUseLumen = Save->bUseLumen;
			bStoryDone = Save->bStoryDone;
		}
	}
}

void UORGameInstance::SaveCampaign()
{
	UORSaveGame* Save = Cast<UORSaveGame>(UGameplayStatics::CreateSaveGameObject(UORSaveGame::StaticClass()));
	if (!Save)
	{
		return;
	}
	Save->Jedi = SelectedJedi;
	Save->Checkpoint = Checkpoint;
	Save->Level = CampaignLevel;
	Save->XP = XP;
	Save->Bacta = Bacta;
	Save->ClearedBattles = ClearedBattles;
	Save->bUseLumen = bUseLumen;
	Save->bStoryDone = bStoryDone;
	UGameplayStatics::SaveGameToSlot(Save, SaveSlotName, 0);
}

void UORGameInstance::ApplyPerformanceDefaults()
{
	ORSetCVarInt(TEXT("r.DynamicGlobalIlluminationMethod"), bUseLumen ? 1 : 0);
	ORSetCVarInt(TEXT("r.ReflectionMethod"), bUseLumen ? 1 : 2);
	ORSetCVarInt(TEXT("r.Shadow.Virtual.Enable"), 0);
	ORSetCVarInt(TEXT("r.Nanite.ProjectEnabled"), 0);
	ORSetCVarFloat(TEXT("r.ScreenPercentage"), 75.f);
	ORSetCVarInt(TEXT("r.AntiAliasingMethod"), 4);
	ORSetCVarInt(TEXT("r.MotionBlurQuality"), 0);
	ORSetCVarInt(TEXT("sg.ViewDistanceQuality"), 1);
	ORSetCVarInt(TEXT("sg.AntiAliasingQuality"), 1);
	ORSetCVarInt(TEXT("sg.ShadowQuality"), 1);
	ORSetCVarInt(TEXT("sg.GlobalIlluminationQuality"), bUseLumen ? 1 : 0);
	ORSetCVarInt(TEXT("sg.ReflectionQuality"), bUseLumen ? 1 : 0);
	ORSetCVarInt(TEXT("sg.PostProcessQuality"), 1);
	ORSetCVarInt(TEXT("sg.TextureQuality"), 1);
	ORSetCVarInt(TEXT("sg.EffectsQuality"), 1);
	ORSetCVarInt(TEXT("sg.FoliageQuality"), 0);
	ORSetCVarInt(TEXT("sg.ShadingQuality"), 1);
	ORSetCVarFloat(TEXT("t.MaxFPS"), 60.f);
	UE_LOG(LogOuterRim, Log, TEXT("Performance defaults applied. Lumen=%s"), bUseLumen ? TEXT("software-low") : TEXT("off"));
}

void UORGameInstance::SetLumenEnabled(bool bEnabled)
{
	bUseLumen = bEnabled;
	ApplyPerformanceDefaults();
	SaveCampaign();
}
