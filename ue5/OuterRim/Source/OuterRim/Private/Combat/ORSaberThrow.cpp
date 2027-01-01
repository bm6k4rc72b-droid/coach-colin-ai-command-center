#include "Combat/ORSaberThrow.h"
#include "Player/ORJediCharacter.h"
#include "Core/ORDamageable.h"
#include "Core/ORVisuals.h"
#include "FX/ORVFX.h"
#include "Components/SphereComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Kismet/GameplayStatics.h"

AORSaberThrow::AORSaberThrow()
{
	PrimaryActorTick.bCanEverTick = true;
	Collision = CreateDefaultSubobject<USphereComponent>(TEXT("Collision"));
	Collision->InitSphereRadius(28.f);
	Collision->SetCollisionEnabled(ECollisionEnabled::QueryOnly);
	Collision->SetCollisionResponseToAllChannels(ECR_Overlap);
	RootComponent = Collision;

	Blade = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Blade"));
	Blade->SetupAttachment(RootComponent);
	Blade->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	Blade->SetRelativeScale3D(FVector(0.04f, 0.04f, 1.05f));
}

void AORSaberThrow::BeginPlay()
{
	Super::BeginPlay();
	if (UStaticMesh* Cyl = UORVisuals::Cylinder())
	{
		Blade->SetStaticMesh(Cyl);
	}
}

void AORSaberThrow::Launch(AORJediCharacter* InOwner, const FVector& Direction, const FLinearColor& Color)
{
	Jedi = InOwner;
	FlyDir = Direction.GetSafeNormal();
	SetActorRotation(FlyDir.Rotation());
	if (UMaterialInstanceDynamic* MID = UORVisuals::Tint(Blade, Color, 18.f))
	{
		Blade->SetMaterial(0, MID);
	}
}

void AORSaberThrow::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	Age += DeltaSeconds;
	AddActorLocalRotation(FRotator(0.f, 720.f * DeltaSeconds, 0.f));

	AORJediCharacter* OwnerJedi = Jedi.Get();
	if (!OwnerJedi)
	{
		Destroy();
		return;
	}

	if (!bReturning)
	{
		SetActorLocation(GetActorLocation() + FlyDir * 2700.f * DeltaSeconds);
		if (Age > 0.85f)
		{
			bReturning = true;
			HitActors.Reset();
		}
	}
	else
	{
		const FVector ToHand = OwnerJedi->GetActorLocation() + FVector(0, 0, 40) - GetActorLocation();
		if (ToHand.Size() < 90.f || Age > 5.f)
		{
			OwnerJedi->NotifySaberReturned();
			Destroy();
			return;
		}
		SetActorLocation(GetActorLocation() + ToHand.GetSafeNormal() * 3200.f * DeltaSeconds);
	}

	TArray<AActor*> Nearby;
	UGameplayStatics::GetAllActorsWithInterface(GetWorld(), UORDamageable::StaticClass(), Nearby);
	for (AActor* Actor : Nearby)
	{
		if (!Actor || HitActors.Contains(Actor) || Actor == OwnerJedi)
		{
			continue;
		}
		if (FVector::Dist(Actor->GetActorLocation(), GetActorLocation()) < 140.f)
		{
			if (IORDamageable* Dmg = Cast<IORDamageable>(Actor))
			{
				if (Dmg->GetORTeam() != EORTeam::Republic && Dmg->IsORAlive())
				{
					FORHitInfo Info;
					Info.Amount = 28.f;
					Info.bSaber = true;
					Info.bHeavy = true;
					Info.Direction = FlyDir;
					Dmg->ApplyORDamage(Info, OwnerJedi);
					HitActors.Add(Actor);
					UORVFX::Burst(GetWorld(), Actor->GetActorLocation(), FLinearColor(0.3f, 0.7f, 1.f), 1.f);
				}
			}
		}
	}
}
