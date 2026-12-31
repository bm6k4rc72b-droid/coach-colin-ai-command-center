#pragma once

#include "CoreMinimal.h"
#include "Kismet/BlueprintFunctionLibrary.h"
#include "Core/G90Types.h"
#include "G90Visuals.generated.h"

class UStaticMesh;
class UStaticMeshComponent;
class UMaterialInstanceDynamic;
class USceneComponent;
class AActor;
class UWorld;
class UTextRenderComponent;

UCLASS()
class GRIDIRON90_API UG90Visuals : public UBlueprintFunctionLibrary
{
	GENERATED_BODY()

public:
	static UStaticMesh* Cube();
	static UStaticMesh* Cylinder();
	static UStaticMesh* Sphere();
	static UStaticMesh* Cone();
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

	static void BuildFootballBody(
		AActor* Owner,
		USceneComponent* Parent,
		const FG90TeamInfo& Team,
		const FG90PlayerRec& Rec,
		bool bHomeJersey,
		TArray<TObjectPtr<UStaticMeshComponent>>& OutParts,
		TObjectPtr<UTextRenderComponent>& OutNumber);
};
