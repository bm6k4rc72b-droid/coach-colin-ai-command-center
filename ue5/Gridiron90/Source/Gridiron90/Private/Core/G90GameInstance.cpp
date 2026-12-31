#include "Core/G90GameInstance.h"
#include "GameFramework/GameUserSettings.h"
#include "Engine/Engine.h"
#include "Gridiron90.h"
#include "HAL/IConsoleManager.h"

void UG90GameInstance::Init()
{
	Super::Init();
	ApplyPerformanceDefaults();
}

void UG90GameInstance::ApplyPerformanceDefaults()
{
	bHighQuality = false;
	if (UGameUserSettings* Settings = GEngine ? GEngine->GetGameUserSettings() : nullptr)
	{
		Settings->SetOverallScalabilityLevel(1);
		Settings->SetResolutionScaleNormalized(0.8f);
		Settings->SetVSyncEnabled(false);
		Settings->SetFrameRateLimit(60.f);
		Settings->ApplySettings(false);
	}
	if (IConsoleVariable* Lumen = IConsoleManager::Get().FindConsoleVariable(TEXT("r.DynamicGlobalIlluminationMethod")))
	{
		Lumen->Set(0);
	}
	if (IConsoleVariable* Nanite = IConsoleManager::Get().FindConsoleVariable(TEXT("r.Nanite")))
	{
		Nanite->Set(0);
	}
	UE_LOG(LogGridiron90, Log, TEXT("Applied integrated-graphics defaults."));
}

void UG90GameInstance::SetHighQuality(bool bEnabled)
{
	bHighQuality = bEnabled;
	if (UGameUserSettings* Settings = GEngine ? GEngine->GetGameUserSettings() : nullptr)
	{
		Settings->SetOverallScalabilityLevel(bEnabled ? 2 : 1);
		Settings->SetResolutionScaleNormalized(bEnabled ? 1.f : 0.8f);
		Settings->ApplySettings(false);
	}
	if (IConsoleVariable* Lumen = IConsoleManager::Get().FindConsoleVariable(TEXT("r.DynamicGlobalIlluminationMethod")))
	{
		Lumen->Set(bEnabled ? 1 : 0);
	}
	UE_LOG(LogGridiron90, Log, TEXT("High quality %s"), bEnabled ? TEXT("on") : TEXT("off"));
}
