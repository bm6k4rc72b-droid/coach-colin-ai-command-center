#include "World/CWDroidTower.h"
#include "Core/CWVisuals.h"
#include "Core/CWGameState.h"
#include "FX/CWExplosionShake.h"
#include "Components/BoxComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/PointLightComponent.h"
#include "GeometryCollection/GeometryCollectionComponent.h"
#include "Kismet/GameplayStatics.h"
#include "NiagaraFunctionLibrary.h"
#include "NiagaraSystem.h"
#include "Engine/StaticMeshActor.h"
#include "Camera/PlayerCameraManager.h"

ACWDroidTower::ACWDroidTower()
{
	PrimaryActorTick.bCanEverTick = true;
	Collision = CreateDefaultSubobject<UBoxComponent>(TEXT("Collision"));
	Collision->InitBoxExtent(FVector(280.f, 280.f, 900.f));
	Collision->SetCollisionProfileName(TEXT("BlockAll"));
	RootComponent = Collision;

	IntactMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("IntactMesh"));
	IntactMesh->SetupAttachment(RootComponent);
	IntactMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	Fracture = CreateDefaultSubobject<UGeometryCollectionComponent>(TEXT("Fracture"));
	Fracture->SetupAttachment(RootComponent);
	Fracture->SetVisibility(false);
	Fracture->SetSimulatePhysics(false);

	FireLight = CreateDefaultSubobject<UPointLightComponent>(TEXT("FireLight"));
	FireLight->SetupAttachment(RootComponent);
	FireLight->SetRelativeLocation(FVector(0, 0, 700.f));
	FireLight->SetIntensity(0.f);
	FireLight->SetLightColor(FLinearColor(1.f, 0.4f, 0.08f));
	FireLight->SetAttenuationRadius(2400.f);
	FireLight->SetCastShadows(false);
}

void ACWDroidTower::BeginPlay()
{
	Super::BeginPlay();
	Tags.Add(TEXT("CWTower"));
	if (UStaticMesh* Cyl = UCWVisuals::Cylinder())
	{
		IntactMesh->SetStaticMesh(Cyl);
		IntactMesh->SetRelativeScale3D(FVector(4.6f, 4.6f, 16.f));
		IntactMesh->SetRelativeLocation(FVector(0, 0, 0));
		if (UMaterialInstanceDynamic* MID = UCWVisuals::Tint(IntactMesh, FLinearColor(0.28f, 0.24f, 0.20f)))
		{
			IntactMesh->SetMaterial(0, MID);
		}
	}
	const FLinearColor Plate(0.32f, 0.27f, 0.22f);
	for (int32 i = 0; i < 6; ++i)
	{
		const float Z = -600.f + i * 260.f;
		UStaticMeshComponent* Ring = UCWVisuals::AttachMesh(
			this, RootComponent, UCWVisuals::Cylinder(),
			FVector(0, 0, Z), FRotator::ZeroRotator, FVector(5.1f, 5.1f, 0.35f),
			Plate, *FString::Printf(TEXT("Ring%d"), i));
		Pieces.Add(Ring);
	}
}

FVector ACWDroidTower::GetCWAimPoint() const
{
	return GetActorLocation() + FVector(0, 0, 400.f);
}

void ACWDroidTower::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (bCollapsed)
	{
		CollapseAge += DeltaSeconds;
		FireLight->SetIntensity(FMath::Max(0.f, 22000.f - CollapseAge * 4000.f));
	}
}

void ACWDroidTower::ApplyCWDamage(float Amount, AActor* DamageInstigator, const FVector& HitDirection, bool bDeflectedBolt)
{
	ApplyBreachDamage(Amount, DamageInstigator);
}

void ACWDroidTower::ApplyBreachDamage(float Amount, AActor* DamageInstigator)
{
	if (bCollapsed)
	{
		return;
	}
	Health -= Amount;
	if (Health <= 0.f)
	{
		Collapse();
	}
}

void ACWDroidTower::SpawnDebris()
{
	UWorld* World = GetWorld();
	const FVector Origin = GetActorLocation();
	for (int32 i = 0; i < 14; ++i)
	{
		const FVector Loc = Origin + FVector(FMath::FRandRange(-220.f, 220.f), FMath::FRandRange(-220.f, 220.f), FMath::FRandRange(-200.f, 900.f));
		AActor* Chunk = UCWVisuals::SpawnProp(
			World, UCWVisuals::Cube(), Loc,
			FRotator(FMath::FRandRange(0.f, 80.f), FMath::FRandRange(0.f, 180.f), 0.f),
			FVector(FMath::FRandRange(0.6f, 1.8f), FMath::FRandRange(0.5f, 1.4f), FMath::FRandRange(0.4f, 1.2f)),
			FLinearColor(0.26f, 0.22f, 0.18f), TEXT("CWDebris"), true);
		if (AStaticMeshActor* SMA = Cast<AStaticMeshActor>(Chunk))
		{
			UStaticMeshComponent* SMC = SMA->GetStaticMeshComponent();
			SMC->SetMobility(EComponentMobility::Movable);
			SMC->SetSimulatePhysics(true);
			SMC->SetCollisionProfileName(TEXT("PhysicsActor"));
			SMC->AddImpulse(FVector(FMath::FRandRange(-400.f, 400.f), FMath::FRandRange(-400.f, 400.f), FMath::FRandRange(200.f, 900.f)), NAME_None, true);
			SMA->SetLifeSpan(12.f);
		}
	}
}

void ACWDroidTower::PlayCollapseFX()
{
	if (UNiagaraSystem* Explosion = LoadObject<UNiagaraSystem>(nullptr, TEXT("/Niagara/DefaultAssets/Templates/Systems/RadialBurst.RadialBurst")))
	{
		UNiagaraFunctionLibrary::SpawnSystemAtLocation(GetWorld(), Explosion, GetActorLocation() + FVector(0, 0, 400.f));
	}
	UGameplayStatics::PlayWorldCameraShake(GetWorld(), UCWExplosionShake::StaticClass(), GetActorLocation(), 0.f, 4500.f, 1.f);
	UGameplayStatics::SetGlobalTimeDilation(GetWorld(), 0.28f);
	FTimerHandle Handle;
	TWeakObjectPtr<UWorld> WorldPtr = GetWorld();
	GetWorldTimerManager().SetTimer(Handle, [WorldPtr]()
	{
		if (UWorld* World = WorldPtr.Get())
		{
			UGameplayStatics::SetGlobalTimeDilation(World, 1.f);
		}
	}, 0.18f, false);
}

void ACWDroidTower::Collapse()
{
	if (bCollapsed)
	{
		return;
	}
	bCollapsed = true;
	Health = 0.f;
	IntactMesh->SetHiddenInGame(true);
	Collision->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	for (UStaticMeshComponent* Piece : Pieces)
	{
		if (Piece)
		{
			Piece->SetHiddenInGame(true);
		}
	}
	if (Fracture && Fracture->GetRestCollection())
	{
		Fracture->SetVisibility(true);
		Fracture->SetSimulatePhysics(true);
	}
	else
	{
		SpawnDebris();
	}
	FireLight->SetIntensity(22000.f);
	PlayCollapseFX();
	if (ACWGameState* GS = GetWorld()->GetGameState<ACWGameState>())
	{
		GS->bTowerDown = true;
		GS->Path = ECWMissionPath::LoudBreach;
		GS->RaiseAlarm(ECWAlarm::Lockdown);
		GS->Caption(TEXT("Tower is coming down!"));
	}
}
