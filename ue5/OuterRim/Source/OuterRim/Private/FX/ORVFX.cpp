#include "FX/ORVFX.h"
#include "Core/ORVisuals.h"
#include "NiagaraFunctionLibrary.h"
#include "NiagaraSystem.h"
#include "Engine/World.h"
#include "Components/PointLightComponent.h"
#include "Engine/PointLight.h"
#include "Camera/PlayerCameraManager.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/Pawn.h"
#include "Components/StaticMeshComponent.h"
#include "Components/SceneComponent.h"
#include "Materials/MaterialInstanceDynamic.h"

UNiagaraSystem* UORVFX::LoadNiagara(const TCHAR* Path)
{
	return LoadObject<UNiagaraSystem>(nullptr, Path);
}

static void SpawnNiagaraOrFallback(UWorld* World, const TCHAR* ProjectPath, const FVector& Location, const FLinearColor& Color, float Scale)
{
	if (!World)
	{
		return;
	}
	UNiagaraSystem* Sys = UORVFX::LoadNiagara(ProjectPath);
	if (!Sys)
	{
		Sys = UORVFX::LoadNiagara(TEXT("/Niagara/DefaultAssets/Templates/Systems/RadialBurst.RadialBurst"));
	}
	if (Sys)
	{
		UNiagaraFunctionLibrary::SpawnSystemAtLocation(World, Sys, Location, FRotator::ZeroRotator, FVector(Scale));
	}
	if (AActor* Flash = UORVisuals::SpawnProp(World, UORVisuals::Sphere(), Location, FRotator::ZeroRotator, FVector(0.18f * Scale), Color, TEXT("ORFX"), false, 12.f))
	{
		Flash->SetLifeSpan(0.35f);
	}
}

void UORVFX::Burst(UWorld* World, const FVector& Location, const FLinearColor& Color, float Scale)
{
	SpawnNiagaraOrFallback(World, TEXT("/Game/FX/NS_SaberHit.NS_SaberHit"), Location, Color, Scale * 0.45f);
}

void UORVFX::SegmentArc(UWorld* World, const FVector& Center, const FVector& AxisU, const FVector& AxisV, float Radius, float StartDegrees, float EndDegrees, int32 Segments, float Width, const FLinearColor& Color, float Life, AActor* Follow)
{
	if (!World || Segments < 1 || !UORVisuals::Cylinder()) { return; }
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	AActor* Actor = World->SpawnActor<AActor>(Center, FRotator::ZeroRotator, Params);
	if (!Actor) { return; }
	USceneComponent* Root = NewObject<USceneComponent>(Actor);
	Root->SetMobility(EComponentMobility::Movable);
	Actor->SetRootComponent(Root);
	Actor->AddInstanceComponent(Root);
	Root->RegisterComponent();
	Root->SetWorldLocation(Center);
	Actor->Tags.Add(TEXT("ORFX"));

	UMaterialInterface* Mat = UORVisuals::LoadMat(TEXT("/Game/Materials/M_SaberBlade.M_SaberBlade"));
	UMaterialInstanceDynamic* MID = Mat ? UORVisuals::MakeMID(Actor, Mat, Color, 3.f) : UORVisuals::Tint(Actor, Color, 12.f);
	const bool bClosed = FMath::IsNearlyEqual(FMath::Abs(EndDegrees - StartDegrees), 360.f);
	for (int32 I = 0; I < Segments; ++I)
	{
		const float T0 = float(I) / float(Segments);
		const float T1 = float(I + 1) / float(Segments);
		const float A0 = FMath::DegreesToRadians(FMath::Lerp(StartDegrees, EndDegrees, T0));
		const float A1 = FMath::DegreesToRadians(FMath::Lerp(StartDegrees, EndDegrees, T1));
		const FVector P0 = Center + Radius * (AxisU * FMath::Cos(A0) + AxisV * FMath::Sin(A0));
		const FVector P1 = Center + Radius * (AxisU * FMath::Cos(A1) + AxisV * FMath::Sin(A1));
		const FVector Delta = P1 - P0;
		const float Taper = bClosed ? 1.f : FMath::Max(0.15f, FMath::Sin(PI * (T0 + T1) * 0.5f));
		UStaticMeshComponent* Comp = NewObject<UStaticMeshComponent>(Actor);
		Comp->SetMobility(EComponentMobility::Movable);
		Comp->SetStaticMesh(UORVisuals::Cylinder());
		Comp->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		Comp->SetCastShadow(false);
		Comp->SetupAttachment(Root);
		Comp->RegisterComponent();
		Comp->SetWorldLocationAndRotation((P0 + P1) * 0.5f, FQuat::FindBetweenNormals(FVector::UpVector, Delta.GetSafeNormal()));
		Comp->SetWorldScale3D(FVector(Width * Taper / 100.f, Width * Taper / 100.f, (Delta.Size() + 1.f) / 100.f));
		if (MID) { Comp->SetMaterial(0, MID); }
	}
	if (Follow && Follow->GetRootComponent())
	{
		Actor->AttachToActor(Follow, FAttachmentTransformRules::KeepWorldTransform);
	}
	Actor->SetLifeSpan(Life);
}

void UORVFX::ParryFlash(UWorld* World, const FVector& Location)
{
	const FLinearColor Gold(1.f, 0.92f, 0.55f);
	SpawnNiagaraOrFallback(World, TEXT("/Game/FX/NS_PerfectParry.NS_PerfectParry"), Location, Gold, 0.3f);
	if (World)
	{
		// Hollow parry shock ring facing the active camera.
		FVector Right = FVector::RightVector;
		FVector Up = FVector::UpVector;
		FVector Center = Location;
		float RingScale = 1.f;
		AActor* RingFollow = nullptr;
		if (APlayerController* PC = World->GetFirstPlayerController())
		{
			if (PC->PlayerCameraManager)
			{
				const FVector CameraLocation = PC->PlayerCameraManager->GetCameraLocation();
				APawn* Pawn = PC->GetPawn();
				if (Pawn && FVector::DistSquared(Pawn->GetActorLocation(), Location) < FMath::Square(500.f))
				{
					Center = Pawn->GetActorLocation() + FVector(0.f, 0.f, 35.f);
					RingFollow = Pawn;
				}
				const FVector ToCamera = (CameraLocation - Center).GetSafeNormal();
				Right = FVector::CrossProduct(FVector::UpVector, ToCamera).GetSafeNormal();
				if (Right.IsNearlyZero()) { Right = FVector::RightVector; }
				Up = FVector::CrossProduct(ToCamera, Right).GetSafeNormal();
				// Draw in front of the cape while preserving the ring's apparent size.
				const float CameraDistance = float(FVector::Distance(CameraLocation, Center));
				const float Offset = FMath::Min(140.f, CameraDistance * 0.35f);
				Center += ToCamera * Offset;
				if (CameraDistance > 1.f) { RingScale = (CameraDistance - Offset) / CameraDistance; }
			}
		}
		UORVFX::SegmentArc(World, Center, Right, Up, 78.f * RingScale, 0.f, 360.f, 32, 4.f * RingScale, FLinearColor(1.f, 0.65f, 0.12f), 0.45f, RingFollow);
		UORVFX::SegmentArc(World, Center, Right, Up, 60.f * RingScale, 0.f, 360.f, 28, 2.5f * RingScale, FLinearColor(0.1f, 0.65f, 1.f), 0.35f, RingFollow);
		FActorSpawnParameters Params;
		Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		if (APointLight* Light = World->SpawnActor<APointLight>(Location, FRotator::ZeroRotator, Params))
		{
			if (UPointLightComponent* PLC = Cast<UPointLightComponent>(Light->GetLightComponent()))
			{
				PLC->SetMobility(EComponentMobility::Movable);
				PLC->SetIntensity(5000.f);
				PLC->SetAttenuationRadius(650.f);
				PLC->SetLightColor(Gold);
			}
			Light->SetLifeSpan(0.22f);
		}
	}
}

void UORVFX::ForcePushWave(UWorld* World, const FVector& Location, const FVector& Direction)
{
	const FVector At = Location + Direction.GetSafeNormal() * 180.f;
	SpawnNiagaraOrFallback(World, TEXT("/Game/FX/NS_PrismShockwave.NS_PrismShockwave"), At, FLinearColor(0.45f, 0.75f, 1.f), 2.2f);
}

void UORVFX::ForceRendRift(UWorld* World, const FVector& Location, const FVector& Direction)
{
	const FVector At = Location + Direction.GetSafeNormal() * 220.f;
	SpawnNiagaraOrFallback(World, TEXT("/Game/FX/NS_RiftStrike.NS_RiftStrike"), At, FLinearColor(0.35f, 0.7f, 1.f), 2.6f);
	SpawnNiagaraOrFallback(World, TEXT("/Game/FX/NS_InkSlash.NS_InkSlash"), At, FLinearColor(0.2f, 0.45f, 1.f), 1.8f);
}

void UORVFX::DissolveBurst(UWorld* World, const FVector& Location, const FLinearColor& Color)
{
	SpawnNiagaraOrFallback(World, TEXT("/Game/FX/NS_NoiseDissolve.NS_NoiseDissolve"), Location, Color, 1.6f);
}

void UORVFX::LightningArc(UWorld* World, const FVector& From, const FVector& To)
{
	if (!World)
	{
		return;
	}
	const FVector Mid = (From + To) * 0.5f;
	const float Len = FVector::Dist(From, To);
	const FRotator Rot = (To - From).Rotation();
	if (AActor* Arc = UORVisuals::SpawnProp(World, UORVisuals::Cylinder(), Mid, FRotator(Rot.Pitch + 90.f, Rot.Yaw, Rot.Roll), FVector(0.04f, 0.04f, Len / 100.f), FLinearColor(0.55f, 0.75f, 1.f), TEXT("ORFX"), false, 16.f))
	{
		Arc->SetLifeSpan(0.12f);
	}
}
