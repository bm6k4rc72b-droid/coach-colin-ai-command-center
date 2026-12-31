#include "Camera/G90CameraPawn.h"
#include "Camera/CameraComponent.h"
#include "GameFramework/SpringArmComponent.h"

AG90CameraPawn::AG90CameraPawn()
{
	PrimaryActorTick.bCanEverTick = true;
	Boom = CreateDefaultSubobject<USpringArmComponent>(TEXT("Boom"));
	SetRootComponent(Boom);
	Boom->TargetArmLength = 0.f;
	Boom->bDoCollisionTest = false;
	Camera = CreateDefaultSubobject<UCameraComponent>(TEXT("Camera"));
	Camera->SetupAttachment(Boom);
	Camera->SetFieldOfView(52.f);
	bUseControllerRotationPitch = false;
	bUseControllerRotationYaw = false;
}

void AG90CameraPawn::SetFocus(const FVector& WorldFocus)
{
	Focus = WorldFocus;
}

void AG90CameraPawn::SetHitCam(bool bHit)
{
	bHitCam = bHit;
}

void AG90CameraPawn::AddShake(float Amount)
{
	Shake = FMath::Max(Shake, Amount);
}

void AG90CameraPawn::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	Shake = FMath::Max(0.f, Shake - DeltaSeconds * 1.6f);
	const FVector Offset = bHitCam ? FVector(-420.f, 180.f, 220.f) : FVector(-1800.f, 0.f, 1450.f);
	FVector Desired = Focus + Offset;
	if (Shake > 0.f)
	{
		Desired += FVector(FMath::FRandRange(-1.f, 1.f), FMath::FRandRange(-1.f, 1.f), FMath::FRandRange(-0.4f, 0.4f)) * Shake * 40.f;
	}
	const FVector Loc = FMath::VInterpTo(GetActorLocation(), Desired, DeltaSeconds, bHitCam ? 6.f : 3.2f);
	SetActorLocation(Loc);
	const FRotator Look = (Focus + FVector(0, 0, 80.f) - Loc).Rotation();
	SetActorRotation(FMath::RInterpTo(GetActorRotation(), Look, DeltaSeconds, 5.f));
}
