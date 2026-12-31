#include "Core/CWVisuals.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/StaticMeshActor.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Materials/MaterialInterface.h"
#include "Engine/World.h"
#include "UObject/ConstructorHelpers.h"

static UStaticMesh* LoadShape(const TCHAR* Path)
{
	return LoadObject<UStaticMesh>(nullptr, Path);
}

UStaticMesh* UCWVisuals::Cube()
{
	return LoadShape(TEXT("/Engine/BasicShapes/Cube.Cube"));
}

UStaticMesh* UCWVisuals::Cylinder()
{
	return LoadShape(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
}

UStaticMesh* UCWVisuals::Sphere()
{
	return LoadShape(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
}

UStaticMesh* UCWVisuals::Cone()
{
	return LoadShape(TEXT("/Engine/BasicShapes/Cone.Cone"));
}

UStaticMesh* UCWVisuals::Plane()
{
	return LoadShape(TEXT("/Engine/BasicShapes/Plane.Plane"));
}

UMaterialInstanceDynamic* UCWVisuals::Tint(UObject* Outer, const FLinearColor& Color, float Emissive)
{
	UMaterialInterface* Base = LoadObject<UMaterialInterface>(nullptr, TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
	if (!Base)
	{
		return nullptr;
	}
	UMaterialInstanceDynamic* MID = UMaterialInstanceDynamic::Create(Base, Outer);
	if (MID)
	{
		MID->SetVectorParameterValue(TEXT("Color"), Color);
		if (Emissive > 0.f)
		{
			MID->SetScalarParameterValue(TEXT("Emissive"), Emissive);
		}
	}
	return MID;
}

UStaticMeshComponent* UCWVisuals::AttachMesh(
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
	UStaticMeshComponent* Comp = NewObject<UStaticMeshComponent>(Owner, Name);
	Comp->SetStaticMesh(Mesh);
	Comp->SetupAttachment(Parent ? Parent : Owner->GetRootComponent());
	Comp->SetRelativeLocation(RelLoc);
	Comp->SetRelativeRotation(RelRot);
	Comp->SetRelativeScale3D(RelScale);
	Comp->SetCollisionEnabled(bCollision ? ECollisionEnabled::QueryAndPhysics : ECollisionEnabled::NoCollision);
	Comp->SetCastShadow(true);
	Comp->RegisterComponent();
	if (UMaterialInstanceDynamic* MID = Tint(Comp, Color, Emissive))
	{
		Comp->SetMaterial(0, MID);
	}
	return Comp;
}

AActor* UCWVisuals::SpawnProp(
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
	UStaticMeshComponent* SMC = Actor->GetStaticMeshComponent();
	SMC->SetMobility(EComponentMobility::Movable);
	SMC->SetStaticMesh(Mesh);
	SMC->SetWorldScale3D(Scale);
	SMC->SetCollisionEnabled(bCollision ? ECollisionEnabled::QueryAndPhysics : ECollisionEnabled::NoCollision);
	SMC->SetCollisionProfileName(bCollision ? TEXT("BlockAll") : TEXT("NoCollision"));
	if (UMaterialInstanceDynamic* MID = Tint(Actor, Color, Emissive))
	{
		SMC->SetMaterial(0, MID);
	}
	if (!Tag.IsNone())
	{
		Actor->Tags.Add(Tag);
	}
	Actor->Tags.Add(TEXT("CWBuilt"));
	return Actor;
}

void UCWVisuals::BuildJediBody(AActor* Owner, USceneComponent* Parent, TArray<TObjectPtr<UStaticMeshComponent>>& OutParts)
{
	const FLinearColor Robe(0.18f, 0.10f, 0.06f);
	const FLinearColor Tunic(0.28f, 0.18f, 0.10f);
	const FLinearColor Skin(0.72f, 0.52f, 0.38f);
	const FLinearColor Hair(0.08f, 0.05f, 0.03f);
	OutParts.Add(AttachMesh(Owner, Parent, Cylinder(), FVector(0, 0, -20), FRotator::ZeroRotator, FVector(0.42f, 0.32f, 0.95f), Robe, TEXT("JediRobe")));
	OutParts.Add(AttachMesh(Owner, Parent, Cylinder(), FVector(0, 0, 38), FRotator::ZeroRotator, FVector(0.38f, 0.28f, 0.42f), Tunic, TEXT("JediTorso")));
	OutParts.Add(AttachMesh(Owner, Parent, Sphere(), FVector(0, 0, 78), FRotator::ZeroRotator, FVector(0.28f, 0.28f, 0.30f), Skin, TEXT("JediHead")));
	OutParts.Add(AttachMesh(Owner, Parent, Sphere(), FVector(-2, 0, 88), FRotator::ZeroRotator, FVector(0.26f, 0.26f, 0.16f), Hair, TEXT("JediHair")));
	OutParts.Add(AttachMesh(Owner, Parent, Cylinder(), FVector(18, 16, 28), FRotator(0, 0, 70), FVector(0.10f, 0.10f, 0.42f), Tunic, TEXT("JediArmR")));
	OutParts.Add(AttachMesh(Owner, Parent, Cylinder(), FVector(18, -16, 28), FRotator(0, 0, -70), FVector(0.10f, 0.10f, 0.42f), Tunic, TEXT("JediArmL")));
}

void UCWVisuals::BuildCloneBody(AActor* Owner, USceneComponent* Parent, ECWCloneId Id, TArray<TObjectPtr<UStaticMeshComponent>>& OutParts)
{
	const FLinearColor White(0.86f, 0.86f, 0.84f);
	const FLinearColor Black(0.06f, 0.06f, 0.07f);
	const FLinearColor Mark = CWCloneTint(Id);
	OutParts.Add(AttachMesh(Owner, Parent, Cylinder(), FVector(0, 0, -18), FRotator::ZeroRotator, FVector(0.40f, 0.30f, 0.90f), White, TEXT("CloneLegs")));
	OutParts.Add(AttachMesh(Owner, Parent, Cube(), FVector(0, 0, 36), FRotator::ZeroRotator, FVector(0.38f, 0.28f, 0.42f), White, TEXT("CloneChest")));
	OutParts.Add(AttachMesh(Owner, Parent, Cube(), FVector(0, 0, 58), FRotator::ZeroRotator, FVector(0.22f, 0.30f, 0.08f), Mark, TEXT("ClonePauldron")));
	OutParts.Add(AttachMesh(Owner, Parent, Sphere(), FVector(0, 0, 78), FRotator::ZeroRotator, FVector(0.30f, 0.28f, 0.32f), White, TEXT("CloneHelm")));
	OutParts.Add(AttachMesh(Owner, Parent, Cube(), FVector(12, 0, 78), FRotator::ZeroRotator, FVector(0.08f, 0.22f, 0.08f), Black, TEXT("CloneVisor")));
	OutParts.Add(AttachMesh(Owner, Parent, Cube(), FVector(4, 0, 90), FRotator::ZeroRotator, FVector(0.18f, 0.10f, 0.06f), Mark, TEXT("CloneStripe")));
}

void UCWVisuals::BuildDroidBody(AActor* Owner, USceneComponent* Parent, ECWDroidKind Kind, TArray<TObjectPtr<UStaticMeshComponent>>& OutParts)
{
	if (Kind == ECWDroidKind::B2)
	{
		const FLinearColor Grey(0.28f, 0.30f, 0.32f);
		const FLinearColor Dark(0.12f, 0.12f, 0.13f);
		OutParts.Add(AttachMesh(Owner, Parent, Cylinder(), FVector(0, 0, -10), FRotator::ZeroRotator, FVector(0.55f, 0.42f, 1.05f), Grey, TEXT("B2Body")));
		OutParts.Add(AttachMesh(Owner, Parent, Cube(), FVector(0, 0, 62), FRotator::ZeroRotator, FVector(0.42f, 0.38f, 0.28f), Dark, TEXT("B2Head")));
		OutParts.Add(AttachMesh(Owner, Parent, Cube(), FVector(16, 0, 62), FRotator::ZeroRotator, FVector(0.08f, 0.22f, 0.08f), FLinearColor(0.7f, 0.05f, 0.04f), TEXT("B2Eye"), 4.f));
		OutParts.Add(AttachMesh(Owner, Parent, Cylinder(), FVector(10, 28, 30), FRotator(0, 0, 80), FVector(0.16f, 0.16f, 0.55f), Grey, TEXT("B2ArmR")));
		OutParts.Add(AttachMesh(Owner, Parent, Cylinder(), FVector(10, -28, 30), FRotator(0, 0, -80), FVector(0.16f, 0.16f, 0.55f), Grey, TEXT("B2ArmL")));
	}
	else
	{
		const FLinearColor Tan(0.62f, 0.52f, 0.34f);
		const FLinearColor Dark(0.18f, 0.16f, 0.12f);
		OutParts.Add(AttachMesh(Owner, Parent, Cylinder(), FVector(0, 0, -22), FRotator::ZeroRotator, FVector(0.22f, 0.18f, 0.85f), Tan, TEXT("B1Legs")));
		OutParts.Add(AttachMesh(Owner, Parent, Cylinder(), FVector(0, 0, 28), FRotator::ZeroRotator, FVector(0.20f, 0.16f, 0.55f), Tan, TEXT("B1Torso")));
		OutParts.Add(AttachMesh(Owner, Parent, Sphere(), FVector(4, 0, 68), FRotator::ZeroRotator, FVector(0.22f, 0.16f, 0.28f), Tan, TEXT("B1Head")));
		OutParts.Add(AttachMesh(Owner, Parent, Cube(), FVector(12, 0, 70), FRotator::ZeroRotator, FVector(0.06f, 0.14f, 0.05f), FLinearColor(0.75f, 0.08f, 0.05f), TEXT("B1Eye"), 3.f));
		OutParts.Add(AttachMesh(Owner, Parent, Cylinder(), FVector(8, 14, 30), FRotator(0, 0, 75), FVector(0.07f, 0.07f, 0.42f), Dark, TEXT("B1ArmR")));
		OutParts.Add(AttachMesh(Owner, Parent, Cylinder(), FVector(8, -14, 30), FRotator(0, 0, -75), FVector(0.07f, 0.07f, 0.42f), Dark, TEXT("B1ArmL")));
	}
}
