#include "World/CWMissionDirector.h"
#include "World/CWWorldBuilder.h"
#include "World/CWDroidTower.h"
#include "World/CWHackTerminal.h"
#include "Squad/CWCloneCharacter.h"
#include "Squad/CWSquadAIController.h"
#include "AI/CWDroidCharacter.h"
#include "Player/CWJediCharacter.h"
#include "Core/CWGameState.h"
#include "Core/CWGameInstance.h"
#include "CloneWarsSquad.h"
#include "Kismet/GameplayStatics.h"

ACWMissionDirector::ACWMissionDirector()
{
	PrimaryActorTick.bCanEverTick = true;
}

void ACWMissionDirector::BeginPlay()
{
	Super::BeginPlay();
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	Builder = GetWorld()->SpawnActor<ACWWorldBuilder>(FVector::ZeroVector, FRotator::ZeroRotator, Params);
	if (Builder)
	{
		Builder->BuildIfNeeded();
	}

	if (ACWGameState* GS = GetWorld()->GetGameState<ACWGameState>())
	{
		GS->Phase = ECWMissionPhase::Loadout;
		GS->SetObjective(TEXT("Pick your kit"), TEXT("Jedi robes or clone armour. The droids have not seen you yet."), Builder ? Builder->PlayerSpawn : FVector::ZeroVector);
		GS->Caption(TEXT("Choose a kit, then deploy. You will not start under fire."));
	}

	if (ACWJediCharacter* Jedi = Cast<ACWJediCharacter>(UGameplayStatics::GetPlayerPawn(GetWorld(), 0)))
	{
		if (Builder)
		{
			Jedi->SetActorLocation(Builder->PlayerSpawn);
		}
	}
}

TArray<ACWCloneCharacter*> ACWMissionDirector::GetSquad() const
{
	TArray<ACWCloneCharacter*> Out;
	for (ACWCloneCharacter* C : Squad)
	{
		if (C)
		{
			Out.Add(C);
		}
	}
	return Out;
}

void ACWMissionDirector::ConfirmLoadout(ECWPlayerKit Kit)
{
	if (bMissionLive)
	{
		return;
	}
	UCWGameInstance* GI = GetGameInstance<UCWGameInstance>();
	if (GI)
	{
		GI->SelectedKit = Kit;
	}
	if (ACWJediCharacter* Jedi = Cast<ACWJediCharacter>(UGameplayStatics::GetPlayerPawn(GetWorld(), 0)))
	{
		Jedi->ApplyKit(Kit);
		Jedi->NotifyMissionStarted();
		if (Builder)
		{
			Jedi->SetActorLocation(Builder->PlayerSpawn);
		}
	}
	SpawnSquad();
	SpawnDroids();
	bMissionLive = true;
	if (ACWGameState* GS = GetWorld()->GetGameState<ACWGameState>())
	{
		GS->Phase = ECWMissionPhase::Infiltrate;
		GS->SetObjective(
			TEXT("Disable the assembly array"),
			TEXT("Breach the droid tower, or send Echo to hack the foundry console."),
			Builder ? Builder->TowerLocation : FVector::ZeroVector);
		GS->Caption(TEXT("Rex: On your lead, General. Two ways in."));
	}
}

void ACWMissionDirector::SpawnSquad()
{
	UCWGameInstance* GI = GetGameInstance<UCWGameInstance>();
	const FVector Origin = Builder ? Builder->PlayerSpawn : FVector::ZeroVector;
	const ECWCloneId Ids[4] = { ECWCloneId::Rex, ECWCloneId::Cody, ECWCloneId::Echo, ECWCloneId::Fives };
	const FVector Offsets[4] = {
		FVector(-180.f, -160.f, 0.f),
		FVector(-180.f, 160.f, 0.f),
		FVector(-320.f, -240.f, 0.f),
		FVector(-320.f, 240.f, 0.f)
	};
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AdjustIfPossibleButAlwaysSpawn;
	Squad.Reset();
	for (int32 i = 0; i < 4; ++i)
	{
		if (ACWCloneCharacter* Clone = GetWorld()->SpawnActor<ACWCloneCharacter>(Origin + Offsets[i], FRotator::ZeroRotator, Params))
		{
			Clone->Configure(Ids[i], GI ? GI->GetMind(Ids[i]) : CWDefaultMind(Ids[i]));
			Squad.Add(Clone);
		}
	}
}

void ACWMissionDirector::SpawnDroids()
{
	const FVector Tower = Builder ? Builder->TowerLocation : FVector(2800.f, 0.f, 100.f);
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AdjustIfPossibleButAlwaysSpawn;

	auto SpawnDroid = [&](ECWDroidKind Kind, const FVector& Loc)
	{
		if (ACWDroidCharacter* D = GetWorld()->SpawnActor<ACWDroidCharacter>(Loc, FRotator(0.f, 180.f, 0.f), Params))
		{
			D->Configure(Kind);
		}
	};

	for (int32 i = 0; i < 10; ++i)
	{
		const float Ang = i * 36.f;
		const FVector Loc = Tower + FVector(FMath::Cos(FMath::DegreesToRadians(Ang)) * 900.f, FMath::Sin(FMath::DegreesToRadians(Ang)) * 900.f, -780.f);
		SpawnDroid(ECWDroidKind::B1, Loc);
	}
	SpawnDroid(ECWDroidKind::B2, Tower + FVector(-400.f, 200.f, -760.f));
	SpawnDroid(ECWDroidKind::B2, Tower + FVector(-200.f, -350.f, -760.f));
	SpawnDroid(ECWDroidKind::B1, (Builder ? Builder->FoundryLocation : Tower) + FVector(200.f, 100.f, 40.f));
	SpawnDroid(ECWDroidKind::B1, (Builder ? Builder->FoundryLocation : Tower) + FVector(-150.f, 250.f, 40.f));
}

ACWCloneCharacter* ACWMissionDirector::BestFor(ECWOrder Order) const
{
	ACWCloneCharacter* Best = nullptr;
	float BestScore = -1.e9f;
	for (ACWCloneCharacter* C : Squad)
	{
		if (!C || C->bDown)
		{
			continue;
		}
		float Score = C->Mind.Trust * 0.1f;
		switch (Order)
		{
		case ECWOrder::Hack: Score += C->Mind.Hack; break;
		case ECWOrder::Breach: Score += C->Mind.Demo; break;
		case ECWOrder::Flank: Score += C->Mind.Nerve; break;
		case ECWOrder::Suppress: Score += C->Mind.Aim; break;
		default: Score += 10.f; break;
		}
		if (Score > BestScore)
		{
			BestScore = Score;
			Best = C;
		}
	}
	return Best;
}

void ACWMissionDirector::ApplyOrderTo(ACWCloneCharacter* Clone, ECWOrder Order)
{
	if (!Clone)
	{
		return;
	}
	ACWSquadAIController* AI = Cast<ACWSquadAIController>(Clone->GetController());
	if (!AI)
	{
		return;
	}

	const float Risk = (Order == ECWOrder::Breach) ? 18.f : (Order == ECWOrder::Flank ? 10.f : 0.f);
	const float Need = 22.f + Risk - Clone->Mind.Nerve * 0.08f;
	if (Clone->Mind.Trust < Need && (Order == ECWOrder::Breach || Order == ECWOrder::Flank))
	{
		if (Clone->CurrentOrder == Order)
		{
			Clone->Mind.AdjustTrust(-0.8f);
		}
		else
		{
			Clone->CurrentOrder = Order;
			Clone->Mind.AdjustTrust(-0.4f);
			if (ACWGameState* GS = GetWorld()->GetGameState<ACWGameState>())
			{
				GS->Caption(FString::Printf(TEXT("%s doesn't like it. Ask again and he will go."), *Clone->GetDisplayName()));
			}
			return;
		}
	}

	AActor* Focus = nullptr;
	FVector Loc = FVector::ZeroVector;
	if (Order == ECWOrder::Breach)
	{
		TArray<AActor*> Towers;
		UGameplayStatics::GetAllActorsOfClass(GetWorld(), ACWDroidTower::StaticClass(), Towers);
		Focus = Towers.Num() ? Towers[0] : nullptr;
	}
	else if (Order == ECWOrder::Hack)
	{
		TArray<AActor*> Terms;
		UGameplayStatics::GetAllActorsOfClass(GetWorld(), ACWHackTerminal::StaticClass(), Terms);
		Focus = Terms.Num() ? Terms[0] : nullptr;
	}
	AI->IssueOrder(Order, Focus, Loc);
}

void ACWMissionDirector::IssueParsedOrder(const FCWParsedOrder& Parsed)
{
	ACWGameState* GS = GetWorld()->GetGameState<ACWGameState>();
	if (Parsed.Order == ECWOrder::None)
	{
		if (GS)
		{
			GS->Caption(TEXT("Squad: say that again? Try breach, hack, flank, suppress, hold, follow."));
		}
		return;
	}
	if (Parsed.Order == ECWOrder::Status)
	{
		FString Line = TEXT("Squad: ");
		for (ACWCloneCharacter* C : Squad)
		{
			if (C)
			{
				Line += FString::Printf(TEXT("%s %d%% %s. "), *C->GetDisplayName(), FMath::RoundToInt(C->GetHealth()), *C->GetTaskLabel());
			}
		}
		if (GS) GS->Caption(Line);
		return;
	}
	if (Parsed.Order == ECWOrder::WeaponsFree || Parsed.Order == ECWOrder::HoldFire)
	{
		if (GS)
		{
			GS->bWeaponsFree = (Parsed.Order == ECWOrder::WeaponsFree);
			GS->Caption(GS->bWeaponsFree ? TEXT("Weapons free.") : TEXT("Hold fire."));
		}
		return;
	}
	if (Parsed.Order == ECWOrder::Cancel)
	{
		for (ACWCloneCharacter* C : Squad)
		{
			ApplyOrderTo(C, ECWOrder::Follow);
		}
		if (GS) GS->Caption(TEXT("As you were."));
		return;
	}

	TArray<ACWCloneCharacter*> Targets;
	if (Parsed.Who.Num())
	{
		for (ACWCloneCharacter* C : Squad)
		{
			if (C && Parsed.Who.Contains(C->CloneId))
			{
				Targets.Add(C);
			}
		}
	}
	else if (Parsed.Order == ECWOrder::Breach || Parsed.Order == ECWOrder::Hack)
	{
		if (ACWCloneCharacter* Best = BestFor(Parsed.Order))
		{
			Targets.Add(Best);
		}
	}
	else
	{
		Targets = GetSquad();
	}

	FString Names;
	for (ACWCloneCharacter* C : Targets)
	{
		ApplyOrderTo(C, Parsed.Order);
		if (!Names.IsEmpty()) Names += TEXT(", ");
		Names += C->GetDisplayName();
		C->Mind.AdjustTrust(0.3f);
	}

	FString Speaker = Targets.Num() ? Targets[0]->GetDisplayName().ToUpper() : TEXT("SQUAD");
	if (GS)
	{
		GS->Caption(FString::Printf(TEXT("%s: %s"), *Speaker, *CWOrderName(Parsed.Order)));
		if (Parsed.Order == ECWOrder::Breach)
		{
			GS->Phase = ECWMissionPhase::Assault;
			GS->Path = ECWMissionPath::LoudBreach;
		}
		if (Parsed.Order == ECWOrder::Hack)
		{
			GS->SetObjective(TEXT("Hack the foundry console"), TEXT("Echo is on the terminal. Keep the droids off him."), Builder ? Builder->TerminalLocation : FVector::ZeroVector);
		}
	}
}

void ACWMissionDirector::IssueWheelOrder(ECWOrder Order)
{
	FCWParsedOrder Parsed;
	Parsed.Order = Order;
	Parsed.bWholeSquad = (Order != ECWOrder::Breach && Order != ECWOrder::Hack);
	if (Order == ECWOrder::Breach) Parsed.Who.Add(ECWCloneId::Fives);
	if (Order == ECWOrder::Hack) Parsed.Who.Add(ECWCloneId::Echo);
	if (Order == ECWOrder::Flank) Parsed.Who.Add(ECWCloneId::Rex);
	if (Order == ECWOrder::Cover) Parsed.Who.Add(ECWCloneId::Cody);
	IssueParsedOrder(Parsed);
}

void ACWMissionDirector::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (!bMissionLive)
	{
		return;
	}
	MissionTime += DeltaSeconds;
	TickMission();
}

void ACWMissionDirector::TickMission()
{
	ACWGameState* GS = GetWorld()->GetGameState<ACWGameState>();
	if (!GS || GS->Phase == ECWMissionPhase::Complete || GS->Phase == ECWMissionPhase::Failed)
	{
		return;
	}
	if (GS->bTowerDown)
	{
		FinishMission(false);
	}
	else if (GS->bArrayDisabled)
	{
		FinishMission(true);
	}
}

void ACWMissionDirector::FinishMission(bool bQuiet)
{
	ACWGameState* GS = GetWorld()->GetGameState<ACWGameState>();
	UCWGameInstance* GI = GetGameInstance<UCWGameInstance>();
	if (!GS || GS->Phase == ECWMissionPhase::Complete)
	{
		return;
	}
	GS->Phase = ECWMissionPhase::Complete;
	GS->SetObjective(TEXT("Array down"), bQuiet ? TEXT("Quiet work. The foundry is blind.") : TEXT("The tower is rubble. Loud, and done."), FVector::ZeroVector);
	GS->Caption(bQuiet ? TEXT("Cody: Clean slice. Let's move.") : TEXT("Fives: That's a breach."));
	if (GI)
	{
		GI->MissionsCompleted++;
		for (ACWCloneCharacter* C : Squad)
		{
			if (!C) continue;
			C->Mind.Missions++;
			C->Mind.AdjustTrust(bQuiet ? 2.5f : 1.2f);
			if (bQuiet) C->Mind.Train(ECWSkill::Stealth, 1.5f);
			GI->SetMind(C->Mind);
		}
		GI->SaveCampaign();
	}
}
