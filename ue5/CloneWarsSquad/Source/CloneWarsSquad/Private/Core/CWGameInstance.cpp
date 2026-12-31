#include "Core/CWGameInstance.h"
#include "Core/CWSaveGame.h"
#include "CloneWarsSquad.h"
#include "Kismet/GameplayStatics.h"
#include "HAL/IConsoleManager.h"
#include "Engine/Engine.h"

const TCHAR* UCWGameInstance::SlotName = TEXT("CloneWarsCampaign");

void UCWGameInstance::Init()
{
	Super::Init();
	LoadCampaign();
	ApplyPerformanceDefaults();
}

void UCWGameInstance::LoadCampaign()
{
	SquadMinds.Reset();
	if (USaveGame* Loaded = UGameplayStatics::LoadGameFromSlot(SlotName, 0))
	{
		if (UCWSaveGame* Save = Cast<UCWSaveGame>(Loaded))
		{
			SquadMinds = Save->Squad;
			MissionsCompleted = Save->MissionsCompleted;
			bUseLumen = Save->bUseLumen;
			SelectedKit = Save->LastKit;
		}
	}
	if (SquadMinds.Num() < 4)
	{
		SquadMinds = {
			CWDefaultMind(ECWCloneId::Rex),
			CWDefaultMind(ECWCloneId::Cody),
			CWDefaultMind(ECWCloneId::Echo),
			CWDefaultMind(ECWCloneId::Fives)
		};
	}
}

void UCWGameInstance::SaveCampaign()
{
	UCWSaveGame* Save = Cast<UCWSaveGame>(UGameplayStatics::CreateSaveGameObject(UCWSaveGame::StaticClass()));
	if (!Save)
	{
		return;
	}
	Save->Squad = SquadMinds;
	Save->MissionsCompleted = MissionsCompleted;
	Save->bUseLumen = bUseLumen;
	Save->LastKit = SelectedKit;
	UGameplayStatics::SaveGameToSlot(Save, SlotName, 0);
}

FCWCloneMind UCWGameInstance::GetMind(ECWCloneId Id) const
{
	for (const FCWCloneMind& M : SquadMinds)
	{
		if (M.Id == Id)
		{
			return M;
		}
	}
	return CWDefaultMind(Id);
}

void UCWGameInstance::SetMind(const FCWCloneMind& Mind)
{
	for (FCWCloneMind& M : SquadMinds)
	{
		if (M.Id == Mind.Id)
		{
			M = Mind;
			return;
		}
	}
	SquadMinds.Add(Mind);
}

static void CWSetCVarInt(const TCHAR* Name, int32 Value)
{
	if (IConsoleVariable* Var = IConsoleManager::Get().FindConsoleVariable(Name))
	{
		Var->Set(Value, ECVF_SetByGameSetting);
	}
}

static void CWSetCVarFloat(const TCHAR* Name, float Value)
{
	if (IConsoleVariable* Var = IConsoleManager::Get().FindConsoleVariable(Name))
	{
		Var->Set(Value, ECVF_SetByGameSetting);
	}
}

void UCWGameInstance::ApplyPerformanceDefaults()
{
	CWSetCVarInt(TEXT("r.DynamicGlobalIlluminationMethod"), bUseLumen ? 1 : 0);
	CWSetCVarInt(TEXT("r.ReflectionMethod"), bUseLumen ? 1 : 2);
	CWSetCVarInt(TEXT("r.Shadow.Virtual.Enable"), 0);
	CWSetCVarInt(TEXT("r.Nanite.ProjectEnabled"), 0);
	CWSetCVarFloat(TEXT("r.ScreenPercentage"), 80.f);
	CWSetCVarInt(TEXT("r.MotionBlurQuality"), 0);
	CWSetCVarInt(TEXT("sg.ShadowQuality"), 1);
	CWSetCVarInt(TEXT("sg.GlobalIlluminationQuality"), bUseLumen ? 2 : 0);
	CWSetCVarInt(TEXT("sg.ReflectionQuality"), bUseLumen ? 1 : 0);
	CWSetCVarInt(TEXT("sg.PostProcessQuality"), 1);
	CWSetCVarInt(TEXT("sg.EffectsQuality"), 1);
	CWSetCVarInt(TEXT("sg.FoliageQuality"), 0);
	CWSetCVarFloat(TEXT("t.MaxFPS"), 60.f);
	UE_LOG(LogCloneWars, Log, TEXT("Performance defaults applied. Lumen=%s"), bUseLumen ? TEXT("on") : TEXT("off"));
}

void UCWGameInstance::SetLumenEnabled(bool bEnabled)
{
	bUseLumen = bEnabled;
	ApplyPerformanceDefaults();
	SaveCampaign();
}
