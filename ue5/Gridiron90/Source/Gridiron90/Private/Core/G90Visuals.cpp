#include "Core/G90Visuals.h"
#include "Components/StaticMeshComponent.h"
#include "Components/TextRenderComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/StaticMeshActor.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Materials/MaterialInterface.h"
#include "Engine/World.h"

static UStaticMesh* LoadShape(const TCHAR* Path)
{
	return LoadObject<UStaticMesh>(nullptr, Path);
}

UStaticMesh* UG90Visuals::Cube()
{
	return LoadShape(TEXT("/Engine/BasicShapes/Cube.Cube"));
}

UStaticMesh* UG90Visuals::Cylinder()
{
	return LoadShape(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
}

UStaticMesh* UG90Visuals::Sphere()
{
	return LoadShape(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
}

UStaticMesh* UG90Visuals::Cone()
{
	return LoadShape(TEXT("/Engine/BasicShapes/Cone.Cone"));
}

UStaticMesh* UG90Visuals::Plane()
{
	return LoadShape(TEXT("/Engine/BasicShapes/Plane.Plane"));
}

UMaterialInstanceDynamic* UG90Visuals::Tint(UObject* Outer, const FLinearColor& Color, float Emissive)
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

UStaticMeshComponent* UG90Visuals::AttachMesh(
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

AActor* UG90Visuals::SpawnProp(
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
	Actor->Tags.Add(TEXT("G90Built"));
	return Actor;
}

void UG90Visuals::BuildFootballBody(
	AActor* Owner,
	USceneComponent* Parent,
	const FG90TeamInfo& Team,
	const FG90PlayerRec& Rec,
	bool bHomeJersey,
	TArray<TObjectPtr<UStaticMeshComponent>>& OutParts,
	TObjectPtr<UTextRenderComponent>& OutNumber)
{
	const FLinearColor Jersey = bHomeJersey ? Team.Primary : Team.Road;
	const FLinearColor NumColor = bHomeJersey ? Team.Number : Team.RoadNumber;
	const FLinearColor Skin(0.55f + (Rec.Num % 5) * 0.06f, 0.36f + (Rec.Num % 4) * 0.04f, 0.24f);
	const bool bLine = Rec.Pos == TEXT("OT") || Rec.Pos == TEXT("OG") || Rec.Pos == TEXT("C") || Rec.Pos == TEXT("DT") || Rec.Pos == TEXT("DE");
	const float Bulk = bLine ? 1.18f : 1.f;

	OutParts.Add(AttachMesh(Owner, Parent, Cylinder(), FVector(0, 0, -18), FRotator::ZeroRotator, FVector(0.28f * Bulk, 0.22f * Bulk, 0.72f), Team.Pants, TEXT("G90Pants")));
	OutParts.Add(AttachMesh(Owner, Parent, Cube(), FVector(0, 0, 28), FRotator::ZeroRotator, FVector(0.42f * Bulk, 0.28f * Bulk, 0.46f), Jersey, TEXT("G90Jersey")));
	OutParts.Add(AttachMesh(Owner, Parent, Cube(), FVector(0, 0, 50), FRotator::ZeroRotator, FVector(0.58f * Bulk, 0.34f * Bulk, 0.10f), Jersey, TEXT("G90Pads")));
	OutParts.Add(AttachMesh(Owner, Parent, Sphere(), FVector(0, 0, 72), FRotator::ZeroRotator, FVector(0.26f, 0.26f, 0.28f), Skin, TEXT("G90Head")));
	OutParts.Add(AttachMesh(Owner, Parent, Sphere(), FVector(0, 0, 76), FRotator::ZeroRotator, FVector(0.30f, 0.30f, 0.26f), Team.Helmet, TEXT("G90Helm")));
	OutParts.Add(AttachMesh(Owner, Parent, Cube(), FVector(12, 0, 72), FRotator::ZeroRotator, FVector(0.06f, 0.20f, 0.08f), FLinearColor(0.08f, 0.08f, 0.08f), TEXT("G90Mask")));
	OutParts.Add(AttachMesh(Owner, Parent, Cylinder(), FVector(8, 22, 28), FRotator(0, 0, 75), FVector(0.09f, 0.09f, 0.42f), Jersey, TEXT("G90ArmR")));
	OutParts.Add(AttachMesh(Owner, Parent, Cylinder(), FVector(8, -22, 28), FRotator(0, 0, -75), FVector(0.09f, 0.09f, 0.42f), Jersey, TEXT("G90ArmL")));
	OutParts.Add(AttachMesh(Owner, Parent, Cylinder(), FVector(0, 10, -52), FRotator::ZeroRotator, FVector(0.10f, 0.10f, 0.38f), Team.Pants, TEXT("G90LegR")));
	OutParts.Add(AttachMesh(Owner, Parent, Cylinder(), FVector(0, -10, -52), FRotator::ZeroRotator, FVector(0.10f, 0.10f, 0.38f), Team.Pants, TEXT("G90LegL")));
	OutParts.Add(AttachMesh(Owner, Parent, Cylinder(), FVector(0, 10, -78), FRotator::ZeroRotator, FVector(0.11f, 0.11f, 0.16f), Team.Socks, TEXT("G90SockR")));
	OutParts.Add(AttachMesh(Owner, Parent, Cylinder(), FVector(0, -10, -78), FRotator::ZeroRotator, FVector(0.11f, 0.11f, 0.16f), Team.Socks, TEXT("G90SockL")));

	UTextRenderComponent* Num = NewObject<UTextRenderComponent>(Owner, TEXT("G90Number"));
	Num->SetupAttachment(Parent ? Parent : Owner->GetRootComponent());
	Num->SetRelativeLocation(FVector(-16.f, 0.f, 30.f));
	Num->SetRelativeRotation(FRotator(0.f, 180.f, 0.f));
	Num->SetHorizontalAlignment(EHTA_Center);
	Num->SetVerticalAlignment(EVRTA_TextCenter);
	Num->SetWorldSize(28.f);
	Num->SetText(FText::AsNumber(Rec.Num));
	Num->SetTextRenderColor(NumColor.ToFColor(true));
	Num->RegisterComponent();
	OutNumber = Num;
}
