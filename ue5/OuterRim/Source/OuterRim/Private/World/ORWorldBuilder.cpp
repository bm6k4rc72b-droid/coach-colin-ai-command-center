#include "World/ORWorldBuilder.h"
#include "Core/ORVisuals.h"
#include "Engine/World.h"
#include "Engine/DirectionalLight.h"
#include "Engine/SkyLight.h"
#include "Engine/ExponentialHeightFog.h"
#include "Components/LightComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Engine/PostProcessVolume.h"
#include "GameFramework/PlayerStart.h"
#include "Kismet/GameplayStatics.h"
#include "EngineUtils.h"

AORWorldBuilder::AORWorldBuilder()
{
	PrimaryActorTick.bCanEverTick = false;
}

bool AORWorldBuilder::LevelLooksBuilt(UWorld* World)
{
	if (!World)
	{
		return false;
	}
	for (TActorIterator<AActor> It(World); It; ++It)
	{
		if (It->ActorHasTag(TEXT("ORBuilt")))
		{
			return true;
		}
	}
	return false;
}

void AORWorldBuilder::BeginPlay()
{
	Super::BeginPlay();
	if (!LevelLooksBuilt(GetWorld()))
	{
		BuildChristophsis();
	}
}

void AORWorldBuilder::BuildLighting()
{
	UWorld* World = GetWorld();
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;

	if (ADirectionalLight* Sun = World->SpawnActor<ADirectionalLight>(FVector(0, 0, 800), FRotator(-42.f, 35.f, 0.f), Params))
	{
		Sun->Tags.Add(TEXT("ORBuilt"));
		if (UDirectionalLightComponent* Comp = Cast<UDirectionalLightComponent>(Sun->GetLightComponent()))
		{
			Comp->SetMobility(EComponentMobility::Movable);
			Comp->SetIntensity(5.0f);
			Comp->SetLightColor(FLinearColor(1.f, 0.96f, 0.88f));
			Comp->SetAtmosphereSunLight(true);
		}
	}
	if (ASkyLight* Sky = World->SpawnActor<ASkyLight>(FVector(0, 0, 400), FRotator::ZeroRotator, Params))
	{
		Sky->Tags.Add(TEXT("ORBuilt"));
		if (USkyLightComponent* Comp = Sky->GetLightComponent())
		{
			Comp->SetMobility(EComponentMobility::Movable);
			Comp->bRealTimeCapture = true;
			Comp->SetIntensity(0.8f);
		}
	}
	World->SpawnActor<ASkyAtmosphere>(FVector::ZeroVector, FRotator::ZeroRotator, Params);
	if (AExponentialHeightFog* Fog = World->SpawnActor<AExponentialHeightFog>(FVector::ZeroVector, FRotator::ZeroRotator, Params))
	{
		Fog->Tags.Add(TEXT("ORBuilt"));
		if (UExponentialHeightFogComponent* Comp = Fog->GetComponent())
		{
			Comp->SetFogDensity(0.006f);
			Comp->SetFogHeightFalloff(0.12f);
			Comp->SetFogInscatteringColor(FLinearColor(0.36f, 0.35f, 0.33f));
		}
	}
	if (APostProcessVolume* PP = World->SpawnActor<APostProcessVolume>(FVector::ZeroVector, FRotator::ZeroRotator, Params))
	{
		PP->Tags.Add(TEXT("ORBuilt"));
		PP->bUnbound = true;
		PP->Settings.bOverride_BloomIntensity = true;
		PP->Settings.BloomIntensity = 0.9f;
		PP->Settings.bOverride_VignetteIntensity = true;
		PP->Settings.VignetteIntensity = 0.42f;
		PP->Settings.bOverride_MotionBlurAmount = true;
		PP->Settings.MotionBlurAmount = 0.f;
		PP->Settings.bOverride_ColorSaturation = true;
		PP->Settings.ColorSaturation = FVector4(1.f, 1.f, 1.f, 1.f);
		PP->Settings.bOverride_ColorContrast = true;
		PP->Settings.ColorContrast = FVector4(1.08f, 1.06f, 1.04f, 1.f);
		PP->Settings.bOverride_ColorGamma = true;
		PP->Settings.ColorGamma = FVector4(1.f, 1.f, 1.f, 1.f);
	}
}

void AORWorldBuilder::BuildChristophsis()
{
	UWorld* World = GetWorld();
	const FLinearColor Crystal(0.38f, 0.52f, 0.48f);
	const FLinearColor Pale(0.52f, 0.45f, 0.35f);
	const FLinearColor Navy(0.22f, 0.20f, 0.17f);
	const FLinearColor Steel(0.22f, 0.24f, 0.28f);
	const FLinearColor Gold(0.42f, 0.34f, 0.16f);

	UORVisuals::SpawnProp(World, UORVisuals::Cube(), FVector(0, 0, -50), FRotator::ZeroRotator, FVector(220.f, 80.f, 1.f), Pale, TEXT("ORGround"));
	UORVisuals::SpawnProp(World, UORVisuals::Cube(), FVector(0, 0, 40), FRotator::ZeroRotator, FVector(18.f, 6.f, 0.4f), Crystal, TEXT("ORSpan"));

	for (int32 i = 0; i < 10; ++i)
	{
		const float X = -4000.f + i * 900.f;
		UORVisuals::SpawnProp(World, UORVisuals::Cube(), FVector(X, -1800.f, 400.f + (i % 3) * 80.f), FRotator(0.f, 12.f * i, 0.f), FVector(3.2f, 2.4f, 8.f + (i % 4)), Crystal, TEXT("ORCrystal"), true, 1.4f);
		UORVisuals::SpawnProp(World, UORVisuals::Cube(), FVector(X + 200.f, 1800.f, 360.f), FRotator(0.f, -8.f * i, 0.f), FVector(2.8f, 2.2f, 7.f), Crystal, TEXT("ORCrystal"), true, 1.2f);
	}
	for (int32 i = 0; i < 16; ++i)
	{
		const float X = -3500.f + i * 480.f;
		UORVisuals::SpawnProp(World, i % 2 ? UORVisuals::Cube() : UORVisuals::Cylinder(), FVector(X, (i % 2 ? 420.f : -420.f), 50.f), FRotator::ZeroRotator, FVector(1.4f, 1.2f, 1.1f), Steel, TEXT("ORCover"));
	}

	// Open passageway so the spawn looks straight down the level.
	UORVisuals::SpawnProp(World, UORVisuals::Cube(), FVector(-5200.f, -750.f, 200.f), FRotator::ZeroRotator, FVector(8.f, 1.f, 4.f), Navy, TEXT("ORTunnel"));
	UORVisuals::SpawnProp(World, UORVisuals::Cube(), FVector(-5200.f, 750.f, 200.f), FRotator::ZeroRotator, FVector(8.f, 1.f, 4.f), Navy, TEXT("ORTunnel"));
	UORVisuals::SpawnProp(World, UORVisuals::Cube(), FVector(-4800.f, 560.f, 40.f), FRotator::ZeroRotator, FVector(3.f, 2.6f, 1.6f), Steel, TEXT("ORCaveIn"));
	UORVisuals::SpawnProp(World, UORVisuals::Cube(), FVector(6200.f, 0.f, 120.f), FRotator::ZeroRotator, FVector(10.f, 12.f, 3.2f), Steel, TEXT("ORCommand"));
	UORVisuals::SpawnProp(World, UORVisuals::Cylinder(), FVector(6800.f, -400.f, 420.f), FRotator::ZeroRotator, FVector(1.4f, 1.4f, 8.f), Gold, TEXT("ORTower"), true, 0.4f);

	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	if (APlayerStart* Start = World->SpawnActor<APlayerStart>(FVector(-5600.f, 0.f, 140.f), FRotator::ZeroRotator, Params))
	{
		Start->Tags.Add(TEXT("ORBuilt"));
	}

	BuildLighting();
}
