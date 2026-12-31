#pragma once

#include "CoreMinimal.h"
#include "Kismet/BlueprintFunctionLibrary.h"
#include "Core/CWTypes.h"
#include "CWVisuals.generated.h"

class UStaticMesh;
class UStaticMeshComponent;
class UMaterialInstanceDynamic;
class USceneComponent;
class AActor;
class UWorld;

UCLASS()
class CLONEWARSSQUAD_API UCWVisuals : public UBlueprintFunctionLibrary
{
	GENERATED_BODY()

public:
	UFUNCTION(BlueprintCallable, Category = "CloneWars|Visuals")
	static UStaticMesh* Cube();

	UFUNCTION(BlueprintCallable, Category = "CloneWars|Visuals")
	static UStaticMesh* Cylinder();

	UFUNCTION(BlueprintCallable, Category = "CloneWars|Visuals")
	static UStaticMesh* Sphere();

	UFUNCTION(BlueprintCallable, Category = "CloneWars|Visuals")
	static UStaticMesh* Cone();

	UFUNCTION(BlueprintCallable, Category = "CloneWars|Visuals")
	static UStaticMesh* Plane();

	static UMaterialInstanceDynamic* Tint(UObject* Outer, const FLinearColor& Color, float Emissive = 0.f);

	static UStaticMeshComponent* AttachMesh(
		AActor* Owner,
		USceneComponent* Parent,
		UStaticMesh* Mesh,
		const FVector& RelLoc,
		const FRotator& RelRot,
		const FVector& RelScale,
		const FLinearColor& Color,
		FName Name,
		float Emissive = 0.f,
		bool bCollision = false);

	static AActor* SpawnProp(
		UWorld* World,
		UStaticMesh* Mesh,
		const FVector& Location,
		const FRotator& Rotation,
		const FVector& Scale,
		const FLinearColor& Color,
		FName Tag,
		bool bCollision = true,
		float Emissive = 0.f);

	static void BuildJediBody(AActor* Owner, USceneComponent* Parent, TArray<TObjectPtr<UStaticMeshComponent>>& OutParts);
	static void BuildCloneBody(AActor* Owner, USceneComponent* Parent, ECWCloneId Id, TArray<TObjectPtr<UStaticMeshComponent>>& OutParts);
	static void BuildDroidBody(AActor* Owner, USceneComponent* Parent, ECWDroidKind Kind, TArray<TObjectPtr<UStaticMeshComponent>>& OutParts);
};
