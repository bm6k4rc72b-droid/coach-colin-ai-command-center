#pragma once

#include "CoreMinimal.h"
#include "Engine/DataAsset.h"
#include "Core/ORTypes.h"
#include "ORCharacterSlot.generated.h"

class USkeletalMesh;
class UAnimInstance;
class UMaterialInterface;

UCLASS(BlueprintType)
class OUTERRIM_API UORCharacterSlot : public UPrimaryDataAsset
{
	GENERATED_BODY()

public:
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Character")
	FName CharacterId;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Character")
	FText DisplayName;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Mesh")
	TSoftObjectPtr<USkeletalMesh> BodyMesh;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Mesh")
	TSoftClassPtr<UAnimInstance> AnimClass;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Mesh")
	TArray<TSoftObjectPtr<UMaterialInterface>> BodyMaterials;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Fallback")
	bool bUseQuinn = false;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Fallback")
	FLinearColor FallbackTint = FLinearColor(0.08f, 0.09f, 0.12f);

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Fallback")
	float MeshScale = 1.f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Combat")
	EORSaberForm SaberForm = EORSaberForm::DjemSo;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Combat")
	FLinearColor SaberColor = FLinearColor(0.18f, 0.55f, 1.f);

	virtual FPrimaryAssetId GetPrimaryAssetId() const override
	{
		return FPrimaryAssetId(TEXT("ORCharacterSlot"), CharacterId.IsNone() ? GetFName() : CharacterId);
	}
};
