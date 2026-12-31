#include "World/G90StadiumBuilder.h"
#include "Gridiron90.h"
#include "World/G90Crowd.h"
#include "Core/G90Visuals.h"
#include "Core/G90Roster.h"
#include "Core/G90GameInstance.h"
#include "Engine/World.h"
#include "Engine/DirectionalLight.h"
#include "Engine/SkyLight.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Engine/ExponentialHeightFog.h"
#include "Engine/PostProcessVolume.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Kismet/GameplayStatics.h"
#include "EngineUtils.h"
#include "Components/InstancedStaticMeshComponent.h"

AG90StadiumBuilder::AG90StadiumBuilder()
{
	PrimaryActorTick.bCanEverTick = false;
}

void AG90StadiumBuilder::BeginPlay()
{
	Super::BeginPlay();
	BuildIfNeeded();
}

bool AG90StadiumBuilder::WorldAlreadyBuilt() const
{
	TArray<AActor*> Found;
	UGameplayStatics::GetAllActorsWithTag(GetWorld(), TEXT("G90Field"), Found);
	return Found.Num() > 0;
}

void AG90StadiumBuilder::ClearBuilt()
{
	TArray<AActor*> Found;
	UGameplayStatics::GetAllActorsWithTag(GetWorld(), TEXT("G90Built"), Found);
	for (AActor* A : Found)
	{
		if (!A || A == Crowd)
		{
			continue;
		}
		// Keep the sky, sun, fog and post process. Destroying the SkyAtmosphere made the
		// real-time sky light capture (and the whole scene) go black after picking a team.
		if (A->IsA<ASkyAtmosphere>() || A->IsA<ADirectionalLight>() || A->IsA<ASkyLight>() || A->IsA<AExponentialHeightFog>() || A->IsA<APostProcessVolume>())
		{
			continue;
		}
		A->Destroy();
	}
}

void AG90StadiumBuilder::BuildIfNeeded()
{
	EG90TeamId Stadium = EG90TeamId::SF;
	if (UG90GameInstance* GI = Cast<UG90GameInstance>(GetWorld()->GetGameInstance()))
	{
		Stadium = GI->HomeTeam;
	}
	if (!WorldAlreadyBuilt())
	{
		RebuildForStadium(Stadium);
	}
	else
	{
		BuiltStadium = Stadium;
		EnsureLighting(Stadium);
		if (!Crowd)
		{
			TArray<AActor*> Crowds;
			UGameplayStatics::GetAllActorsOfClass(GetWorld(), AG90Crowd::StaticClass(), Crowds);
			if (Crowds.Num())
			{
				Crowd = Cast<AG90Crowd>(Crowds[0]);
			}
		}
		if (Crowd && Crowd->Bodies && Crowd->Bodies->GetInstanceCount() == 0)
		{
			bool bHigh = false;
			if (UG90GameInstance* GI = Cast<UG90GameInstance>(GetWorld()->GetGameInstance()))
			{
				bHigh = GI->IsHighQuality();
			}
			Crowd->BuildCrowd(Stadium, bHigh);
		}
		else if (!Crowd)
		{
			BuildCrowd(Stadium);
		}
	}
}

void AG90StadiumBuilder::RebuildForStadium(EG90TeamId Stadium)
{
	ClearBuilt();
	BuiltStadium = Stadium;
	BuildField(Stadium);
	BuildStands(Stadium);
	BuildSurroundings(Stadium);
	EnsureLighting(Stadium);
	BuildCrowd(Stadium);
}

void AG90StadiumBuilder::EnsureLighting(EG90TeamId Stadium)
{
	const bool bMile = Stadium == EG90TeamId::DEN;
	bool bHasSun = false;
	// The sun must shine DOWN on the field (negative pitch). Repair maps saved with it pointing up.
	const FRotator SunRotation(-48.f, 35.f, 0.f);
	for (TActorIterator<ADirectionalLight> It(GetWorld()); It; ++It)
	{
		bHasSun = true;
		if (UDirectionalLightComponent* C = Cast<UDirectionalLightComponent>(It->GetLightComponent()))
		{
			// Movable lights are fully dynamic, so no lighting build is needed.
			if (C->Mobility != EComponentMobility::Movable)
			{
				C->SetMobility(EComponentMobility::Movable);
			}
			if (It->GetActorForwardVector().Z > -0.05f)
			{
				It->SetActorRotation(SunRotation);
				UE_LOG(LogGridiron90, Warning, TEXT("Sun was pointing up or at the horizon; aimed it down at the field."));
			}
			C->SetIntensity(bMile ? 11.f : 8.5f);
			C->SetLightColor(bMile ? FLinearColor(1.f, 0.96f, 0.88f) : FLinearColor(0.92f, 0.94f, 1.f));
			C->SetAtmosphereSunLight(true);
			C->SetCastShadows(true);
		}
	}
	if (!bHasSun)
	{
		FActorSpawnParameters Params;
		Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		if (ADirectionalLight* Sun = GetWorld()->SpawnActor<ADirectionalLight>(FVector(0, 0, 800), FRotator(-48.f, 35.f, 0.f), Params))
		{
			Sun->Tags.Add(TEXT("G90Built"));
			if (UDirectionalLightComponent* C = Cast<UDirectionalLightComponent>(Sun->GetLightComponent()))
			{
				C->SetMobility(EComponentMobility::Movable);
				C->SetIntensity(bMile ? 11.f : 8.5f);
				C->SetAtmosphereSunLight(true);
			}
		}
	}

	// Make sure a sky light exists and captures the sky in real time, so ambient light needs no build.
	bool bHasSky = false;
	for (TActorIterator<ASkyLight> It(GetWorld()); It; ++It)
	{
		bHasSky = true;
	}
	if (!bHasSky)
	{
		FActorSpawnParameters Params;
		Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		GetWorld()->SpawnActor<ASkyLight>(FVector(0, 0, 400), FRotator::ZeroRotator, Params);
	}
	for (TActorIterator<ASkyLight> It(GetWorld()); It; ++It)
	{
		if (USkyLightComponent* C = It->GetLightComponent())
		{
			if (C->Mobility != EComponentMobility::Movable)
			{
				C->SetMobility(EComponentMobility::Movable);
			}
			C->bRealTimeCapture = true;
			C->bLowerHemisphereIsBlack = false;
			C->MarkRenderStateDirty();
			C->SetCaptureIsDirty();
		}
	}
	if (!bHasSun)
	{
		FActorSpawnParameters Params;
		Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		if (AExponentialHeightFog* Fog = GetWorld()->SpawnActor<AExponentialHeightFog>(FVector::ZeroVector, FRotator::ZeroRotator, Params))
		{
			Fog->Tags.Add(TEXT("G90Built"));
			if (UExponentialHeightFogComponent* C = Fog->GetComponent())
			{
				C->SetFogDensity(bMile ? 0.012f : 0.02f);
			}
		}
		if (APostProcessVolume* PP = GetWorld()->SpawnActor<APostProcessVolume>(FVector::ZeroVector, FRotator::ZeroRotator, Params))
		{
			PP->Tags.Add(TEXT("G90Built"));
			PP->bUnbound = true;
			PP->Settings.bOverride_BloomIntensity = true;
			PP->Settings.BloomIntensity = 0.55f;
			PP->Settings.bOverride_MotionBlurAmount = true;
			PP->Settings.MotionBlurAmount = 0.f;
		}
	}

	const FVector Towers[4] = { FVector(-6400, -4400, 0), FVector(6400, -4400, 0), FVector(-6400, 4400, 0), FVector(6400, 4400, 0) };
	for (int32 i = 0; i < 4; ++i)
	{
		UG90Visuals::SpawnProp(GetWorld(), UG90Visuals::Cylinder(), Towers[i] + FVector(0, 0, 1400), FRotator::ZeroRotator, FVector(0.4f, 0.4f, 28.f), FLinearColor(0.45f, 0.45f, 0.48f), TEXT("G90Light"), false);
		UG90Visuals::SpawnProp(GetWorld(), UG90Visuals::Cube(), Towers[i] + FVector(0, 0, 2800), FRotator::ZeroRotator, FVector(4.2f, 1.4f, 0.6f), FLinearColor(1.f, 0.96f, 0.85f), TEXT("G90Lamp"), false, 3.2f);
	}
}

void AG90StadiumBuilder::BuildField(EG90TeamId Stadium)
{
	const FG90TeamInfo Info = UG90Roster::Team(Stadium);
	const FLinearColor Turf(0.13f, 0.36f, 0.14f);
	const FLinearColor Paint(0.95f, 0.94f, 0.90f);
	UG90Visuals::SpawnProp(GetWorld(), UG90Visuals::Cube(), FVector(0, 0, -20), FRotator::ZeroRotator, FVector(120.f * G90YardCm / 100.f, (G90FieldHalfWidth * 2.f + 800.f) / 100.f, 0.4f), Turf, TEXT("G90Field"), true);
	TArray<AActor*> Fields;
	UGameplayStatics::GetAllActorsWithTag(GetWorld(), TEXT("G90Field"), Fields);
	if (Fields.Num())
	{
		Fields.Last()->Tags.AddUnique(TEXT("G90Built"));
	}

	UG90Visuals::SpawnProp(GetWorld(), UG90Visuals::Cube(), FVector(-G90GoalX - 5.f * G90YardCm, 0, 2), FRotator::ZeroRotator, FVector(10.f * G90YardCm / 100.f, G90FieldHalfWidth * 2.f / 100.f, 0.08f), Info.Primary, TEXT("G90EndL"), false);
	UG90Visuals::SpawnProp(GetWorld(), UG90Visuals::Cube(), FVector(G90GoalX + 5.f * G90YardCm, 0, 2), FRotator::ZeroRotator, FVector(10.f * G90YardCm / 100.f, G90FieldHalfWidth * 2.f / 100.f, 0.08f), Info.Primary, TEXT("G90EndR"), false);

	for (int32 Yard = -50; Yard <= 50; Yard += 5)
	{
		const float X = Yard * G90YardCm;
		UG90Visuals::SpawnProp(GetWorld(), UG90Visuals::Cube(), FVector(X, 0, 4), FRotator::ZeroRotator, FVector(0.08f, G90FieldHalfWidth * 2.f / 100.f, 0.04f), Paint, TEXT("G90Yard"), false);
	}
	for (int32 Yard = -49; Yard <= 49; ++Yard)
	{
		if (Yard % 5 == 0)
		{
			continue;
		}
		const float X = Yard * G90YardCm;
		UG90Visuals::SpawnProp(GetWorld(), UG90Visuals::Cube(), FVector(X, G90FieldHalfWidth - 40.f, 4), FRotator::ZeroRotator, FVector(0.04f, 0.18f, 0.03f), Paint, TEXT("G90Hash"), false);
		UG90Visuals::SpawnProp(GetWorld(), UG90Visuals::Cube(), FVector(X, -G90FieldHalfWidth + 40.f, 4), FRotator::ZeroRotator, FVector(0.04f, 0.18f, 0.03f), Paint, TEXT("G90Hash"), false);
	}
	UG90Visuals::SpawnProp(GetWorld(), UG90Visuals::Cube(), FVector(0, G90FieldHalfWidth, 6), FRotator::ZeroRotator, FVector(100.f * G90YardCm / 100.f, 0.12f, 0.05f), Paint, TEXT("G90Sideline"), false);
	UG90Visuals::SpawnProp(GetWorld(), UG90Visuals::Cube(), FVector(0, -G90FieldHalfWidth, 6), FRotator::ZeroRotator, FVector(100.f * G90YardCm / 100.f, 0.12f, 0.05f), Paint, TEXT("G90Sideline"), false);
	UG90Visuals::SpawnProp(GetWorld(), UG90Visuals::Cylinder(), FVector(0, 0, 8), FRotator::ZeroRotator, FVector(4.2f, 2.6f, 0.06f), Info.Secondary, TEXT("G90Mid"), false, 0.2f);

	UG90Visuals::SpawnProp(GetWorld(), UG90Visuals::Cube(), FVector(-G90GoalX, 0, 180), FRotator::ZeroRotator, FVector(0.12f, 0.12f, 3.6f), Paint, TEXT("G90Post"), false);
	UG90Visuals::SpawnProp(GetWorld(), UG90Visuals::Cube(), FVector(G90GoalX, 0, 180), FRotator::ZeroRotator, FVector(0.12f, 0.12f, 3.6f), Paint, TEXT("G90Post"), false);
}

void AG90StadiumBuilder::BuildStands(EG90TeamId Stadium)
{
	const bool bMile = Stadium == EG90TeamId::DEN;
	const FLinearColor SeatA = bMile ? FLinearColor(0.89f, 0.42f, 0.10f) : FLinearColor(0.56f, 0.11f, 0.11f);
	const FLinearColor SeatB = bMile ? FLinearColor(0.12f, 0.31f, 0.55f) : FLinearColor(0.77f, 0.71f, 0.54f);
	const FLinearColor Wall = bMile ? FLinearColor(0.81f, 0.78f, 0.72f) : FLinearColor(0.72f, 0.69f, 0.65f);
	// Rings of blocks around the field. Solid cylinders centred on the field buried it.
	const int32 Segments = 48;
	for (int32 Ring = 0; Ring < 3; ++Ring)
	{
		const float R = 6400.f + Ring * 700.f;
		const float H = 220.f + Ring * 520.f;
		const float Rx = R + 350.f;
		const float Ry = R * 0.72f + 350.f;
		const float SegLen = (2.f * PI * FMath::Max(Rx, Ry) / Segments) * 1.15f;
		for (int32 S = 0; S < Segments; ++S)
		{
			const float Ang = (2.f * PI * S) / Segments;
			UG90Visuals::SpawnProp(GetWorld(), UG90Visuals::Cube(), FVector(FMath::Cos(Ang) * Rx, FMath::Sin(Ang) * Ry, H), FRotator(0.f, FMath::RadiansToDegrees(Ang), 0.f), FVector(7.f, SegLen / 100.f, 5.2f), Ring % 2 ? SeatB : SeatA, TEXT("G90Stand"), false);
		}
	}
	const float WallRx = 6400.f + 2 * 700.f + 800.f;
	const float WallRy = (6400.f + 2 * 700.f) * 0.72f + 800.f;
	const float WallLen = (2.f * PI * WallRx / Segments) * 1.15f;
	for (int32 S = 0; S < Segments; ++S)
	{
		const float Ang = (2.f * PI * S) / Segments;
		UG90Visuals::SpawnProp(GetWorld(), UG90Visuals::Cube(), FVector(FMath::Cos(Ang) * WallRx, FMath::Sin(Ang) * WallRy, 900.f), FRotator(0.f, FMath::RadiansToDegrees(Ang), 0.f), FVector(2.f, WallLen / 100.f, 16.f), Wall, TEXT("G90Wall"), false);
	}
}

void AG90StadiumBuilder::BuildSurroundings(EG90TeamId Stadium)
{
	if (Stadium == EG90TeamId::DEN)
	{
		UG90Visuals::SpawnProp(GetWorld(), UG90Visuals::Cone(), FVector(-4000, -14000, 800), FRotator::ZeroRotator, FVector(70.f, 70.f, 36.f), FLinearColor(0.43f, 0.49f, 0.55f), TEXT("G90Mtn"), false);
		UG90Visuals::SpawnProp(GetWorld(), UG90Visuals::Cone(), FVector(5000, -16000, 600), FRotator::ZeroRotator, FVector(90.f, 70.f, 28.f), FLinearColor(0.38f, 0.44f, 0.50f), TEXT("G90Mtn"), false);
	}
	else
	{
		UG90Visuals::SpawnProp(GetWorld(), UG90Visuals::Cylinder(), FVector(0, -16000, -80), FRotator::ZeroRotator, FVector(220.f, 80.f, 0.4f), FLinearColor(0.44f, 0.56f, 0.64f), TEXT("G90Bay"), false);
	}
}

void AG90StadiumBuilder::BuildCrowd(EG90TeamId Stadium)
{
	if (Crowd)
	{
		Crowd->Destroy();
		Crowd = nullptr;
	}
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	Crowd = GetWorld()->SpawnActor<AG90Crowd>(FVector::ZeroVector, FRotator::ZeroRotator, Params);
	if (Crowd)
	{
		Crowd->Tags.Add(TEXT("G90Built"));
		bool bHigh = false;
		if (UG90GameInstance* GI = Cast<UG90GameInstance>(GetWorld()->GetGameInstance()))
		{
			bHigh = GI->IsHighQuality();
		}
		Crowd->BuildCrowd(Stadium, bHigh);
	}
}
