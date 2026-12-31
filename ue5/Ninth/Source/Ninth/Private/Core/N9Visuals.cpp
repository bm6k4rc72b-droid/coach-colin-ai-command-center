#include "Core/N9Visuals.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/StaticMeshActor.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Materials/MaterialInterface.h"
#include "Engine/World.h"

static UStaticMesh* LoadShape(const TCHAR* Path)
{
	return LoadObject<UStaticMesh>(nullptr, Path);
}

UStaticMesh* UN9Visuals::Cube() { return LoadShape(TEXT("/Engine/BasicShapes/Cube.Cube")); }
UStaticMesh* UN9Visuals::Cylinder() { return LoadShape(TEXT("/Engine/BasicShapes/Cylinder.Cylinder")); }
UStaticMesh* UN9Visuals::Sphere() { return LoadShape(TEXT("/Engine/BasicShapes/Sphere.Sphere")); }
UStaticMesh* UN9Visuals::Cone() { return LoadShape(TEXT("/Engine/BasicShapes/Cone.Cone")); }
UStaticMesh* UN9Visuals::Plane() { return LoadShape(TEXT("/Engine/BasicShapes/Plane.Plane")); }

UMaterialInstanceDynamic* UN9Visuals::Tint(UObject* Outer, const FLinearColor& Color, float Emissive)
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

UStaticMeshComponent* UN9Visuals::AttachMesh(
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
	if (!Owner || !Parent || !Mesh)
	{
		return nullptr;
	}
	UStaticMeshComponent* Comp = NewObject<UStaticMeshComponent>(Owner, Name);
	Comp->SetupAttachment(Parent);
	Comp->SetStaticMesh(Mesh);
	Comp->SetRelativeLocation(RelLoc);
	Comp->SetRelativeRotation(RelRot);
	Comp->SetRelativeScale3D(RelScale);
	Comp->SetCollisionEnabled(bCollision ? ECollisionEnabled::QueryAndPhysics : ECollisionEnabled::NoCollision);
	Comp->RegisterComponent();
	if (UMaterialInstanceDynamic* MID = Tint(Comp, Color, Emissive))
	{
		Comp->SetMaterial(0, MID);
	}
	return Comp;
}

AActor* UN9Visuals::SpawnProp(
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
	Actor->Tags.Add(FName(TEXT("N9Built")));
	UStaticMeshComponent* SMC = Actor->GetStaticMeshComponent();
	SMC->SetMobility(EComponentMobility::Movable);
	SMC->SetStaticMesh(Mesh);
	Actor->SetActorScale3D(Scale);
	SMC->SetCollisionEnabled(bCollision ? ECollisionEnabled::QueryAndPhysics : ECollisionEnabled::NoCollision);
	if (UMaterialInstanceDynamic* MID = Tint(SMC, Color, Emissive))
	{
		SMC->SetMaterial(0, MID);
	}
	return Actor;
}

void UN9Visuals::BuildPerson(AActor* Owner, USceneComponent* Parent, const FLinearColor& Cloth, TArray<TObjectPtr<UStaticMeshComponent>>& OutParts)
{
	OutParts.Reset();
	const FLinearColor Skin(0.72f, 0.55f, 0.42f);
	const FLinearColor Dark(0.08f, 0.08f, 0.09f);
	OutParts.Add(AttachMesh(Owner, Parent, Cylinder(), FVector(0, 0, -20), FRotator::ZeroRotator, FVector(0.38f, 0.28f, 0.7f), Cloth, TEXT("Torso")));
	OutParts.Add(AttachMesh(Owner, Parent, Sphere(), FVector(0, 0, 62), FRotator::ZeroRotator, FVector(0.28f, 0.28f, 0.28f), Skin, TEXT("Head")));
	OutParts.Add(AttachMesh(Owner, Parent, Cylinder(), FVector(-16, 0, -62), FRotator::ZeroRotator, FVector(0.12f, 0.12f, 0.55f), Dark, TEXT("LegL")));
	OutParts.Add(AttachMesh(Owner, Parent, Cylinder(), FVector(16, 0, -62), FRotator::ZeroRotator, FVector(0.12f, 0.12f, 0.55f), Dark, TEXT("LegR")));
	OutParts.Add(AttachMesh(Owner, Parent, Cylinder(), FVector(-28, 0, 10), FRotator(0, 0, 18), FVector(0.1f, 0.1f, 0.48f), Cloth, TEXT("ArmL")));
	OutParts.Add(AttachMesh(Owner, Parent, Cylinder(), FVector(28, 0, 10), FRotator(0, 0, -18), FVector(0.1f, 0.1f, 0.48f), Cloth, TEXT("ArmR")));
}
