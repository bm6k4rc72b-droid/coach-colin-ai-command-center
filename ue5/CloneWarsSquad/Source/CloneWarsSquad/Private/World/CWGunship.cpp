#include "World/CWGunship.h"
#include "Core/CWVisuals.h"
#include "Core/CWGameState.h"
#include "Components/StaticMeshComponent.h"
#include "Components/SpotLightComponent.h"
#include "Kismet/GameplayStatics.h"

ACWGunship::ACWGunship()
{
	PrimaryActorTick.bCanEverTick = true;
	Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	RootComponent = Root;

	Hull = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Hull"));
	Hull->SetupAttachment(Root);
	Hull->SetCollisionEnabled(ECollisionEnabled::QueryOnly);

	WingL = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("WingL"));
	WingL->SetupAttachment(Root);
	WingL->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	WingR = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("WingR"));
	WingR->SetupAttachment(Root);
	WingR->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	Searchlight = CreateDefaultSubobject<USpotLightComponent>(TEXT("Searchlight"));
	Searchlight->SetupAttachment(Root);
	Searchlight->SetRelativeRotation(FRotator(-75.f, 0.f, 0.f));
	Searchlight->SetIntensity(18000.f);
	Searchlight->SetOuterConeAngle(18.f);
	Searchlight->SetInnerConeAngle(10.f);
	Searchlight->SetAttenuationRadius(4200.f);
	Searchlight->SetLightColor(FLinearColor(1.f, 0.92f, 0.7f));
	Searchlight->SetCastShadows(false);
}

void ACWGunship::BeginPlay()
{
	Super::BeginPlay();
	if (UStaticMesh* Cube = UCWVisuals::Cube())
	{
		Hull->SetStaticMesh(Cube);
		Hull->SetRelativeScale3D(FVector(6.4f, 1.6f, 0.7f));
		if (UMaterialInstanceDynamic* MID = UCWVisuals::Tint(Hull, FLinearColor(0.42f, 0.38f, 0.28f)))
		{
			Hull->SetMaterial(0, MID);
		}
		WingL->SetStaticMesh(Cube);
		WingL->SetRelativeLocation(FVector(0.f, -280.f, -20.f));
		WingL->SetRelativeScale3D(FVector(1.4f, 3.2f, 0.18f));
		WingR->SetStaticMesh(Cube);
		WingR->SetRelativeLocation(FVector(0.f, 280.f, -20.f));
		WingR->SetRelativeScale3D(FVector(1.4f, 3.2f, 0.18f));
		if (UMaterialInstanceDynamic* MID = UCWVisuals::Tint(WingL, FLinearColor(0.35f, 0.32f, 0.24f)))
		{
			WingL->SetMaterial(0, MID);
			WingR->SetMaterial(0, MID);
		}
	}
	if (Patrol.Num() == 0)
	{
		const FVector Here = GetActorLocation();
		Patrol = {
			Here,
			Here + FVector(4000.f, 1800.f, 200.f),
			Here + FVector(1500.f, -2200.f, 80.f),
			Here + FVector(-2500.f, 800.f, 160.f)
		};
	}
}

void ACWGunship::SetPatrol(const TArray<FVector>& Points)
{
	Patrol = Points;
	PatrolIndex = 0;
}

bool ACWGunship::PlayerInBeam() const
{
	APawn* Player = UGameplayStatics::GetPlayerPawn(GetWorld(), 0);
	if (!Player)
	{
		return false;
	}
	const FVector LightLoc = Searchlight->GetComponentLocation();
	const FVector LightDir = Searchlight->GetForwardVector();
	const FVector ToPlayer = Player->GetActorLocation() - LightLoc;
	const float Dist = ToPlayer.Size();
	if (Dist > 3800.f || Dist < 80.f)
	{
		return false;
	}
	const float Cos = FVector::DotProduct(LightDir, ToPlayer.GetSafeNormal());
	if (Cos < FMath::Cos(FMath::DegreesToRadians(18.f)))
	{
		return false;
	}
	FHitResult Hit;
	FCollisionQueryParams Params(SCENE_QUERY_STAT(GunshipSee), false, this);
	if (GetWorld()->LineTraceSingleByChannel(Hit, LightLoc, Player->GetActorLocation() + FVector(0, 0, 40.f), ECC_Visibility, Params))
	{
		return Hit.GetActor() == Player;
	}
	return true;
}

void ACWGunship::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (Patrol.Num() == 0)
	{
		return;
	}
	const FVector Dest = Patrol[PatrolIndex % Patrol.Num()];
	const FVector Loc = GetActorLocation();
	const FVector Delta = Dest - Loc;
	if (Delta.Size() < 180.f)
	{
		PatrolIndex = (PatrolIndex + 1) % Patrol.Num();
	}
	else
	{
		const FVector Step = Delta.GetSafeNormal() * 900.f * DeltaSeconds;
		SetActorLocation(Loc + Step);
		SetActorRotation(FMath::RInterpTo(GetActorRotation(), Delta.Rotation(), DeltaSeconds, 1.6f));
	}

	ACWGameState* GS = GetWorld()->GetGameState<ACWGameState>();
	if (!GS || GS->Phase == ECWMissionPhase::Loadout)
	{
		return;
	}
	if (PlayerInBeam())
	{
		SpotHold += DeltaSeconds;
		if (SpotHold > 0.7f && !bSpottedPlayer)
		{
			bSpottedPlayer = true;
			GS->RaiseAlarm(ECWAlarm::Combat);
			GS->Caption(TEXT("Gunship has you. Alarm is up."));
			Searchlight->SetLightColor(FLinearColor(1.f, 0.25f, 0.12f));
		}
	}
	else
	{
		SpotHold = FMath::Max(0.f, SpotHold - DeltaSeconds * 0.5f);
	}
}
