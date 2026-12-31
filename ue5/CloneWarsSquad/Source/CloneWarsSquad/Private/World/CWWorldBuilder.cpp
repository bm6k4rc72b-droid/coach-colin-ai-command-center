#include "World/CWWorldBuilder.h"
#include "World/CWDroidTower.h"
#include "World/CWHackTerminal.h"
#include "World/CWGunship.h"
#include "Combat/CWTurret.h"
#include "Core/CWVisuals.h"
#include "CloneWarsSquad.h"
#include "Engine/DirectionalLight.h"
#include "Engine/SkyLight.h"
#include "Engine/ExponentialHeightFog.h"
#include "Engine/PostProcessVolume.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "NavMesh/NavMeshBoundsVolume.h"
#include "Kismet/GameplayStatics.h"
#include "Engine/World.h"
#include "GameFramework/PlayerStart.h"

ACWWorldBuilder::ACWWorldBuilder()
{
	PrimaryActorTick.bCanEverTick = false;
}

void ACWWorldBuilder::BeginPlay()
{
	Super::BeginPlay();
	BuildIfNeeded();
}

bool ACWWorldBuilder::WorldAlreadyBuilt() const
{
	TArray<AActor*> Tagged;
	UGameplayStatics::GetAllActorsWithTag(GetWorld(), TEXT("CWDesert"), Tagged);
	return Tagged.Num() > 0;
}

void ACWWorldBuilder::BuildIfNeeded()
{
	EnsureLighting();
	if (WorldAlreadyBuilt())
	{
		UE_LOG(LogCloneWars, Log, TEXT("Level already contains CWDesert; skipping runtime terrain."));
		TArray<AActor*> Towers;
		UGameplayStatics::GetAllActorsOfClass(GetWorld(), ACWDroidTower::StaticClass(), Towers);
		if (Towers.Num())
		{
			TowerLocation = Towers[0]->GetActorLocation();
		}
		TArray<AActor*> Terms;
		UGameplayStatics::GetAllActorsOfClass(GetWorld(), ACWHackTerminal::StaticClass(), Terms);
		if (Terms.Num())
		{
			TerminalLocation = Terms[0]->GetActorLocation();
		}
		return;
	}
	UE_LOG(LogCloneWars, Log, TEXT("Building Geonosis fallback world in C++."));
	BuildDesert();
	BuildCover();
	BuildFoundry();
	BuildGameplayActors();
	BuildNavBounds();
}

void ACWWorldBuilder::EnsureLighting()
{
	UWorld* World = GetWorld();

	// The sun must point DOWN at the desert (negative pitch). A level saved with the sun
	// pointing up leaves the sky and ground black, so repair existing lights too.
	const FRotator SunRotation(-42.f, 35.f, 0.f);
	TArray<AActor*> Suns;
	UGameplayStatics::GetAllActorsOfClass(World, ADirectionalLight::StaticClass(), Suns);
	if (Suns.Num() == 0)
	{
		if (ADirectionalLight* Spawned = World->SpawnActor<ADirectionalLight>(FVector(0, 0, 800), SunRotation))
		{
			Spawned->Tags.Add(TEXT("CWBuilt"));
			Suns.Add(Spawned);
		}
	}
	for (AActor* SunActor : Suns)
	{
		ADirectionalLight* Sun = Cast<ADirectionalLight>(SunActor);
		if (!Sun)
		{
			continue;
		}
		if (UDirectionalLightComponent* C = Cast<UDirectionalLightComponent>(Sun->GetLightComponent()))
		{
			// Movable lights are fully dynamic, so no lighting build is needed.
			if (C->Mobility != EComponentMobility::Movable)
			{
				C->SetMobility(EComponentMobility::Movable);
			}
			if (Sun->GetActorForwardVector().Z > -0.05f)
			{
				Sun->SetActorRotation(SunRotation);
				UE_LOG(LogCloneWars, Warning, TEXT("Sun was pointing up or at the horizon; aimed it down at the desert."));
			}
			C->SetIntensity(9.0f);
			C->SetLightColor(FLinearColor(1.f, 0.78f, 0.52f));
			C->SetCastShadows(true);
			C->SetAtmosphereSunLight(true);
			C->DynamicShadowDistanceMovableLight = 8000.f;
			C->SetVisibility(true);
		}
	}

	TArray<AActor*> Skies;
	UGameplayStatics::GetAllActorsOfClass(World, ASkyLight::StaticClass(), Skies);
	if (Skies.Num() == 0)
	{
		if (ASkyLight* Spawned = World->SpawnActor<ASkyLight>())
		{
			Spawned->Tags.Add(TEXT("CWBuilt"));
			Skies.Add(Spawned);
		}
	}
	for (AActor* SkyActor : Skies)
	{
		ASkyLight* Sky = Cast<ASkyLight>(SkyActor);
		if (!Sky)
		{
			continue;
		}
		if (USkyLightComponent* C = Sky->GetLightComponent())
		{
			if (C->Mobility != EComponentMobility::Movable)
			{
				C->SetMobility(EComponentMobility::Movable);
			}
			C->SetIntensity(1.1f);
			C->SetLightColor(FLinearColor(0.85f, 0.55f, 0.35f));
			C->bLowerHemisphereIsBlack = false;
			// Capture the sky atmosphere every frame so ambient light exists without a build.
			C->bRealTimeCapture = true;
			C->SetVisibility(true);
			C->MarkRenderStateDirty();
			C->SetCaptureIsDirty();
		}
	}

	TArray<AActor*> Atmos;
	UGameplayStatics::GetAllActorsOfClass(World, ASkyAtmosphere::StaticClass(), Atmos);
	if (Atmos.Num() == 0)
	{
		if (ASkyAtmosphere* Atm = World->SpawnActor<ASkyAtmosphere>())
		{
			Atm->Tags.Add(TEXT("CWBuilt"));
		}
	}

	TArray<AActor*> Fogs;
	UGameplayStatics::GetAllActorsOfClass(World, AExponentialHeightFog::StaticClass(), Fogs);
	if (Fogs.Num() == 0)
	{
		if (AExponentialHeightFog* Fog = World->SpawnActor<AExponentialHeightFog>())
		{
			Fog->Tags.Add(TEXT("CWBuilt"));
			if (UExponentialHeightFogComponent* C = Fog->GetComponent())
			{
				C->SetFogDensity(0.028f);
				C->SetFogHeightFalloff(0.12f);
				C->FogInscatteringLuminance = FLinearColor(0.72f, 0.38f, 0.18f);
				C->DirectionalInscatteringLuminance = FLinearColor(0.95f, 0.55f, 0.25f);
				C->MarkRenderStateDirty();
			}
		}
	}

	TArray<AActor*> Posts;
	UGameplayStatics::GetAllActorsOfClass(World, APostProcessVolume::StaticClass(), Posts);
	if (Posts.Num() == 0)
	{
		if (APostProcessVolume* PP = World->SpawnActor<APostProcessVolume>())
		{
			PP->Tags.Add(TEXT("CWBuilt"));
			PP->bUnbound = true;
			PP->BlendWeight = 1.f;
			PP->Settings.bOverride_BloomIntensity = true;
			PP->Settings.BloomIntensity = 0.85f;
			PP->Settings.bOverride_BloomThreshold = true;
			PP->Settings.BloomThreshold = 0.6f;
			PP->Settings.bOverride_VignetteIntensity = true;
			PP->Settings.VignetteIntensity = 0.38f;
			PP->Settings.bOverride_ColorSaturation = true;
			PP->Settings.ColorSaturation = FVector4(1.05f, 0.92f, 0.78f, 1.f);
			PP->Settings.bOverride_ColorContrast = true;
			PP->Settings.ColorContrast = FVector4(1.08f, 1.02f, 0.96f, 1.f);
			PP->Settings.bOverride_AutoExposureBias = true;
			PP->Settings.AutoExposureBias = 0.15f;
			PP->Settings.bOverride_MotionBlurAmount = true;
			PP->Settings.MotionBlurAmount = 0.f;
			PP->Settings.bOverride_FilmGrainIntensity = true;
			PP->Settings.FilmGrainIntensity = 0.18f;
		}
	}

	TArray<AActor*> Starts;
	UGameplayStatics::GetAllActorsOfClass(World, APlayerStart::StaticClass(), Starts);
	if (Starts.Num() == 0)
	{
		if (APlayerStart* Start = World->SpawnActor<APlayerStart>(PlayerSpawn, FRotator(0.f, 0.f, 0.f)))
		{
			Start->Tags.Add(TEXT("CWBuilt"));
		}
	}
}

void ACWWorldBuilder::BuildDesert()
{
	UWorld* World = GetWorld();
	const FLinearColor Sand(0.62f, 0.32f, 0.14f);
	const FLinearColor Deep(0.48f, 0.22f, 0.10f);
	UCWVisuals::SpawnProp(World, UCWVisuals::Cube(), FVector(0, 0, -50.f), FRotator::ZeroRotator, FVector(180.f, 180.f, 1.f), Sand, TEXT("CWDesert"));
	UCWVisuals::SpawnProp(World, UCWVisuals::Cube(), FVector(2000.f, 1500.f, -20.f), FRotator::ZeroRotator, FVector(40.f, 30.f, 0.6f), Deep, TEXT("CWDesert"));

	const FLinearColor Rock(0.42f, 0.22f, 0.12f);
	const FVector Mesas[] = {
		FVector(-2000.f, 4200.f, 400.f), FVector(5200.f, 3800.f, 520.f), FVector(-4800.f, -3600.f, 360.f),
		FVector(7000.f, -800.f, 480.f), FVector(-800.f, -5200.f, 300.f), FVector(1800.f, 5600.f, 440.f)
	};
	for (int32 i = 0; i < 6; ++i)
	{
		const float H = 6.f + (i % 3) * 2.2f;
		UCWVisuals::SpawnProp(World, UCWVisuals::Cylinder(), Mesas[i], FRotator::ZeroRotator, FVector(10.f + i, 8.f + (i % 2) * 3.f, H), Rock, TEXT("CWMesa"));
	}
}

void ACWWorldBuilder::BuildCover()
{
	UWorld* World = GetWorld();
	const FLinearColor Rock(0.38f, 0.20f, 0.11f);
	FRandomStream Rng(77);
	for (int32 i = 0; i < 28; ++i)
	{
		const FVector Loc(Rng.FRandRange(-3500.f, 3500.f), Rng.FRandRange(-2800.f, 2800.f), 40.f);
		if (Loc.X < -5000.f)
		{
			continue;
		}
		const FVector Scale(Rng.FRandRange(1.2f, 3.4f), Rng.FRandRange(1.0f, 2.8f), Rng.FRandRange(0.8f, 2.2f));
		UCWVisuals::SpawnProp(World, (i % 2) ? UCWVisuals::Cube() : UCWVisuals::Sphere(), Loc, FRotator(0.f, Rng.FRandRange(0.f, 180.f), 0.f), Scale, Rock, TEXT("CWCover"));
	}
	// Staging cover so the mission does not open under fire.
	UCWVisuals::SpawnProp(World, UCWVisuals::Cube(), FVector(-5600.f, -280.f, 80.f), FRotator::ZeroRotator, FVector(3.2f, 1.4f, 1.8f), Rock, TEXT("CWCover"));
	UCWVisuals::SpawnProp(World, UCWVisuals::Cube(), FVector(-5600.f, 280.f, 80.f), FRotator::ZeroRotator, FVector(3.2f, 1.4f, 1.8f), Rock, TEXT("CWCover"));
}

void ACWWorldBuilder::BuildFoundry()
{
	UWorld* World = GetWorld();
	const FLinearColor Iron(0.16f, 0.14f, 0.13f);
	const FLinearColor Molten(1.f, 0.35f, 0.05f);
	UCWVisuals::SpawnProp(World, UCWVisuals::Cube(), FoundryLocation + FVector(0, 0, -10.f), FRotator::ZeroRotator, FVector(28.f, 22.f, 0.4f), Iron, TEXT("CWFoundry"));
	UCWVisuals::SpawnProp(World, UCWVisuals::Cube(), FoundryLocation + FVector(0, 0, 220.f), FRotator::ZeroRotator, FVector(18.f, 2.2f, 0.18f), Iron, TEXT("CWCatwalk"));
	UCWVisuals::SpawnProp(World, UCWVisuals::Cube(), FoundryLocation + FVector(400.f, 600.f, 220.f), FRotator(0, 90, 0), FVector(12.f, 2.0f, 0.18f), Iron, TEXT("CWCatwalk"));
	UCWVisuals::SpawnProp(World, UCWVisuals::Cube(), FoundryLocation + FVector(-200.f, 0.f, 40.f), FRotator::ZeroRotator, FVector(6.f, 4.f, 0.2f), Molten, TEXT("CWMolten"), false, 14.f);
	UCWVisuals::SpawnProp(World, UCWVisuals::Cylinder(), FoundryLocation + FVector(-700.f, -400.f, 260.f), FRotator::ZeroRotator, FVector(2.4f, 2.4f, 5.2f), Iron, TEXT("CWFoundry"));
	UCWVisuals::SpawnProp(World, UCWVisuals::Cylinder(), FoundryLocation + FVector(800.f, 200.f, 300.f), FRotator::ZeroRotator, FVector(1.8f, 1.8f, 6.0f), Iron, TEXT("CWFoundry"));
}

void ACWWorldBuilder::BuildGameplayActors()
{
	UWorld* World = GetWorld();
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;

	if (ACWDroidTower* Tower = World->SpawnActor<ACWDroidTower>(TowerLocation, FRotator::ZeroRotator, Params))
	{
		Tower->Tags.Add(TEXT("CWBuilt"));
	}
	if (ACWHackTerminal* Term = World->SpawnActor<ACWHackTerminal>(TerminalLocation, FRotator(0.f, 40.f, 0.f), Params))
	{
		Term->Tags.Add(TEXT("CWBuilt"));
	}
	if (ACWTurret* Turret = World->SpawnActor<ACWTurret>(TowerLocation + FVector(-700.f, 500.f, -780.f), FRotator::ZeroRotator, Params))
	{
		Turret->Tags.Add(TEXT("CWBuilt"));
	}
	if (ACWGunship* Ship = World->SpawnActor<ACWGunship>(FVector(-1000.f, 2400.f, 1600.f), FRotator::ZeroRotator, Params))
	{
		Ship->Tags.Add(TEXT("CWBuilt"));
		Ship->SetPatrol({
			FVector(-1000.f, 2400.f, 1600.f),
			FVector(3200.f, 1800.f, 1700.f),
			FVector(4000.f, -1800.f, 1550.f),
			FVector(-500.f, -2600.f, 1650.f)
		});
	}
}

void ACWWorldBuilder::BuildNavBounds()
{
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	if (ANavMeshBoundsVolume* Nav = GetWorld()->SpawnActor<ANavMeshBoundsVolume>(FVector(0, 0, 200.f), FRotator::ZeroRotator, Params))
	{
		Nav->SetActorScale3D(FVector(90.f, 90.f, 20.f));
		Nav->Tags.Add(TEXT("CWBuilt"));
	}
}
