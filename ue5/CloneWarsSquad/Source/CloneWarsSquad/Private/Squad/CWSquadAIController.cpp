#include "Squad/CWSquadAIController.h"
#include "Squad/CWCloneCharacter.h"
#include "AI/CWDroidCharacter.h"
#include "World/CWHackTerminal.h"
#include "World/CWDroidTower.h"
#include "Core/CWGameState.h"
#include "Core/CWGameInstance.h"
#include "NavigationSystem.h"
#include "Kismet/GameplayStatics.h"
#include "GameFramework/Character.h"
#include "Navigation/PathFollowingComponent.h"

ACWSquadAIController::ACWSquadAIController()
{
	PrimaryActorTick.bCanEverTick = true;
	bAttachToPawn = true;
}

void ACWSquadAIController::OnPossess(APawn* InPawn)
{
	Super::OnPossess(InPawn);
	if (ACWCloneCharacter* C = Cast<ACWCloneCharacter>(InPawn))
	{
		FollowSlot = static_cast<int32>(C->CloneId);
	}
}

ACWCloneCharacter* ACWSquadAIController::Clone() const
{
	return Cast<ACWCloneCharacter>(GetPawn());
}

void ACWSquadAIController::IssueOrder(ECWOrder InOrder, AActor* Focus, const FVector& Location)
{
	Order = InOrder;
	FocusActor = Focus;
	OrderLocation = Location;
	OrderAge = 0.f;
	BreachTimer = 0.f;
	bReached = false;
	CoverPoint = FVector::ZeroVector;
	if (ACWCloneCharacter* C = Clone())
	{
		C->CurrentOrder = InOrder;
		C->ResetHack();
		C->SetTaskLabel(CWOrderName(InOrder));
		if (InOrder == ECWOrder::Hack)
		{
			C->SetTaskLabel(TEXT("Hacking console"));
		}
		else if (InOrder == ECWOrder::Flank)
		{
			C->SetTaskLabel(TEXT("Flanking"));
		}
		else if (InOrder == ECWOrder::Cover || InOrder == ECWOrder::Suppress)
		{
			C->SetTaskLabel(TEXT("Covering"));
		}
		else if (InOrder == ECWOrder::Follow)
		{
			C->SetTaskLabel(TEXT("With you"));
		}
		else if (InOrder == ECWOrder::Hold)
		{
			C->SetTaskLabel(TEXT("Holding"));
		}
		else if (InOrder == ECWOrder::Breach)
		{
			C->SetTaskLabel(TEXT("Breaching"));
		}
	}
}

void ACWSquadAIController::SetHoldFire(bool bHold)
{
	bHoldFire = bHold;
}

AActor* ACWSquadAIController::FindThreat() const
{
	ACWCloneCharacter* C = Clone();
	if (!C)
	{
		return nullptr;
	}
	TArray<AActor*> Droids;
	UGameplayStatics::GetAllActorsOfClass(GetWorld(), ACWDroidCharacter::StaticClass(), Droids);
	AActor* Best = nullptr;
	float BestD = 4200.f;
	for (AActor* A : Droids)
	{
		ACWDroidCharacter* D = Cast<ACWDroidCharacter>(A);
		if (!D || !D->IsCWAlive())
		{
			continue;
		}
		const float Dist = FVector::Dist(C->GetActorLocation(), D->GetActorLocation());
		if (Dist < BestD)
		{
			BestD = Dist;
			Best = D;
		}
	}
	return Best;
}

AActor* ACWSquadAIController::FindTerminal() const
{
	TArray<AActor*> Terms;
	UGameplayStatics::GetAllActorsOfClass(GetWorld(), ACWHackTerminal::StaticClass(), Terms);
	return Terms.Num() ? Terms[0] : nullptr;
}

AActor* ACWSquadAIController::FindTower() const
{
	TArray<AActor*> Towers;
	UGameplayStatics::GetAllActorsOfClass(GetWorld(), ACWDroidTower::StaticClass(), Towers);
	return Towers.Num() ? Towers[0] : nullptr;
}

bool ACWSquadAIController::FindCover(const FVector& Threat, FVector& OutCover) const
{
	ACWCloneCharacter* C = Clone();
	UNavigationSystemV1* Nav = FNavigationSystem::GetCurrent<UNavigationSystemV1>(GetWorld());
	if (!C || !Nav)
	{
		return false;
	}
	FVector Best = C->GetActorLocation();
	float BestScore = -1.e9f;
	bool bFound = false;
	for (int32 i = 0; i < 18; ++i)
	{
		FNavLocation Sample;
		if (!Nav->GetRandomReachablePointInRadius(C->GetActorLocation(), 900.f, Sample))
		{
			continue;
		}
		FHitResult Hit;
		FCollisionQueryParams Params(SCENE_QUERY_STAT(Cover), false, C);
		const bool bBlocked = GetWorld()->LineTraceSingleByChannel(Hit, Sample.Location + FVector(0, 0, 70.f), Threat + FVector(0, 0, 70.f), ECC_Visibility, Params);
		const float DistThreat = FVector::Dist(Sample.Location, Threat);
		const float DistSelf = FVector::Dist(Sample.Location, C->GetActorLocation());
		float Score = (bBlocked ? 400.f : 0.f) + DistThreat * 0.15f - DistSelf * 0.2f;
		if (Score > BestScore)
		{
			BestScore = Score;
			Best = Sample.Location;
			bFound = true;
		}
	}
	OutCover = Best;
	return bFound;
}

void ACWSquadAIController::MoveToPoint(const FVector& Point, float Accept)
{
	FAIMoveRequest Req(Point);
	Req.SetAcceptanceRadius(Accept);
	Req.SetUsePathfinding(true);
	Req.SetAllowPartialPath(true);
	const EPathFollowingRequestResult::Type Result = MoveTo(Req);
	if (Result == EPathFollowingRequestResult::Failed)
	{
		if (APawn* P = GetPawn())
		{
			const FVector Dir = (Point - P->GetActorLocation()).GetSafeNormal2D();
			P->AddMovementInput(Dir, 1.f);
		}
	}
}

void ACWSquadAIController::MaybeShoot(AActor* Threat)
{
	ACWCloneCharacter* C = Clone();
	ACWGameState* GS = GetWorld()->GetGameState<ACWGameState>();
	if (!C || !Threat || bHoldFire)
	{
		return;
	}
	if (GS && !GS->IsCombatHot() && bHoldFire)
	{
		return;
	}
	C->FireAt(Threat);
}

void ACWSquadAIController::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	ACWCloneCharacter* C = Clone();
	if (!C || C->bDown)
	{
		return;
	}
	OrderAge += DeltaSeconds;
	RepathTimer -= DeltaSeconds;

	ACWGameState* GS = GetWorld()->GetGameState<ACWGameState>();
	if (GS)
	{
		bHoldFire = !GS->bWeaponsFree && GS->Alarm < ECWAlarm::Combat;
	}

	switch (Order)
	{
	case ECWOrder::Hold: TickHold(DeltaSeconds); break;
	case ECWOrder::Cover: TickCover(DeltaSeconds); break;
	case ECWOrder::Suppress: TickSuppress(DeltaSeconds); break;
	case ECWOrder::Flank: TickFlank(DeltaSeconds); break;
	case ECWOrder::Breach: TickBreach(DeltaSeconds); break;
	case ECWOrder::Hack: TickHack(DeltaSeconds); break;
	case ECWOrder::FocusFire: TickFocus(DeltaSeconds); break;
	case ECWOrder::Move: 
		if (RepathTimer <= 0.f) { MoveToPoint(OrderLocation); RepathTimer = 0.6f; }
		MaybeShoot(FindThreat());
		break;
	default: TickFollow(DeltaSeconds); break;
	}
}

void ACWSquadAIController::TickFollow(float Dt)
{
	APawn* Player = UGameplayStatics::GetPlayerPawn(GetWorld(), 0);
	ACWCloneCharacter* C = Clone();
	if (!Player || !C)
	{
		return;
	}
	const FVector Offsets[4] = {
		FVector(-180.f, -140.f, 0.f),
		FVector(-180.f, 140.f, 0.f),
		FVector(-320.f, -220.f, 0.f),
		FVector(-320.f, 220.f, 0.f)
	};
	const FVector Dest = Player->GetActorLocation() + Player->GetActorRotation().RotateVector(Offsets[FollowSlot % 4]);
	if (RepathTimer <= 0.f)
	{
		MoveToPoint(Dest, 110.f);
		RepathTimer = 0.45f;
	}
	if (AActor* Threat = FindThreat())
	{
		if (ACWGameState* GS = GetWorld()->GetGameState<ACWGameState>())
		{
			if (GS->IsCombatHot())
			{
				C->FireAt(Threat);
			}
		}
	}
}

void ACWSquadAIController::TickHold(float Dt)
{
	if (RepathTimer <= 0.f)
	{
		MoveToPoint(GetPawn()->GetActorLocation(), 40.f);
		StopMovement();
		RepathTimer = 1.f;
	}
	MaybeShoot(FindThreat());
}

void ACWSquadAIController::TickCover(float Dt)
{
	AActor* Threat = FindThreat();
	if (CoverPoint.IsNearlyZero() && Threat)
	{
		FindCover(Threat->GetActorLocation(), CoverPoint);
	}
	if (!CoverPoint.IsNearlyZero() && RepathTimer <= 0.f)
	{
		MoveToPoint(CoverPoint, 80.f);
		RepathTimer = 0.7f;
	}
	MaybeShoot(Threat);
}

void ACWSquadAIController::TickSuppress(float Dt)
{
	AActor* Threat = FindThreat();
	TickCover(Dt);
	if (ACWCloneCharacter* C = Clone())
	{
		if (Threat)
		{
			C->FireAt(Threat);
		}
	}
	if (OrderAge > 8.f)
	{
		if (ACWCloneCharacter* C = Clone())
		{
			C->Mind.Train(ECWSkill::Nerve, 1.6f);
		}
		IssueOrder(ECWOrder::Follow, nullptr, FVector::ZeroVector);
	}
}

void ACWSquadAIController::TickFlank(float Dt)
{
	AActor* Threat = FindThreat();
	APawn* Player = UGameplayStatics::GetPlayerPawn(GetWorld(), 0);
	if (Threat && Player && CoverPoint.IsNearlyZero())
	{
		const FVector ToThreat = (Threat->GetActorLocation() - Player->GetActorLocation()).GetSafeNormal2D();
		const FVector Side = FVector::CrossProduct(ToThreat, FVector::UpVector) * ((FollowSlot % 2) ? 1.f : -1.f);
		CoverPoint = Threat->GetActorLocation() + Side * 700.f - ToThreat * 200.f;
	}
	if (!CoverPoint.IsNearlyZero() && RepathTimer <= 0.f)
	{
		MoveToPoint(CoverPoint, 100.f);
		RepathTimer = 0.6f;
	}
	MaybeShoot(Threat);
	if (OrderAge > 10.f)
	{
		if (ACWCloneCharacter* C = Clone())
		{
			C->Mind.Train(ECWSkill::Nerve, 2.f);
			C->Mind.AdjustTrust(0.6f);
		}
		IssueOrder(ECWOrder::Follow, nullptr, FVector::ZeroVector);
	}
}

void ACWSquadAIController::TickBreach(float Dt)
{
	ACWCloneCharacter* C = Clone();
	AActor* Tower = FocusActor.Get() ? FocusActor.Get() : FindTower();
	if (!C || !Tower)
	{
		return;
	}
	const FVector Dest = Tower->GetActorLocation() + FVector(-900.f, 200.f * (FollowSlot - 1), 0.f);
	if (FVector::Dist(C->GetActorLocation(), Dest) > 180.f)
	{
		if (RepathTimer <= 0.f)
		{
			MoveToPoint(Dest, 120.f);
			RepathTimer = 0.5f;
		}
		return;
	}
	BreachTimer += Dt;
	C->SetTaskLabel(TEXT("Rocket ready"));
	if (BreachTimer > 1.6f)
	{
		C->FireRocketAt(Tower->GetActorLocation() + FVector(0, 0, 400.f));
		if (ACWDroidTower* T = Cast<ACWDroidTower>(Tower))
		{
			T->ApplyBreachDamage(260.f, C);
		}
		C->Mind.AdjustTrust(1.4f);
		if (UCWGameInstance* GI = GetGameInstance<UCWGameInstance>())
		{
			GI->SetMind(C->Mind);
		}
		IssueOrder(ECWOrder::Follow, nullptr, FVector::ZeroVector);
	}
}

void ACWSquadAIController::TickHack(float Dt)
{
	ACWCloneCharacter* C = Clone();
	AActor* Term = FocusActor.Get() ? FocusActor.Get() : FindTerminal();
	if (!C || !Term)
	{
		return;
	}
	if (FVector::Dist(C->GetActorLocation(), Term->GetActorLocation()) > 180.f)
	{
		if (RepathTimer <= 0.f)
		{
			MoveToPoint(Term->GetActorLocation(), 120.f);
			RepathTimer = 0.5f;
		}
		return;
	}
	if (C->TryHack(Term, Dt))
	{
		if (UCWGameInstance* GI = GetGameInstance<UCWGameInstance>())
		{
			GI->SetMind(C->Mind);
		}
		IssueOrder(ECWOrder::Hold, nullptr, C->GetActorLocation());
	}
}

void ACWSquadAIController::TickFocus(float Dt)
{
	AActor* Threat = FocusActor.Get() ? FocusActor.Get() : FindThreat();
	TickCover(Dt);
	if (ACWCloneCharacter* C = Clone())
	{
		if (Threat)
		{
			C->FireAt(Threat);
		}
	}
}
