#include "AI/CWDroidAIController.h"
#include "AI/CWDroidCharacter.h"
#include "Core/CWGameState.h"
#include "Core/CWDamageable.h"
#include "Player/CWJediCharacter.h"
#include "Squad/CWCloneCharacter.h"
#include "Kismet/GameplayStatics.h"
#include "NavigationSystem.h"
#include "Navigation/PathFollowingComponent.h"

ACWDroidAIController::ACWDroidAIController()
{
	PrimaryActorTick.bCanEverTick = true;
}

AActor* ACWDroidAIController::PickRepublicTarget() const
{
	APawn* Self = GetPawn();
	if (!Self)
	{
		return nullptr;
	}
	TArray<AActor*> Candidates;
	if (APawn* Player = UGameplayStatics::GetPlayerPawn(GetWorld(), 0))
	{
		Candidates.Add(Player);
	}
	TArray<AActor*> Clones;
	UGameplayStatics::GetAllActorsOfClass(GetWorld(), ACWCloneCharacter::StaticClass(), Clones);
	Candidates.Append(Clones);

	AActor* Best = nullptr;
	float BestD = 3800.f;
	for (AActor* A : Candidates)
	{
		ICWDamageable* Dmg = Cast<ICWDamageable>(A);
		if (!Dmg || !Dmg->IsCWAlive())
		{
			continue;
		}
		const float Dist = FVector::Dist(Self->GetActorLocation(), A->GetActorLocation());
		if (Dist < BestD && CanSee(A))
		{
			BestD = Dist;
			Best = A;
		}
	}
	return Best;
}

bool ACWDroidAIController::CanSee(AActor* Target) const
{
	APawn* Self = GetPawn();
	if (!Self || !Target)
	{
		return false;
	}
	FHitResult Hit;
	FCollisionQueryParams Params(SCENE_QUERY_STAT(DroidSee), false, Self);
	const FVector Start = Self->GetActorLocation() + FVector(0, 0, 60.f);
	const FVector End = Target->GetActorLocation() + FVector(0, 0, 50.f);
	if (GetWorld()->LineTraceSingleByChannel(Hit, Start, End, ECC_Visibility, Params))
	{
		return Hit.GetActor() == Target;
	}
	return true;
}

void ACWDroidAIController::Investigate(const FVector& Loc)
{
	FAIMoveRequest Req(Loc);
	Req.SetAcceptanceRadius(120.f);
	Req.SetUsePathfinding(true);
	const EPathFollowingRequestResult::Type Result = MoveTo(Req);
	if (Result == EPathFollowingRequestResult::Failed)
	{
		if (APawn* P = GetPawn())
		{
			P->AddMovementInput((Loc - P->GetActorLocation()).GetSafeNormal2D(), 1.f);
		}
	}
}

void ACWDroidAIController::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	ACWDroidCharacter* Droid = Cast<ACWDroidCharacter>(GetPawn());
	ACWGameState* GS = GetWorld()->GetGameState<ACWGameState>();
	if (!Droid || !Droid->IsCWAlive() || !GS)
	{
		return;
	}
	if (!bHasHome)
	{
		Home = Droid->GetActorLocation();
		bHasHome = true;
	}

	if (GS->Phase == ECWMissionPhase::Loadout)
	{
		return;
	}

	SenseTimer -= DeltaSeconds;
	PatrolTimer -= DeltaSeconds;

	if (GS->Alarm >= ECWAlarm::Combat)
	{
		Droid->SetAlarmed(true);
	}

	AActor* Target = nullptr;
	if (SenseTimer <= 0.f)
	{
		SenseTimer = 0.25f;
		Target = PickRepublicTarget();
		if (Target)
		{
			const float Dist = FVector::Dist(Droid->GetActorLocation(), Target->GetActorLocation());
			if (Dist < 2200.f)
			{
				Droid->Awareness = FMath::Min(1.f, Droid->Awareness + 0.35f);
				Droid->LastKnownThreat = Target->GetActorLocation();
			}
			if (Droid->Awareness > 0.8f || GS->IsCombatHot())
			{
				Droid->SetAlarmed(true);
				GS->RaiseAlarm(ECWAlarm::Combat);
			}
			else if (Droid->Awareness > 0.35f)
			{
				GS->RaiseAlarm(ECWAlarm::Suspicious);
			}
		}
	}

	if (Droid->IsAlarmed())
	{
		Target = Target ? Target : PickRepublicTarget();
		if (Target)
		{
			const float Dist = FVector::Dist(Droid->GetActorLocation(), Target->GetActorLocation());
			if (Dist > 900.f)
			{
				Investigate(Target->GetActorLocation());
			}
			else
			{
				StopMovement();
			}
			Droid->FireAt(Target);
		}
		else if (!Droid->LastKnownThreat.IsNearlyZero())
		{
			Investigate(Droid->LastKnownThreat);
		}
	}
	else if (PatrolTimer <= 0.f)
	{
		PatrolTimer = 3.5f + FMath::FRand() * 2.f;
		if (UNavigationSystemV1* Nav = FNavigationSystem::GetCurrent<UNavigationSystemV1>(GetWorld()))
		{
			FNavLocation Sample;
			if (Nav->GetRandomReachablePointInRadius(Home, 700.f, Sample))
			{
				Investigate(Sample.Location);
			}
		}
	}
}
