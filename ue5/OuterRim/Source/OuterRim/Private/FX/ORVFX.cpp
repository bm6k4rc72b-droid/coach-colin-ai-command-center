#include "FX/ORVFX.h"
#include "Core/ORVisuals.h"
#include "NiagaraFunctionLibrary.h"
#include "NiagaraSystem.h"
#include "Engine/World.h"
#include "Components/PointLightComponent.h"
#include "Engine/PointLight.h"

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
	SpawnNiagaraOrFallback(World, TEXT("/Game/FX/NS_SaberHit.NS_SaberHit"), Location, Color, Scale);
}

void UORVFX::ParryFlash(UWorld* World, const FVector& Location)
{
	SpawnNiagaraOrFallback(World, TEXT("/Game/FX/NS_PerfectParry.NS_PerfectParry"), Location, FLinearColor(1.f, 0.92f, 0.55f), 1.4f);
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
