#pragma once

#include "CoreMinimal.h"
#include "Kismet/BlueprintFunctionLibrary.h"
#include "Core/ORTypes.h"
#include "ORVisuals.generated.h"

class UStaticMesh;
class UStaticMeshComponent;
class USkeletalMesh;
class USkeletalMeshComponent;
class UMaterialInstanceDynamic;
class UMaterialInterface;
class USceneComponent;
class AActor;
class UWorld;
class UORCharacterSlot;
class UAnimInstance;

UCLASS()
class OUTERRIM_API UORVisuals : public UBlueprintFunctionLibrary
{
	GENERATED_BODY()

public:
	static UStaticMesh* Cube();
	static UStaticMesh* Cylinder();
	static UStaticMesh* Sphere();
	static UStaticMesh* Cone();
	static UStaticMesh* Plane();

	static UMaterialInterface* LoadMat(const TCHAR* Path);
	static UMaterialInstanceDynamic* Tint(UObject* Outer, const FLinearColor& Color, float Emissive = 0.f);
	static UMaterialInstanceDynamic* MakeMID(UObject* Outer, UMaterialInterface* Parent, const FLinearColor& Color, float Emissive = 0.f);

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

	static USkeletalMesh* LoadManny(bool bQuinn);
	static UClass* LoadUnarmedAnim();
	static UORCharacterSlot* LoadSlot(FName CharacterId);
	static bool TryApplySlot(USkeletalMeshComponent* MeshComp, UORCharacterSlot* SlotAsset, bool bQuinnFallback);

	static void BuildJediBody(AActor* Owner, USceneComponent* Parent, EORJediId Jedi, TArray<TObjectPtr<UStaticMeshComponent>>& OutParts);
	static void BuildCloneBody(AActor* Owner, USceneComponent* Parent, EORCloneId Id, TArray<TObjectPtr<UStaticMeshComponent>>& OutParts);
	static void BuildDroidBody(AActor* Owner, USceneComponent* Parent, EORDroidKind Kind, TArray<TObjectPtr<UStaticMeshComponent>>& OutParts);
	static void BuildBossBody(AActor* Owner, USceneComponent* Parent, EORBossId Boss, TArray<TObjectPtr<UStaticMeshComponent>>& OutParts);
	static void BuildSaber(AActor* Owner, USceneComponent* Parent, const FLinearColor& Color, TObjectPtr<UStaticMeshComponent>& OutHilt, TObjectPtr<UStaticMeshComponent>& OutBlade, TObjectPtr<UStaticMeshComponent>& OutGlow);
	static void ClearParts(TArray<TObjectPtr<UStaticMeshComponent>>& Parts);
};
