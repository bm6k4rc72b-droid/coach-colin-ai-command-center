#include "World/ORMissionDirector.h"
#include "World/ORWorldBuilder.h"
#include "Core/ORGameState.h"
#include "Core/ORGameInstance.h"
#include "Player/ORJediCharacter.h"
#include "AI/ORDroidCharacter.h"
#include "AI/ORCloneCharacter.h"
#include "AI/ORBossCharacter.h"
#include "Kismet/GameplayStatics.h"
#include "Engine/World.h"

AORMissionDirector::AORMissionDirector()
{
	PrimaryActorTick.bCanEverTick = true;
}

AORJediCharacter* AORMissionDirector::Jedi() const
{
	return Cast<AORJediCharacter>(UGameplayStatics::GetPlayerPawn(GetWorld(), 0));
}

void AORMissionDirector::BeginPlay()
{
	Super::BeginPlay();
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	if (!AORWorldBuilder::LevelLooksBuilt(GetWorld()))
	{
		Builder = GetWorld()->SpawnActor<AORWorldBuilder>(FVector::ZeroVector, FRotator::ZeroRotator, Params);
	}
	SetPhase(EORMissionPhase::Loadout, TEXT("Choose your Jedi"), TEXT("Tab switches Anakin and Obi-Wan. Click to ignite and begin. Droids wait."));
}

void AORMissionDirector::SetPhase(EORMissionPhase NewPhase, const FString& Objective, const FString& Hint)
{
	Phase = NewPhase;
	if (AORGameState* GS = GetWorld()->GetGameState<AORGameState>())
	{
		GS->Phase = NewPhase;
		GS->Objective = Objective;
		GS->Hint = Hint;
		GS->bCombatLive = NewPhase != EORMissionPhase::Loadout;
	}
}

void AORMissionDirector::SpawnAllies()
{
	if (bAlliesSpawned)
	{
		return;
	}
	bAlliesSpawned = true;
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AdjustIfPossibleButAlwaysSpawn;
	const EORCloneId Ids[] = { EORCloneId::Rex, EORCloneId::Cody, EORCloneId::Trooper501, EORCloneId::Trooper212 };
	for (int32 i = 0; i < 4; ++i)
	{
		if (AORCloneCharacter* Clone = GetWorld()->SpawnActor<AORCloneCharacter>(FVector(-5400.f, (i < 2 ? -1.f : 1.f) * (350.f + (i % 2) * 150.f), 120.f), FRotator::ZeroRotator, Params))
		{
			Clone->Configure(Ids[i]);
		}
	}
}

void AORMissionDirector::SpawnGroup(int32 Group)
{
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AdjustIfPossibleButAlwaysSpawn;
	auto Spawn = [&](EORDroidKind Kind, const FVector& Loc)
	{
		if (AORDroidCharacter* D = GetWorld()->SpawnActor<AORDroidCharacter>(Loc, FRotator(0.f, 180.f, 0.f), Params))
		{
			D->Configure(Kind);
		}
	};
	if (Group == 0)
	{
		Spawn(EORDroidKind::B1, FVector(-2800.f, 0.f, 120.f));
		Spawn(EORDroidKind::B1, FVector(-2600.f, 180.f, 120.f));
	}
	else if (Group == 1)
	{
		Spawn(EORDroidKind::Commando, FVector(-800.f, -160.f, 120.f));
		Spawn(EORDroidKind::B1, FVector(-600.f, 160.f, 120.f));
	}
	else if (Group == 2)
	{
		Spawn(EORDroidKind::B1Shield, FVector(1400.f, -180.f, 120.f));
		Spawn(EORDroidKind::B2, FVector(1600.f, 180.f, 120.f));
		Spawn(EORDroidKind::B1Marksman, FVector(1900.f, 0.f, 120.f));
		Spawn(EORDroidKind::Droideka, FVector(2100.f, 80.f, 120.f));
	}
}

void AORMissionDirector::SpawnBoss(EORBossId Boss, const FVector& Location)
{
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	ActiveBoss = GetWorld()->SpawnActor<AORBossCharacter>(Location, FRotator(0.f, 180.f, 0.f), Params);
	if (ActiveBoss)
	{
		ActiveBoss->Configure(Boss);
	}
}

int32 AORMissionDirector::CountLiveDroids() const
{
	TArray<AActor*> Droids;
	UGameplayStatics::GetAllActorsOfClass(GetWorld(), AORDroidCharacter::StaticClass(), Droids);
	int32 N = 0;
	for (AActor* Actor : Droids)
	{
		if (AORDroidCharacter* D = Cast<AORDroidCharacter>(Actor))
		{
			if (D->IsORAlive() && D->GetORTeam() == EORTeam::Separatist)
			{
				++N;
			}
		}
	}
	return N;
}

FString AORMissionDirector::GetBattleName(int32 Index) const
{
	static const TCHAR* Names[] = {
		TEXT("Geonosis"), TEXT("Felucia"), TEXT("Kamino"),
		TEXT("Ringo Vinda"), TEXT("Christophsis sky dock"), TEXT("Cato Neimoidia")
	};
	return (Index >= 0 && Index < 6) ? Names[Index] : TEXT("Unknown");
}

void AORMissionDirector::StartMission()
{
	if (AORJediCharacter* J = Jedi())
	{
		J->NotifyMissionStarted();
	}
	SpawnAllies();
	SetPhase(EORMissionPhase::Ignite, TEXT("Ignite the lightsaber"), TEXT("Z or click. Then break the collapsed crystal tunnel with Force push (Q)."));
}

void AORMissionDirector::StartCampaignBattle(int32 Index)
{
	UORGameInstance* GI = Cast<UORGameInstance>(GetGameInstance());
	const FString Map = FString::Printf(TEXT("/Game/Maps/L_Battle%d"), Index);
	if (GI)
	{
		GI->Checkpoint = 100 + Index;
	}
	UGameplayStatics::OpenLevel(GetWorld(), FName(*FString::Printf(TEXT("L_Battle%d"), Index)));
	(void)Map;
}

void AORMissionDirector::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	AORJediCharacter* J = Jedi();
	if (!J)
	{
		return;
	}
	if (Phase == EORMissionPhase::Loadout)
	{
		if (J->IsCombatEnabled())
		{
			StartMission();
		}
		return;
	}
	const float X = J->GetActorLocation().X;
	if (Phase == EORMissionPhase::Ignite && J->IsSaberOn())
	{
		SpawnGroup(0);
		SetPhase(EORMissionPhase::Tunnel, TEXT("Break the cave-in"), TEXT("Hold Q and release, or cut through the collapsed crystal."));
	}
	if (Phase == EORMissionPhase::Tunnel && X > -4200.f)
	{
		SetPhase(EORMissionPhase::Span, TEXT("Cross the crystal span"), TEXT("The command post is on the far side."));
		Checkpoint = 1;
	}
	if (Phase == EORMissionPhase::Span && X > -1000.f && CountLiveDroids() == 0)
	{
		SpawnGroup(1);
	}
	if (Phase == EORMissionPhase::Span && X > 1200.f)
	{
		SpawnGroup(2);
	}
	if (Phase == EORMissionPhase::Span && X > 2400.f)
	{
		SpawnBoss(EORBossId::Ventress, FVector(3200.f, 0.f, 140.f));
		SetPhase(EORMissionPhase::Ventress, TEXT("Defeat Asajj Ventress"), TEXT("Guard her bolts. Force Rend (Y) breaks her stance."));
	}
	if (Phase == EORMissionPhase::Ventress && ActiveBoss && !ActiveBoss->IsORAlive())
	{
		SetPhase(EORMissionPhase::Gap, TEXT("Leap the broken span"), TEXT("Space, then Space again for a Force jump."));
		ActiveBoss = nullptr;
	}
	if (Phase == EORMissionPhase::Gap && X > 4800.f)
	{
		SetPhase(EORMissionPhase::Court, TEXT("Enter the command-post court"), TEXT("Captain Rex is holding the line."));
	}
	if (Phase == EORMissionPhase::Court && X > 5600.f)
	{
		SpawnBoss(EORBossId::Grievous, FVector(6400.f, 0.f, 150.f));
		SetPhase(EORMissionPhase::Grievous, TEXT("Defeat General Grievous"), TEXT("Four arms, four sabers. Guard, then strike."));
	}
	if (Phase == EORMissionPhase::Grievous && ActiveBoss && !ActiveBoss->IsORAlive())
	{
		SetPhase(EORMissionPhase::Hub, TEXT("Christophsis is quiet"), TEXT("Campaign battles: 1 Geonosis, 2 Felucia, 3 Kamino, 4 Ringo Vinda, 5 sky dock, 6 Cato Neimoidia. Dooku waits on 4."));
		if (UORGameInstance* GI = Cast<UORGameInstance>(GetGameInstance()))
		{
			GI->bStoryDone = true;
			GI->SaveCampaign();
		}
		ActiveBoss = nullptr;
	}
	if (!J->IsORAlive())
	{
		J->RespawnAt(FVector(-5600.f, 0.f, 140.f));
	}
}
