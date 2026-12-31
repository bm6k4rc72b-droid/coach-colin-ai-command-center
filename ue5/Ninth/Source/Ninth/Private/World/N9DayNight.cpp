#include "World/N9DayNight.h"
#include "Core/N9GameInstance.h"
#include "Core/N9GameState.h"
#include "Engine/DirectionalLight.h"
#include "Engine/SkyLight.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Engine/ExponentialHeightFog.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Engine/World.h"
#include "EngineUtils.h"

AN9DayNight::AN9DayNight()
{
	PrimaryActorTick.bCanEverTick = true;
}

void AN9DayNight::BeginPlay()
{
	Super::BeginPlay();
	if (UN9GameInstance* GI = GetGameInstance<UN9GameInstance>())
	{
		Hour = GI->Hour;
	}
	EnsureLights();
	ApplyHour();
}

void AN9DayNight::EnsureLights()
{
	UWorld* World = GetWorld();
	if (!Sun)
	{
		for (TActorIterator<ADirectionalLight> It(World); It; ++It)
		{
			Sun = *It;
			break;
		}
	}
	if (!Sun)
	{
		Sun = World->SpawnActor<ADirectionalLight>(FVector(0, 0, 8000), FRotator(-42.f, 35.f, 0.f));
	}
	if (Sun)
	{
		if (UDirectionalLightComponent* C = Cast<UDirectionalLightComponent>(Sun->GetLightComponent()))
		{
			if (C->Mobility != EComponentMobility::Movable)
			{
				C->SetMobility(EComponentMobility::Movable);
			}
			C->SetIntensity(8.f);
			C->SetAtmosphereSunLight(true);
			C->SetCastShadows(true);
		}
	}
	if (!Sky)
	{
		for (TActorIterator<ASkyLight> It(World); It; ++It)
		{
			Sky = *It;
			break;
		}
	}
	if (!Sky)
	{
		Sky = World->SpawnActor<ASkyLight>(FVector(0, 0, 4000), FRotator::ZeroRotator);
	}
	if (Sky && Sky->GetLightComponent())
	{
		USkyLightComponent* C = Sky->GetLightComponent();
		if (C->Mobility != EComponentMobility::Movable)
		{
			C->SetMobility(EComponentMobility::Movable);
		}
		C->bRealTimeCapture = true;
		C->bLowerHemisphereIsBlack = false;
		C->MarkRenderStateDirty();
	}
	if (!Atmosphere)
	{
		Atmosphere = World->SpawnActor<ASkyAtmosphere>();
	}
	if (!Fog)
	{
		Fog = World->SpawnActor<AExponentialHeightFog>();
		if (Fog && Fog->GetComponent())
		{
			Fog->GetComponent()->SetFogDensity(0.018f);
		}
	}
}

void AN9DayNight::ApplyHour()
{
	const float T = Hour / 24.f;
	// Negative pitch aims the sun down. A positive pitch pointed it at the sky and left the streets dark.
	const float Pitch = -FMath::Sin((T - 0.25f) * 2.f * PI) * 70.f;
	const float Night = FMath::Clamp(1.f - FMath::Max(0.f, FMath::Sin((T - 0.25f) * 2.f * PI)), 0.f, 1.f);
	if (Sun)
	{
		Sun->SetActorRotation(FRotator(Pitch - 10.f, 35.f + Hour * 8.f, 0.f));
		if (UDirectionalLightComponent* C = Cast<UDirectionalLightComponent>(Sun->GetLightComponent()))
		{
			C->SetIntensity(FMath::Lerp(8.5f, 0.35f, Night));
			C->SetLightColor(FMath::Lerp(FLinearColor(1.f, 0.95f, 0.85f), FLinearColor(0.35f, 0.45f, 0.8f), Night));
		}
	}
	if (Sky && Sky->GetLightComponent())
	{
		Sky->GetLightComponent()->SetIntensity(FMath::Lerp(1.1f, 0.25f, Night));
	}
	if (AN9GameState* GS = GetWorld()->GetGameState<AN9GameState>())
	{
		GS->Hour = Hour;
	}
}

void AN9DayNight::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	Hour = FMath::Fmod(Hour + DeltaSeconds / 62.f, 24.f);
	if (UN9GameInstance* GI = GetGameInstance<UN9GameInstance>())
	{
		GI->Hour = Hour;
	}
	ApplyHour();
}
