#pragma once

#include "CoreMinimal.h"
#include "Kismet/BlueprintFunctionLibrary.h"
#include "ORVFX.generated.h"

class UWorld;
class UNiagaraSystem;
class AActor;

UCLASS()
class OUTERRIM_API UORVFX : public UBlueprintFunctionLibrary
{
	GENERATED_BODY()

public:
	static void Burst(UWorld* World, const FVector& Location, const FLinearColor& Color, float Scale = 1.f);
	static void ParryFlash(UWorld* World, const FVector& Location);
	static void SegmentArc(UWorld* World, const FVector& Center, const FVector& AxisU, const FVector& AxisV, float Radius, float StartDegrees, float EndDegrees, int32 Segments, float Width, const FLinearColor& Color, float Life, AActor* Follow = nullptr);
	static void ForcePushWave(UWorld* World, const FVector& Location, const FVector& Direction);
	static void ForceRendRift(UWorld* World, const FVector& Location, const FVector& Direction);
	static void DissolveBurst(UWorld* World, const FVector& Location, const FLinearColor& Color);
	static void LightningArc(UWorld* World, const FVector& From, const FVector& To);
	static UNiagaraSystem* LoadNiagara(const TCHAR* Path);
};
