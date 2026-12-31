#include "Combat/CWTurret.h"
#include "Core/CWVisuals.h"
#include "Core/CWGameState.h"
#include "Combat/CWBlasterBolt.h"
#include "Components/SphereComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Kismet/GameplayStatics.h"

ACWTurret::ACWTurret()
{
	PrimaryActorTick.bCanEverTick = true;
	Collision = CreateDefaultSubobject<USphereComponent>(TEXT("Collision"));
	Collision->InitSphereRadius(70.f);
	Collision->SetCollisionProfileName(TEXT("Pawn"));
	RootComponent = Collision;

	BaseMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("BaseMesh"));
	BaseMesh->SetupAttachment(RootComponent);
	BaseMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	BarrelMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("BarrelMesh"));
	BarrelMesh->SetupAttachment(RootComponent);
	BarrelMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
}

void ACWTurret::BeginPlay()
{
	Super::BeginPlay();
	if (UStaticMesh* Cyl = UCWVisuals::Cylinder())
	{
		BaseMesh->SetStaticMesh(Cyl);
		BaseMesh->SetRelativeScale3D(FVector(0.9f, 0.9f, 0.45f));
		if (UMaterialInstanceDynamic* MID = UCWVisuals::Tint(BaseMesh, FLinearColor(0.22f, 0.22f, 0.24f)))
		{
			BaseMesh->SetMaterial(0, MID);
		}
	}
	if (UStaticMesh* Cube = UCWVisuals::Cube())
	{
		BarrelMesh->SetStaticMesh(Cube);
		BarrelMesh->SetRelativeLocation(FVector(50.f, 0.f, 28.f));
		BarrelMesh->SetRelativeScale3D(FVector(0.9f, 0.12f, 0.12f));
		if (UMaterialInstanceDynamic* MID = UCWVisuals::Tint(BarrelMesh, FLinearColor(0.15f, 0.15f, 0.16f)))
		{
			BarrelMesh->SetMaterial(0, MID);
		}
	}
}

FVector ACWTurret::GetCWAimPoint() const
{
	return GetActorLocation() + FVector(0, 0, 40.f);
}

void ACWTurret::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (Health <= 0.f)
	{
		return;
	}
	FireCooldown -= DeltaSeconds;
	ACWGameState* GS = GetWorld()->GetGameState<ACWGameState>();
	if (!GS || GS->Phase == ECWMissionPhase::Loadout)
	{
		return;
	}
	APawn* Player = UGameplayStatics::GetPlayerPawn(GetWorld(), 0);
	if (!Player)
	{
		return;
	}
	const FVector To = Player->GetActorLocation() - GetActorLocation();
	if (To.Size() > 3200.f)
	{
		return;
	}
	FHitResult Hit;
	FCollisionQueryParams Params(SCENE_QUERY_STAT(TurretSee), false, this);
	if (GetWorld()->LineTraceSingleByChannel(Hit, GetCWAimPoint(), Player->GetActorLocation() + FVector(0, 0, 50.f), ECC_Visibility, Params))
	{
		if (Hit.GetActor() != Player)
		{
			return;
		}
	}
	SetActorRotation(FRotator(0.f, To.Rotation().Yaw, 0.f));
	if (GS->Alarm < ECWAlarm::Suspicious && To.Size() < 1800.f)
	{
		GS->RaiseAlarm(ECWAlarm::Suspicious);
	}
	if ((GS->IsCombatHot() || GS->Alarm >= ECWAlarm::Suspicious) && FireCooldown <= 0.f)
	{
		FireCooldown = 0.45f;
		const FVector Dir = (Player->GetActorLocation() + FVector(0, 0, 50.f) - GetCWAimPoint()).GetSafeNormal();
		FActorSpawnParameters SpawnParams;
		SpawnParams.Owner = this;
		SpawnParams.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		if (ACWBlasterBolt* Bolt = GetWorld()->SpawnActor<ACWBlasterBolt>(GetCWAimPoint() + Dir * 80.f, Dir.Rotation(), SpawnParams))
		{
			Bolt->InitBolt(Dir, ECWTeam::Separatist, this, 14.f, 4000.f, FLinearColor(1.f, 0.1f, 0.06f));
		}
		if (GS->Alarm >= ECWAlarm::Suspicious)
		{
			GS->RaiseAlarm(ECWAlarm::Combat);
		}
	}
}

void ACWTurret::ApplyCWDamage(float Amount, AActor* DamageInstigator, const FVector& HitDirection, bool bDeflectedBolt)
{
	Health -= Amount;
	if (ACWGameState* GS = GetWorld()->GetGameState<ACWGameState>())
	{
		GS->RaiseAlarm(ECWAlarm::Combat);
	}
	if (Health <= 0.f)
	{
		SetActorHiddenInGame(true);
		Collision->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		SetLifeSpan(2.f);
	}
}
