#include "Vehicle/N9Vehicle.h"
#include "Vehicle/N9VehicleWheel.h"
#include "Core/N9Visuals.h"
#include "Player/N9Character.h"
#include "ChaosWheeledVehicleMovementComponent.h"
#include "Components/BoxComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "GameFramework/PlayerController.h"

AN9Vehicle::AN9Vehicle()
{
	PrimaryActorTick.bCanEverTick = true;

	FallbackBody = CreateDefaultSubobject<UBoxComponent>(TEXT("FallbackBody"));
	FallbackBody->SetupAttachment(RootComponent);
	FallbackBody->SetBoxExtent(FVector(210.f, 90.f, 50.f));
	FallbackBody->SetCollisionProfileName(TEXT("Vehicle"));
	FallbackBody->SetSimulatePhysics(false);

	ChassisMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("ChassisMesh"));
	ChassisMesh->SetupAttachment(FallbackBody);
	ChassisMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	CabinMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("CabinMesh"));
	CabinMesh->SetupAttachment(FallbackBody);
	CabinMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	if (UChaosWheeledVehicleMovementComponent* Move = Cast<UChaosWheeledVehicleMovementComponent>(GetVehicleMovement()))
	{
		Move->WheelSetups.SetNum(4);
		Move->WheelSetups[0].WheelClass = UN9FrontWheel::StaticClass();
		Move->WheelSetups[0].BoneName = TEXT("Wheel_FL");
		Move->WheelSetups[1].WheelClass = UN9FrontWheel::StaticClass();
		Move->WheelSetups[1].BoneName = TEXT("Wheel_FR");
		Move->WheelSetups[2].WheelClass = UN9RearWheel::StaticClass();
		Move->WheelSetups[2].BoneName = TEXT("Wheel_RL");
		Move->WheelSetups[3].WheelClass = UN9RearWheel::StaticClass();
		Move->WheelSetups[3].BoneName = TEXT("Wheel_RR");
		Move->Mass = 1550.f;
		Move->DragCoefficient = 0.3f;
		Move->ChassisWidth = 180.f;
		Move->ChassisHeight = 140.f;
	}
}

void AN9Vehicle::BeginPlay()
{
	Super::BeginPlay();
	BuildFallbackBody();
	bFallback = !HasChaosMesh();
	if (bFallback)
	{
		if (USkeletalMeshComponent* Skel = GetMesh())
		{
			Skel->SetHiddenInGame(true);
			Skel->SetCollisionEnabled(ECollisionEnabled::NoCollision);
			Skel->SetSimulatePhysics(false);
		}
		FallbackBody->SetCollisionEnabled(ECollisionEnabled::QueryAndPhysics);
		FallbackBody->SetSimulatePhysics(false);
	}
}

bool AN9Vehicle::HasChaosMesh() const
{
	const USkeletalMeshComponent* Skel = GetMesh();
	return Skel && Skel->GetSkeletalMeshAsset();
}

void AN9Vehicle::BuildFallbackBody()
{
	if (UStaticMesh* Cube = UN9Visuals::Cube())
	{
		ChassisMesh->SetStaticMesh(Cube);
		CabinMesh->SetStaticMesh(Cube);
	}
	ChassisMesh->SetRelativeScale3D(FVector(4.2f, 1.8f, 0.55f));
	CabinMesh->SetRelativeLocation(FVector(-20.f, 0.f, 55.f));
	CabinMesh->SetRelativeScale3D(FVector(2.1f, 1.6f, 0.55f));
	if (UMaterialInstanceDynamic* MID = UN9Visuals::Tint(ChassisMesh, FLinearColor(0.15f, 0.16f, 0.18f)))
	{
		ChassisMesh->SetMaterial(0, MID);
	}
	if (UMaterialInstanceDynamic* MID = UN9Visuals::Tint(CabinMesh, FLinearColor(0.08f, 0.1f, 0.12f)))
	{
		CabinMesh->SetMaterial(0, MID);
	}
	const FVector Offsets[4] = { FVector(130, 90, -30), FVector(130, -90, -30), FVector(-130, 90, -30), FVector(-130, -90, -30) };
	for (int32 i = 0; i < 4; ++i)
	{
		UStaticMeshComponent* Wheel = UN9Visuals::AttachMesh(this, FallbackBody, UN9Visuals::Cylinder(), Offsets[i], FRotator(0, 0, 90), FVector(0.34f, 0.34f, 0.18f), FLinearColor(0.05f, 0.05f, 0.05f), *FString::Printf(TEXT("Wheel%d"), i));
		WheelMeshes.Add(Wheel);
	}
}

void AN9Vehicle::SetupKind(EN9VehicleKind InKind, const FLinearColor& Paint)
{
	Kind = InKind;
	bPolice = Kind == EN9VehicleKind::Police;
	switch (Kind)
	{
	case EN9VehicleKind::Hauler: MaxHealth = Health = 150.f; FallbackBody->SetBoxExtent(FVector(250.f, 100.f, 60.f)); break;
	case EN9VehicleKind::Sport: MaxHealth = Health = 95.f; break;
	case EN9VehicleKind::Police: MaxHealth = Health = 150.f; bSiren = true; break;
	case EN9VehicleKind::Moto: MaxHealth = Health = 60.f; FallbackBody->SetBoxExtent(FVector(90.f, 30.f, 40.f)); break;
	case EN9VehicleKind::Box: MaxHealth = Health = 230.f; FallbackBody->SetBoxExtent(FVector(320.f, 110.f, 90.f)); break;
	case EN9VehicleKind::Suv: MaxHealth = Health = 130.f; break;
	case EN9VehicleKind::Taxi: MaxHealth = Health = 110.f; break;
	default: MaxHealth = Health = 100.f; break;
	}
	if (UMaterialInstanceDynamic* MID = UN9Visuals::Tint(ChassisMesh, Paint))
	{
		ChassisMesh->SetMaterial(0, MID);
	}
}

void AN9Vehicle::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (bFallback)
	{
		TickFallback(DeltaSeconds);
	}
	TickDamageSmoke();
	if (bTraffic && !bOccupied)
	{
		const FVector To = TrafficTarget - GetActorLocation();
		const FVector Fwd = GetActorForwardVector();
		const float Steer = FMath::Clamp(FVector::CrossProduct(Fwd, To.GetSafeNormal()).Z * 2.2f, -1.f, 1.f);
		const float Dist = To.Size();
		ApplyDrive(Dist > 400.f ? 0.7f : 0.25f, Steer, Dist < 250.f ? 0.4f : 0.f, false);
	}
}

void AN9Vehicle::TickFallback(float DeltaSeconds)
{
	if (!FallbackBody || Health <= 0.f)
	{
		return;
	}
	const float MaxSpeed = Kind == EN9VehicleKind::Sport ? 2800.f : Kind == EN9VehicleKind::Police ? 2400.f : Kind == EN9VehicleKind::Moto ? 2600.f : 2000.f;
	FallbackSteer = FMath::FInterpTo(FallbackSteer, SteerIn, DeltaSeconds, 6.f);
	const float Accel = Kind == EN9VehicleKind::Sport ? 1800.f : 1200.f;
	if (BrakeIn > 0.1f || bHandbrake)
	{
		FallbackSpeed = FMath::FInterpTo(FallbackSpeed, 0.f, DeltaSeconds, bHandbrake ? 3.5f : 5.f);
	}
	else
	{
		FallbackSpeed = FMath::FInterpTo(FallbackSpeed, ThrottleIn * MaxSpeed, DeltaSeconds, Accel / MaxSpeed);
	}
	const float YawRate = FallbackSteer * FMath::Clamp(FallbackSpeed / 900.f, 0.2f, 1.4f) * (bHandbrake ? 90.f : 55.f);
	AddActorWorldRotation(FRotator(0.f, YawRate * DeltaSeconds, 0.f));
	const FVector Delta = GetActorForwardVector() * FallbackSpeed * DeltaSeconds;
	FHitResult Hit;
	SetActorLocation(GetActorLocation() + Delta, true, &Hit);
	if (Hit.bBlockingHit)
	{
		const float Impact = FMath::Abs(FallbackSpeed);
		if (Impact > 400.f)
		{
			Hurt((Impact - 300.f) * 0.04f);
		}
		FallbackSpeed *= 0.35f;
	}
	ThrottleIn *= 0.85f;
	SteerIn *= 0.7f;
	BrakeIn = 0.f;
	bHandbrake = false;
}

void AN9Vehicle::TickDamageSmoke()
{
	if (Health < MaxHealth * 0.38f)
	{
		SmokeT += GetWorld()->GetDeltaSeconds();
	}
}

void AN9Vehicle::ApplyDrive(float Throttle, float Steer, float Brake, bool bHandbrakeIn)
{
	ThrottleIn = FMath::Clamp(Throttle, -1.f, 1.f);
	SteerIn = FMath::Clamp(Steer, -1.f, 1.f);
	BrakeIn = Brake;
	bHandbrake = bHandbrakeIn;
	if (!bFallback)
	{
		if (UChaosWheeledVehicleMovementComponent* Move = Cast<UChaosWheeledVehicleMovementComponent>(GetVehicleMovement()))
		{
			Move->SetThrottleInput(FMath::Max(0.f, ThrottleIn));
			Move->SetBrakeInput(BrakeIn + (ThrottleIn < 0.f ? -ThrottleIn : 0.f));
			Move->SetSteeringInput(SteerIn);
			Move->SetHandbrakeInput(bHandbrake);
		}
	}
}

void AN9Vehicle::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);
}

void AN9Vehicle::Enter(AN9Character* Who)
{
	Driver = Who;
	bOccupied = true;
	bTraffic = false;
}

void AN9Vehicle::Exit()
{
	Driver = nullptr;
	bOccupied = false;
	ApplyDrive(0.f, 0.f, 1.f, true);
}

float AN9Vehicle::GetSpeedCms() const
{
	if (bFallback)
	{
		return FMath::Abs(FallbackSpeed);
	}
	return GetVelocity().Size();
}

void AN9Vehicle::Hurt(float Amount)
{
	Health = FMath::Max(0.f, Health - Amount);
	if (Health <= 0.f)
	{
		FallbackSpeed = 0.f;
		bSiren = false;
	}
}

void AN9Vehicle::Repair()
{
	Health = MaxHealth;
}
