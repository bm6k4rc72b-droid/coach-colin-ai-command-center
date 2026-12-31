#include "World/CWHackTerminal.h"
#include "Core/CWVisuals.h"
#include "Core/CWGameState.h"
#include "Squad/CWCloneCharacter.h"
#include "Components/BoxComponent.h"
#include "Components/StaticMeshComponent.h"

ACWHackTerminal::ACWHackTerminal()
{
	PrimaryActorTick.bCanEverTick = false;
	Collision = CreateDefaultSubobject<UBoxComponent>(TEXT("Collision"));
	Collision->InitBoxExtent(FVector(50.f, 40.f, 70.f));
	Collision->SetCollisionProfileName(TEXT("BlockAll"));
	RootComponent = Collision;

	Console = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Console"));
	Console->SetupAttachment(RootComponent);
	Console->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	Screen = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Screen"));
	Screen->SetupAttachment(RootComponent);
	Screen->SetCollisionEnabled(ECollisionEnabled::NoCollision);
}

void ACWHackTerminal::BeginPlay()
{
	Super::BeginPlay();
	Tags.Add(TEXT("CWTerminal"));
	if (UStaticMesh* Cube = UCWVisuals::Cube())
	{
		Console->SetStaticMesh(Cube);
		Console->SetRelativeScale3D(FVector(0.7f, 0.5f, 1.1f));
		if (UMaterialInstanceDynamic* MID = UCWVisuals::Tint(Console, FLinearColor(0.12f, 0.13f, 0.14f)))
		{
			Console->SetMaterial(0, MID);
		}
		Screen->SetStaticMesh(Cube);
		Screen->SetRelativeLocation(FVector(28.f, 0.f, 30.f));
		Screen->SetRelativeScale3D(FVector(0.08f, 0.42f, 0.32f));
		if (UMaterialInstanceDynamic* MID = UCWVisuals::Tint(Screen, FLinearColor(0.15f, 0.55f, 0.95f), 8.f))
		{
			Screen->SetMaterial(0, MID);
		}
	}
}

void ACWHackTerminal::SetProgress(float Value)
{
	Progress = FMath::Clamp(Value, 0.f, 1.f);
}

void ACWHackTerminal::CompleteHack(ACWCloneCharacter* Hacker)
{
	if (bHacked)
	{
		return;
	}
	bHacked = true;
	Progress = 1.f;
	if (UMaterialInstanceDynamic* MID = UCWVisuals::Tint(Screen, FLinearColor(0.2f, 0.95f, 0.35f), 10.f))
	{
		Screen->SetMaterial(0, MID);
	}
	if (ACWGameState* GS = GetWorld()->GetGameState<ACWGameState>())
	{
		GS->bArrayDisabled = true;
		GS->Path = ECWMissionPath::QuietHack;
		GS->Caption(Hacker
			? FString::Printf(TEXT("%s: array is down. Stay quiet."), *Hacker->GetDisplayName())
			: TEXT("Array disabled."));
	}
}

bool ACWHackTerminal::TryPlayerHack(APawn* Player)
{
	if (!Player || bHacked)
	{
		return bHacked;
	}
	if (FVector::Dist(Player->GetActorLocation(), GetActorLocation()) > 240.f)
	{
		return false;
	}
	Progress += 0.18f;
	if (Progress >= 1.f)
	{
		CompleteHack(nullptr);
		return true;
	}
	if (ACWGameState* GS = GetWorld()->GetGameState<ACWGameState>())
	{
		GS->Caption(FString::Printf(TEXT("Slicing... %d%%"), FMath::RoundToInt(Progress * 100.f)));
	}
	return false;
}
