#include "Core/ORVisuals.h"
#include "Core/ORCharacterSlot.h"
#include "Components/StaticMeshComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/StaticMeshActor.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Materials/MaterialInterface.h"
#include "Animation/AnimInstance.h"
#include "Engine/World.h"
#include "UObject/ConstructorHelpers.h"

static UStaticMesh* ORLoadShape(const TCHAR* Path)
{
	return LoadObject<UStaticMesh>(nullptr, Path);
}

UStaticMesh* UORVisuals::Cube() { return ORLoadShape(TEXT("/Engine/BasicShapes/Cube.Cube")); }
UStaticMesh* UORVisuals::Cylinder() { return ORLoadShape(TEXT("/Engine/BasicShapes/Cylinder.Cylinder")); }
UStaticMesh* UORVisuals::Sphere() { return ORLoadShape(TEXT("/Engine/BasicShapes/Sphere.Sphere")); }
UStaticMesh* UORVisuals::Cone() { return ORLoadShape(TEXT("/Engine/BasicShapes/Cone.Cone")); }
UStaticMesh* UORVisuals::Plane() { return ORLoadShape(TEXT("/Engine/BasicShapes/Plane.Plane")); }

UMaterialInterface* UORVisuals::LoadMat(const TCHAR* Path)
{
	return LoadObject<UMaterialInterface>(nullptr, Path);
}

UMaterialInstanceDynamic* UORVisuals::Tint(UObject* Outer, const FLinearColor& Color, float Emissive)
{
	UMaterialInterface* Base = LoadMat(TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
	return MakeMID(Outer, Base, Color, Emissive);
}

UMaterialInstanceDynamic* UORVisuals::MakeMID(UObject* Outer, UMaterialInterface* Parent, const FLinearColor& Color, float Emissive)
{
	if (!Parent)
	{
		return nullptr;
	}
	UMaterialInstanceDynamic* MID = UMaterialInstanceDynamic::Create(Parent, Outer);
	if (MID)
	{
		MID->SetVectorParameterValue(TEXT("Color"), Color);
		MID->SetVectorParameterValue(TEXT("Tint"), Color);
		if (Emissive > 0.f)
		{
			MID->SetScalarParameterValue(TEXT("Emissive"), Emissive);
			MID->SetScalarParameterValue(TEXT("Glow"), Emissive);
		}
	}
	return MID;
}

UStaticMeshComponent* UORVisuals::AttachMesh(
	AActor* Owner,
	USceneComponent* Parent,
	UStaticMesh* Mesh,
	const FVector& RelLoc,
	const FRotator& RelRot,
	const FVector& RelScale,
	const FLinearColor& Color,
	FName Name,
	float Emissive,
	bool bCollision)
{
	if (!Owner || !Mesh)
	{
		return nullptr;
	}
	UStaticMeshComponent* Comp = NewObject<UStaticMeshComponent>(Owner, MakeUniqueObjectName(Owner, UStaticMeshComponent::StaticClass(), Name));
	Comp->SetStaticMesh(Mesh);
	Comp->SetupAttachment(Parent ? Parent : Owner->GetRootComponent());
	Comp->SetRelativeLocation(RelLoc);
	Comp->SetRelativeRotation(RelRot);
	Comp->SetRelativeScale3D(RelScale);
	Comp->SetCollisionEnabled(bCollision ? ECollisionEnabled::QueryAndPhysics : ECollisionEnabled::NoCollision);
	Comp->SetMobility(EComponentMobility::Movable);
	Comp->RegisterComponent();
	if (UMaterialInstanceDynamic* MID = Tint(Comp, Color, Emissive))
	{
		Comp->SetMaterial(0, MID);
	}
	return Comp;
}

AActor* UORVisuals::SpawnProp(
	UWorld* World,
	UStaticMesh* Mesh,
	const FVector& Location,
	const FRotator& Rotation,
	const FVector& Scale,
	const FLinearColor& Color,
	FName Tag,
	bool bCollision,
	float Emissive)
{
	if (!World || !Mesh)
	{
		return nullptr;
	}
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	AStaticMeshActor* Actor = World->SpawnActor<AStaticMeshActor>(Location, Rotation, Params);
	if (!Actor)
	{
		return nullptr;
	}
	Actor->Tags.Add(Tag);
	Actor->Tags.Add(TEXT("ORBuilt"));
	if (UStaticMeshComponent* SMC = Actor->GetStaticMeshComponent())
	{
		SMC->SetMobility(EComponentMobility::Movable);
		SMC->SetStaticMesh(Mesh);
		SMC->SetWorldScale3D(Scale);
		SMC->SetCollisionEnabled(bCollision ? ECollisionEnabled::QueryAndPhysics : ECollisionEnabled::NoCollision);
		if (UMaterialInstanceDynamic* MID = Tint(SMC, Color, Emissive))
		{
			SMC->SetMaterial(0, MID);
		}
	}
	return Actor;
}

USkeletalMesh* UORVisuals::LoadManny(bool bQuinn)
{
	const TCHAR* Paths[] = {
		bQuinn ? TEXT("/Game/Characters/Mannequins/Meshes/SKM_Quinn_Simple.SKM_Quinn_Simple")
			   : TEXT("/Game/Characters/Mannequins/Meshes/SKM_Manny_Simple.SKM_Manny_Simple"),
		bQuinn ? TEXT("/Game/Characters/Mannequins/Meshes/SKM_Quinn.SKM_Quinn")
			   : TEXT("/Game/Characters/Mannequins/Meshes/SKM_Manny.SKM_Manny"),
		TEXT("/Game/Characters/Mannequins/Meshes/SKM_Manny_Simple.SKM_Manny_Simple"),
		TEXT("/Game/Characters/Mannequins/Meshes/SKM_Manny.SKM_Manny")
	};
	for (const TCHAR* Path : Paths)
	{
		if (USkeletalMesh* Mesh = LoadObject<USkeletalMesh>(nullptr, Path))
		{
			return Mesh;
		}
	}
	return nullptr;
}

UClass* UORVisuals::LoadUnarmedAnim()
{
	const TCHAR* Paths[] = {
		TEXT("/Game/Characters/Mannequins/Anims/Unarmed/ABP_Unarmed.ABP_Unarmed_C"),
		TEXT("/Game/Characters/Mannequins/Rigs/ABP_Manny.ABP_Manny_C")
	};
	for (const TCHAR* Path : Paths)
	{
		if (UClass* Cls = LoadClass<UAnimInstance>(nullptr, Path))
		{
			return Cls;
		}
	}
	return nullptr;
}

UORCharacterSlot* UORVisuals::LoadSlot(FName CharacterId)
{
	const FString Path = FString::Printf(TEXT("/Game/Data/Slots/DA_%s.DA_%s"), *CharacterId.ToString(), *CharacterId.ToString());
	return LoadObject<UORCharacterSlot>(nullptr, *Path);
}

bool UORVisuals::TryApplySlot(USkeletalMeshComponent* MeshComp, UORCharacterSlot* SlotAsset, bool bQuinnFallback)
{
	if (!MeshComp)
	{
		return false;
	}
	USkeletalMesh* Mesh = nullptr;
	if (SlotAsset)
	{
		Mesh = SlotAsset->BodyMesh.LoadSynchronous();
	}
	if (!Mesh)
	{
		Mesh = LoadManny(SlotAsset ? SlotAsset->bUseQuinn : bQuinnFallback);
	}
	if (!Mesh)
	{
		MeshComp->SetHiddenInGame(true);
		return false;
	}
	MeshComp->SetSkeletalMeshAsset(Mesh);
	MeshComp->SetHiddenInGame(false);
	MeshComp->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	if (SlotAsset)
	{
		MeshComp->SetRelativeScale3D(FVector(SlotAsset->MeshScale));
		for (int32 i = 0; i < SlotAsset->BodyMaterials.Num(); ++i)
		{
			if (UMaterialInterface* Mat = SlotAsset->BodyMaterials[i].LoadSynchronous())
			{
				MeshComp->SetMaterial(i, Mat);
			}
		}
		if (UClass* Anim = SlotAsset->AnimClass.LoadSynchronous())
		{
			MeshComp->SetAnimInstanceClass(Anim);
			return true;
		}
	}
	// The imported Anakin skeleton has a root bone and no mannequin pelvis.
	// Use the retargeted anim blueprint when the slot does not name one.
	// Never apply the mannequin ABP_Unarmed to this skeleton.
	const bool bImportedHero = Mesh->GetRefSkeleton().FindBoneIndex(TEXT("pelvis")) == INDEX_NONE
		&& Mesh->GetRefSkeleton().FindBoneIndex(TEXT("root")) != INDEX_NONE;
	if (bImportedHero)
	{
		if (UClass* Retargeted = LoadClass<UAnimInstance>(nullptr, TEXT("/Game/Imported/Anakin/Anims/ABP_Unarmed_Anakin.ABP_Unarmed_Anakin_C")))
		{
			MeshComp->SetAnimationMode(EAnimationMode::AnimationBlueprint);
			MeshComp->SetAnimInstanceClass(Retargeted);
		}
		else
		{
			MeshComp->SetAnimInstanceClass(nullptr);
			MeshComp->SetAnimationMode(EAnimationMode::AnimationSingleNode);
		}
		return true;
	}
	if (UClass* Anim = LoadUnarmedAnim())
	{
		MeshComp->SetAnimInstanceClass(Anim);
	}
	return true;
}

void UORVisuals::ClearParts(TArray<TObjectPtr<UStaticMeshComponent>>& Parts)
{
	for (UStaticMeshComponent* Part : Parts)
	{
		if (Part)
		{
			Part->DestroyComponent();
		}
	}
	Parts.Reset();
}

static UStaticMeshComponent* AddPart(
	AActor* Owner,
	USceneComponent* Parent,
	UStaticMesh* Mesh,
	const FVector& Loc,
	const FRotator& Rot,
	const FVector& Scale,
	const FLinearColor& Color,
	const TCHAR* Name,
	TArray<TObjectPtr<UStaticMeshComponent>>& OutParts,
	float Emissive = 0.f)
{
	UStaticMeshComponent* Comp = UORVisuals::AttachMesh(Owner, Parent, Mesh, Loc, Rot, Scale, Color, FName(Name), Emissive, false);
	if (Comp)
	{
		OutParts.Add(Comp);
	}
	return Comp;
}

void UORVisuals::BuildJediBody(AActor* Owner, USceneComponent* Parent, EORJediId Jedi, TArray<TObjectPtr<UStaticMeshComponent>>& OutParts)
{
	ClearParts(OutParts);
	UStaticMesh* CubeMesh = Cube();
	UStaticMesh* Cyl = Cylinder();
	UStaticMesh* Sph = Sphere();
	const bool bAnakin = Jedi == EORJediId::Anakin;
	const FLinearColor Robe(0.04f, 0.045f, 0.06f);
	const FLinearColor Leather(0.12f, 0.08f, 0.05f);
	const FLinearColor Steel(0.28f, 0.30f, 0.33f);
	const FLinearColor Gold(0.42f, 0.34f, 0.16f);
	const FLinearColor Skin(0.62f, 0.46f, 0.36f);
	const FLinearColor Hair = bAnakin ? FLinearColor(0.18f, 0.11f, 0.07f) : FLinearColor(0.28f, 0.16f, 0.09f);

	AddPart(Owner, Parent, Cyl, FVector(0, 0, -28), FRotator::ZeroRotator, FVector(0.42f, 0.32f, 0.85f), Robe, TEXT("Torso"), OutParts);
	AddPart(Owner, Parent, CubeMesh, FVector(6, 0, -8), FRotator::ZeroRotator, FVector(0.38f, 0.46f, 0.28f), Steel, TEXT("ChestPlate"), OutParts);
	AddPart(Owner, Parent, CubeMesh, FVector(2, 0, -48), FRotator::ZeroRotator, FVector(0.36f, 0.40f, 0.12f), Leather, TEXT("Belt"), OutParts);
	AddPart(Owner, Parent, Sph, FVector(0, 0, 28), FRotator::ZeroRotator, FVector(0.28f, 0.26f, 0.30f), Skin, TEXT("Head"), OutParts);
	AddPart(Owner, Parent, Sph, FVector(-2, 0, 40), FRotator::ZeroRotator, FVector(0.30f, 0.28f, 0.18f), Hair, TEXT("Hair"), OutParts);
	if (bAnakin)
	{
		AddPart(Owner, Parent, CubeMesh, FVector(12, 6, 32), FRotator::ZeroRotator, FVector(0.02f, 0.08f, 0.10f), FLinearColor(0.35f, 0.12f, 0.10f), TEXT("Scar"), OutParts);
	}
	else
	{
		AddPart(Owner, Parent, CubeMesh, FVector(10, 0, 18), FRotator::ZeroRotator, FVector(0.08f, 0.16f, 0.10f), Hair, TEXT("Beard"), OutParts);
	}
	AddPart(Owner, Parent, Cyl, FVector(0, -22, -10), FRotator(0.f, 0.f, 12.f), FVector(0.12f, 0.12f, 0.55f), Leather, TEXT("ArmL"), OutParts);
	AddPart(Owner, Parent, Cyl, FVector(0, 22, -10), FRotator(0.f, 0.f, -12.f), FVector(0.12f, 0.12f, 0.55f), Leather, TEXT("ArmR"), OutParts);
	AddPart(Owner, Parent, CubeMesh, FVector(4, -24, 8), FRotator::ZeroRotator, FVector(0.18f, 0.16f, 0.10f), Steel, TEXT("PauldronL"), OutParts);
	AddPart(Owner, Parent, CubeMesh, FVector(4, 24, 8), FRotator::ZeroRotator, FVector(0.18f, 0.16f, 0.10f), Steel, TEXT("PauldronR"), OutParts);
	AddPart(Owner, Parent, Cyl, FVector(0, -12, -78), FRotator::ZeroRotator, FVector(0.13f, 0.13f, 0.55f), Robe, TEXT("LegL"), OutParts);
	AddPart(Owner, Parent, Cyl, FVector(0, 12, -78), FRotator::ZeroRotator, FVector(0.13f, 0.13f, 0.55f), Robe, TEXT("LegR"), OutParts);
	AddPart(Owner, Parent, CubeMesh, FVector(-16, 0, -20), FRotator(8.f, 0.f, 0.f), FVector(0.08f, 0.55f, 0.95f), FLinearColor(0.05f, 0.05f, 0.06f), TEXT("Cape"), OutParts);
	AddPart(Owner, Parent, CubeMesh, FVector(0, 0, -46), FRotator::ZeroRotator, FVector(0.08f, 0.18f, 0.04f), Gold, TEXT("Buckle"), OutParts);
}

void UORVisuals::BuildCloneBody(AActor* Owner, USceneComponent* Parent, EORCloneId Id, TArray<TObjectPtr<UStaticMeshComponent>>& OutParts)
{
	ClearParts(OutParts);
	UStaticMesh* CubeMesh = Cube();
	UStaticMesh* Cyl = Cylinder();
	UStaticMesh* Sph = Sphere();
	FLinearColor Mark(0.15f, 0.28f, 0.55f);
	if (Id == EORCloneId::Cody || Id == EORCloneId::Trooper212)
	{
		Mark = FLinearColor(0.72f, 0.42f, 0.08f);
	}
	const FLinearColor White(0.78f, 0.80f, 0.82f);
	const FLinearColor Dark(0.12f, 0.13f, 0.15f);
	AddPart(Owner, Parent, Cyl, FVector(0, 0, -28), FRotator::ZeroRotator, FVector(0.40f, 0.32f, 0.82f), White, TEXT("CloneTorso"), OutParts);
	AddPart(Owner, Parent, CubeMesh, FVector(4, 0, -6), FRotator::ZeroRotator, FVector(0.36f, 0.42f, 0.22f), Mark, TEXT("CloneChest"), OutParts);
	AddPart(Owner, Parent, Sph, FVector(0, 0, 30), FRotator::ZeroRotator, FVector(0.30f, 0.28f, 0.32f), White, TEXT("CloneHelm"), OutParts);
	AddPart(Owner, Parent, CubeMesh, FVector(12, 0, 28), FRotator::ZeroRotator, FVector(0.06f, 0.22f, 0.08f), Dark, TEXT("Visor"), OutParts);
	AddPart(Owner, Parent, Cyl, FVector(0, -20, -12), FRotator::ZeroRotator, FVector(0.12f, 0.12f, 0.52f), White, TEXT("CloneArmL"), OutParts);
	AddPart(Owner, Parent, Cyl, FVector(0, 20, -12), FRotator::ZeroRotator, FVector(0.12f, 0.12f, 0.52f), White, TEXT("CloneArmR"), OutParts);
	AddPart(Owner, Parent, Cyl, FVector(0, -12, -78), FRotator::ZeroRotator, FVector(0.13f, 0.13f, 0.52f), White, TEXT("CloneLegL"), OutParts);
	AddPart(Owner, Parent, Cyl, FVector(0, 12, -78), FRotator::ZeroRotator, FVector(0.13f, 0.13f, 0.52f), White, TEXT("CloneLegR"), OutParts);
	if (Id == EORCloneId::Rex)
	{
		AddPart(Owner, Parent, CubeMesh, FVector(-4, 0, 48), FRotator::ZeroRotator, FVector(0.18f, 0.08f, 0.10f), Mark, TEXT("RexFin"), OutParts);
	}
}

void UORVisuals::BuildDroidBody(AActor* Owner, USceneComponent* Parent, EORDroidKind Kind, TArray<TObjectPtr<UStaticMeshComponent>>& OutParts)
{
	ClearParts(OutParts);
	UStaticMesh* CubeMesh = Cube();
	UStaticMesh* Cyl = Cylinder();
	UStaticMesh* Sph = Sphere();
	const bool bB2 = Kind == EORDroidKind::B2;
	const bool bDeka = Kind == EORDroidKind::Droideka;
	const bool bCommando = Kind == EORDroidKind::Commando;
	FLinearColor Body = bB2 ? FLinearColor(0.12f, 0.14f, 0.18f) : FLinearColor(0.28f, 0.12f, 0.04f);
	if (bCommando)
	{
		Body = FLinearColor(0.12f, 0.12f, 0.13f);
	}
	if (bDeka)
	{
		Body = FLinearColor(0.35f, 0.22f, 0.12f);
		AddPart(Owner, Parent, Sph, FVector(0, 0, -20), FRotator::ZeroRotator, FVector(0.85f, 0.85f, 0.70f), Body, TEXT("DekaShell"), OutParts);
		AddPart(Owner, Parent, Cyl, FVector(18, -16, -8), FRotator(0.f, 90.f, 0.f), FVector(0.08f, 0.08f, 0.45f), FLinearColor(0.2f, 0.2f, 0.22f), TEXT("DekaGunL"), OutParts);
		AddPart(Owner, Parent, Cyl, FVector(18, 16, -8), FRotator(0.f, 90.f, 0.f), FVector(0.08f, 0.08f, 0.45f), FLinearColor(0.2f, 0.2f, 0.22f), TEXT("DekaGunR"), OutParts);
		AddPart(Owner, Parent, Sph, FVector(0, 0, 8), FRotator::ZeroRotator, FVector(0.22f, 0.22f, 0.18f), FLinearColor(0.7f, 0.15f, 0.08f), TEXT("DekaEye"), OutParts, 4.f);
		return;
	}
	const float Bulk = bB2 ? 1.25f : 1.f;
	AddPart(Owner, Parent, CubeMesh, FVector(0, 0, -24), FRotator::ZeroRotator, FVector(0.28f * Bulk, 0.22f * Bulk, 0.55f * Bulk), Body, TEXT("DroidTorso"), OutParts);
	AddPart(Owner, Parent, CubeMesh, FVector(2, 0, 22), FRotator::ZeroRotator, FVector(0.16f, 0.14f, 0.22f), Body, TEXT("DroidHead"), OutParts);
	AddPart(Owner, Parent, Sph, FVector(10, 0, 24), FRotator::ZeroRotator, FVector(0.06f, 0.10f, 0.05f), FLinearColor(0.8f, 0.15f, 0.1f), TEXT("DroidEye"), OutParts, 3.f);
	AddPart(Owner, Parent, Cyl, FVector(0, -18 * Bulk, -18), FRotator::ZeroRotator, FVector(0.07f * Bulk, 0.07f * Bulk, 0.50f), Body, TEXT("DroidArmL"), OutParts);
	AddPart(Owner, Parent, Cyl, FVector(0, 18 * Bulk, -18), FRotator::ZeroRotator, FVector(0.07f * Bulk, 0.07f * Bulk, 0.50f), Body, TEXT("DroidArmR"), OutParts);
	AddPart(Owner, Parent, Cyl, FVector(0, -8, -78), FRotator::ZeroRotator, FVector(0.08f, 0.08f, 0.50f), Body, TEXT("DroidLegL"), OutParts);
	AddPart(Owner, Parent, Cyl, FVector(0, 8, -78), FRotator::ZeroRotator, FVector(0.08f, 0.08f, 0.50f), Body, TEXT("DroidLegR"), OutParts);
	if (Kind == EORDroidKind::B1Shield)
	{
		AddPart(Owner, Parent, CubeMesh, FVector(16, -22, -8), FRotator::ZeroRotator, FVector(0.06f, 0.28f, 0.42f), FLinearColor(0.4f, 0.42f, 0.45f), TEXT("ShieldPlate"), OutParts);
	}
	AddPart(Owner, Parent, CubeMesh, FVector(22, 16, -10), FRotator::ZeroRotator, FVector(0.42f, 0.06f, 0.08f), FLinearColor(0.15f, 0.15f, 0.16f), TEXT("Blaster"), OutParts);
}

void UORVisuals::BuildBossBody(AActor* Owner, USceneComponent* Parent, EORBossId Boss, TArray<TObjectPtr<UStaticMeshComponent>>& OutParts)
{
	ClearParts(OutParts);
	UStaticMesh* CubeMesh = Cube();
	UStaticMesh* Cyl = Cylinder();
	UStaticMesh* Sph = Sphere();
	if (Boss == EORBossId::Grievous)
	{
		const FLinearColor Bone(0.72f, 0.70f, 0.64f);
		const FLinearColor Cloak(0.08f, 0.07f, 0.07f);
		AddPart(Owner, Parent, Cyl, FVector(0, 0, -10), FRotator::ZeroRotator, FVector(0.38f, 0.28f, 0.95f), Bone, TEXT("GrievousTorso"), OutParts);
		AddPart(Owner, Parent, Sph, FVector(4, 0, 48), FRotator::ZeroRotator, FVector(0.28f, 0.22f, 0.26f), Bone, TEXT("GrievousHead"), OutParts);
		AddPart(Owner, Parent, CubeMesh, FVector(14, 0, 46), FRotator::ZeroRotator, FVector(0.08f, 0.16f, 0.06f), FLinearColor(0.85f, 0.75f, 0.2f), TEXT("GrievousEyes"), OutParts, 2.f);
		AddPart(Owner, Parent, Cyl, FVector(0, -28, 8), FRotator(0.f, 0.f, 25.f), FVector(0.10f, 0.10f, 0.70f), Bone, TEXT("ArmUL"), OutParts);
		AddPart(Owner, Parent, Cyl, FVector(0, 28, 8), FRotator(0.f, 0.f, -25.f), FVector(0.10f, 0.10f, 0.70f), Bone, TEXT("ArmUR"), OutParts);
		AddPart(Owner, Parent, Cyl, FVector(0, -26, -28), FRotator(0.f, 0.f, 18.f), FVector(0.09f, 0.09f, 0.62f), Bone, TEXT("ArmLL"), OutParts);
		AddPart(Owner, Parent, Cyl, FVector(0, 26, -28), FRotator(0.f, 0.f, -18.f), FVector(0.09f, 0.09f, 0.62f), Bone, TEXT("ArmLR"), OutParts);
		AddPart(Owner, Parent, Cyl, FVector(-4, -14, -78), FRotator::ZeroRotator, FVector(0.10f, 0.10f, 0.62f), Bone, TEXT("GLegL"), OutParts);
		AddPart(Owner, Parent, Cyl, FVector(-4, 14, -78), FRotator::ZeroRotator, FVector(0.10f, 0.10f, 0.62f), Bone, TEXT("GLegR"), OutParts);
		AddPart(Owner, Parent, CubeMesh, FVector(-18, 0, -8), FRotator(10.f, 0.f, 0.f), FVector(0.08f, 0.62f, 1.05f), Cloak, TEXT("GCape"), OutParts);
		return;
	}
	const bool bDooku = Boss == EORBossId::Dooku;
	const FLinearColor Robe = bDooku ? FLinearColor(0.08f, 0.06f, 0.07f) : FLinearColor(0.12f, 0.05f, 0.08f);
	const FLinearColor Skin(0.70f, 0.58f, 0.50f);
	AddPart(Owner, Parent, Cyl, FVector(0, 0, -26), FRotator::ZeroRotator, FVector(0.40f, 0.30f, 0.88f), Robe, TEXT("BossTorso"), OutParts);
	AddPart(Owner, Parent, Sph, FVector(0, 0, 30), FRotator::ZeroRotator, FVector(0.26f, 0.24f, 0.28f), Skin, TEXT("BossHead"), OutParts);
	if (bDooku)
	{
		AddPart(Owner, Parent, Sph, FVector(-2, 0, 40), FRotator::ZeroRotator, FVector(0.26f, 0.24f, 0.12f), FLinearColor(0.55f, 0.55f, 0.58f), TEXT("DookuHair"), OutParts);
		AddPart(Owner, Parent, CubeMesh, FVector(8, 0, 18), FRotator::ZeroRotator, FVector(0.08f, 0.14f, 0.10f), FLinearColor(0.45f, 0.45f, 0.48f), TEXT("DookuBeard"), OutParts);
	}
	else
	{
		AddPart(Owner, Parent, Sph, FVector(-4, 0, 38), FRotator::ZeroRotator, FVector(0.28f, 0.22f, 0.22f), FLinearColor(0.55f, 0.52f, 0.42f), TEXT("VentressHead"), OutParts);
	}
	AddPart(Owner, Parent, Cyl, FVector(0, -20, -10), FRotator::ZeroRotator, FVector(0.11f, 0.11f, 0.52f), Robe, TEXT("BossArmL"), OutParts);
	AddPart(Owner, Parent, Cyl, FVector(0, 20, -10), FRotator::ZeroRotator, FVector(0.11f, 0.11f, 0.52f), Robe, TEXT("BossArmR"), OutParts);
	AddPart(Owner, Parent, Cyl, FVector(0, -11, -78), FRotator::ZeroRotator, FVector(0.12f, 0.12f, 0.52f), Robe, TEXT("BossLegL"), OutParts);
	AddPart(Owner, Parent, Cyl, FVector(0, 11, -78), FRotator::ZeroRotator, FVector(0.12f, 0.12f, 0.52f), Robe, TEXT("BossLegR"), OutParts);
}

void UORVisuals::BuildSaber(AActor* Owner, USceneComponent* Parent, const FLinearColor& Color, TObjectPtr<UStaticMeshComponent>& OutHilt, TObjectPtr<UStaticMeshComponent>& OutBlade, TObjectPtr<UStaticMeshComponent>& OutGlow)
{
	OutHilt = AttachMesh(Owner, Parent, Cylinder(), FVector(0, 0, 0), FRotator::ZeroRotator, FVector(0.045f, 0.045f, 0.22f), FLinearColor(0.35f, 0.36f, 0.38f), TEXT("SaberHilt"));
	OutBlade = AttachMesh(Owner, Parent, Cylinder(), FVector(0, 0, 62), FRotator::ZeroRotator, FVector(0.035f, 0.035f, 1.05f), Color, TEXT("SaberBlade"), 18.f);
	OutGlow = AttachMesh(Owner, Parent, Cylinder(), FVector(0, 0, 62), FRotator::ZeroRotator, FVector(0.07f, 0.07f, 1.08f), Color, TEXT("SaberGlow"), 8.f);
	if (UMaterialInterface* BladeMat = LoadMat(TEXT("/Game/Materials/M_SaberBlade.M_SaberBlade")))
	{
		if (OutBlade)
		{
			if (UMaterialInstanceDynamic* MID = MakeMID(OutBlade, BladeMat, Color, 18.f))
			{
				OutBlade->SetMaterial(0, MID);
			}
		}
		if (OutGlow)
		{
			if (UMaterialInstanceDynamic* MID = MakeMID(OutGlow, BladeMat, Color, 6.f))
			{
				OutGlow->SetMaterial(0, MID);
			}
		}
	}
}
