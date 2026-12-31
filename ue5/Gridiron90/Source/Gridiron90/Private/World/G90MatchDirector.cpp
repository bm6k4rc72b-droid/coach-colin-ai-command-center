#include "World/G90MatchDirector.h"
#include "World/G90StadiumBuilder.h"
#include "World/G90Crowd.h"
#include "Player/G90FootballPlayer.h"
#include "Player/G90PlayerController.h"
#include "Ball/G90Football.h"
#include "Camera/G90CameraPawn.h"
#include "AI/G90PlayAI.h"
#include "Core/G90Roster.h"
#include "Core/G90GameState.h"
#include "Core/G90GameInstance.h"
#include "FX/G90HitShake.h"
#include "Kismet/GameplayStatics.h"
#include "Gridiron90.h"

AG90MatchDirector::AG90MatchDirector()
{
	PrimaryActorTick.bCanEverTick = true;
	OffPlay = UG90Roster::OffensePlays()[0];
	DefPlay = UG90Roster::DefensePlays()[0];
}

void AG90MatchDirector::BeginPlay()
{
	Super::BeginPlay();
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	Stadium = GetWorld()->SpawnActor<AG90StadiumBuilder>(FVector::ZeroVector, FRotator::ZeroRotator, Params);
	Ball = GetWorld()->SpawnActor<AG90Football>(FVector(0, 0, 40), FRotator::ZeroRotator, Params);
	if (Ball)
	{
		Ball->Place(FVector(0, 0, 40));
	}
	PossessCamera();
	Phase = EG90Phase::Title;
	ShowBanner(TEXT("Gridiron '90"));
	SyncState();
}

void AG90MatchDirector::PossessCamera()
{
	if (APlayerController* PC = UGameplayStatics::GetPlayerController(GetWorld(), 0))
	{
		Cam = Cast<AG90CameraPawn>(PC->GetPawn());
		if (!Cam)
		{
			FActorSpawnParameters Params;
			Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
			Cam = GetWorld()->SpawnActor<AG90CameraPawn>(FVector(-1800, 0, 1450), FRotator(-28, 0, 0), Params);
			if (Cam)
			{
				PC->Possess(Cam);
			}
		}
	}
}

float AG90MatchDirector::LosX() const
{
	return (BallOn - 50.f) * G90YardCm * DriveDir;
}

float AG90MatchDirector::YardSpot(const FVector& Loc) const
{
	return (Loc.X / G90YardCm) * DriveDir + 50.f;
}

bool AG90MatchDirector::UserOnOffense() const
{
	return UserTeam == Possession;
}

void AG90MatchDirector::ShowBanner(const FString& Line)
{
	Banner = Line;
	BannerTime = 1.6f;
}

void AG90MatchDirector::SyncState()
{
	if (AG90GameState* GS = GetWorld()->GetGameState<AG90GameState>())
	{
		GS->Phase = Phase;
		GS->UserTeam = UserTeam;
		GS->Possession = Possession;
		GS->HomeTeam = HomeTeam;
		GS->Clock = GS->Clock;
		GS->Down = Down;
		GS->ToGo = ToGo;
		GS->BallOn = BallOn;
		GS->DriveDir = DriveDir;
		GS->Banner = BannerTime > 0.f ? Banner : FString();
		GS->ControlledName = Controlled.IsValid() ? FString::Printf(TEXT("%s #%d"), *Controlled->Rec.Name, Controlled->Rec.Num) : FString();
		GS->SlowMo = SlowMo;
		if (Stadium && Stadium->Crowd)
		{
			GS->CrowdHype = FMath::Clamp(GS->CrowdHype, 0.1f, 1.f);
		}
	}
}

void AG90MatchDirector::StartExhibition(EG90TeamId InUser)
{
	UserTeam = InUser;
	HomeTeam = InUser;
	if (UG90GameInstance* GI = Cast<UG90GameInstance>(GetWorld()->GetGameInstance()))
	{
		GI->UserTeam = UserTeam;
		GI->HomeTeam = HomeTeam;
	}
	if (Stadium)
	{
		Stadium->RebuildForStadium(HomeTeam);
	}
	if (AG90GameState* GS = GetWorld()->GetGameState<AG90GameState>())
	{
		GS->ScoreSF = 0;
		GS->ScoreDEN = 0;
		GS->Quarter = 1;
		GS->Clock = G90QuarterSeconds;
		GS->UserTeam = UserTeam;
		GS->HomeTeam = HomeTeam;
	}
	Possession = UserTeam;
	DriveDir = 1;
	BallOn = 35.f;
	Down = 1;
	ToGo = 10;
	KickoffBy(G90Other(UserTeam));
}

void AG90MatchDirector::ClearPlayers()
{
	for (AG90FootballPlayer* P : Players)
	{
		if (P)
		{
			P->Destroy();
		}
	}
	Players.Reset();
	BallCarrier.Reset();
	Controlled.Reset();
	ThrownTarget.Reset();
}

AG90FootballPlayer* AG90MatchDirector::SpawnPlayer(EG90TeamId Team, EG90Role RoleId, bool bOffense)
{
	const int32 Num = UG90Roster::StarterNum(Team, RoleId);
	const FG90PlayerRec* Rec = UG90Roster::Find(Team, Num);
	if (!Rec)
	{
		return nullptr;
	}
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	AG90FootballPlayer* P = GetWorld()->SpawnActor<AG90FootballPlayer>(FVector(0, 0, 90), FRotator::ZeroRotator, Params);
	if (!P)
	{
		return nullptr;
	}
	P->SetupPlayer(Team, RoleId, *Rec, Team == HomeTeam);
	Players.Add(P);
	return P;
}

AG90FootballPlayer* AG90MatchDirector::FindRole(EG90TeamId Team, EG90Role RoleId) const
{
	for (AG90FootballPlayer* P : Players)
	{
		if (P && P->Team == Team && P->PositionRole == RoleId)
		{
			return P;
		}
	}
	return nullptr;
}

void AG90MatchDirector::Lineup(bool bKickoff)
{
	ClearPlayers();
	const EG90TeamId OffTeam = Possession;
	const EG90TeamId DefTeam = G90Other(Possession);
	const EG90Role OffRoles[] = { EG90Role::QB, EG90Role::RB, EG90Role::FB, EG90Role::WR1, EG90Role::WR2, EG90Role::TE, EG90Role::OL0, EG90Role::OL1, EG90Role::OL2, EG90Role::OL3, EG90Role::OL4 };
	const EG90Role DefRoles[] = { EG90Role::DL0, EG90Role::DL1, EG90Role::DL2, EG90Role::LB0, EG90Role::LB1, EG90Role::LB2, EG90Role::LB3, EG90Role::DB0, EG90Role::DB1, EG90Role::DB2, EG90Role::DB3 };
	for (EG90Role RoleId : OffRoles)
	{
		SpawnPlayer(OffTeam, RoleId, true);
	}
	for (EG90Role RoleId : DefRoles)
	{
		SpawnPlayer(DefTeam, RoleId, false);
	}

	const float Los = LosX();
	const float Dir = static_cast<float>(DriveDir);
	const float YawOff = DriveDir > 0 ? 0.f : 180.f;
	const float YawDef = DriveDir > 0 ? 180.f : 0.f;
	auto Put = [&](EG90TeamId Team, EG90Role RoleId, float YardsX, float YardsY)
	{
		if (AG90FootballPlayer* P = FindRole(Team, RoleId))
		{
			P->ResetForPlay(FVector(Los + Dir * YardsX * G90YardCm, YardsY * G90YardCm, 90.f), Team == OffTeam ? YawOff : YawDef);
		}
	};

	const bool bGun = OffPlay.Form == TEXT("Shotgun");
	Put(OffTeam, EG90Role::QB, bGun ? -5.f : -1.4f, 0.f);
	Put(OffTeam, EG90Role::RB, bGun ? -3.2f : -6.5f, 0.f);
	Put(OffTeam, EG90Role::FB, -4.2f, 0.f);
	Put(OffTeam, EG90Role::WR1, -0.8f, -18.f);
	Put(OffTeam, EG90Role::WR2, -0.8f, 18.f);
	Put(OffTeam, EG90Role::TE, -0.6f, 8.5f);
	const float OlY[] = { -4.2f, -2.1f, 0.f, 2.1f, 4.2f };
	for (int32 i = 0; i < 5; ++i)
	{
		Put(OffTeam, static_cast<EG90Role>(static_cast<uint8>(EG90Role::OL0) + i), -0.4f, OlY[i]);
	}
	const float DlY[] = { -3.2f, 0.f, 3.2f };
	for (int32 i = 0; i < 3; ++i)
	{
		Put(DefTeam, static_cast<EG90Role>(static_cast<uint8>(EG90Role::DL0) + i), 1.1f, DlY[i]);
	}
	if (DefPlay.Form == TEXT("Nickel"))
	{
		Put(DefTeam, EG90Role::LB0, 4.2f, -6.f);
		Put(DefTeam, EG90Role::LB1, 4.2f, -2.f);
		Put(DefTeam, EG90Role::LB2, 4.2f, 2.f);
		Put(DefTeam, EG90Role::LB3, -0.5f, 12.f);
	}
	else
	{
		Put(DefTeam, EG90Role::LB0, 4.2f, -7.f);
		Put(DefTeam, EG90Role::LB1, 4.2f, -2.4f);
		Put(DefTeam, EG90Role::LB2, 4.2f, 2.4f);
		Put(DefTeam, EG90Role::LB3, 4.2f, 7.f);
	}
	Put(DefTeam, EG90Role::DB0, 6.f, -18.f);
	Put(DefTeam, EG90Role::DB1, 6.f, 18.f);
	Put(DefTeam, EG90Role::DB2, 12.f, -8.f);
	Put(DefTeam, EG90Role::DB3, 13.f, 8.f);

	if (bKickoff)
	{
		int32 i = 0;
		for (AG90FootballPlayer* P : Players)
		{
			if (!P) continue;
			if (P->Team != OffTeam)
			{
				P->ResetForPlay(FVector(Los - Dir * 200.f, (-20.f + i * 4.f) * G90YardCm, 90.f), YawDef);
			}
			else
			{
				P->ResetForPlay(FVector(Los + Dir * (18.f + (i / 6) * 8.f) * G90YardCm, (-16.f + (i % 6) * 6.f) * G90YardCm, 90.f), YawOff);
			}
			++i;
		}
		if (AG90FootballPlayer* QB = FindRole(DefTeam, EG90Role::QB))
		{
			QB->PositionRole = EG90Role::K;
			QB->ResetForPlay(FVector(Los - Dir * 8.f * G90YardCm, 0.f, 90.f), YawDef);
		}
		if (AG90FootballPlayer* Ret = FindRole(OffTeam, EG90Role::RB))
		{
			Ret->PositionRole = EG90Role::KR;
			Ret->ResetForPlay(FVector(Los + Dir * 42.f * G90YardCm, 0.f, 90.f), YawOff);
		}
	}

	if (Ball)
	{
		Ball->Place(FVector(Los, 0.f, 40.f));
	}
	Controlled = FindRole(UserTeam, UserOnOffense() ? EG90Role::QB : EG90Role::LB1);
	if (!Controlled.IsValid())
	{
		Controlled = FindRole(UserTeam, EG90Role::LB0);
	}
}

void AG90MatchDirector::AssignRoutes()
{
	const EG90Role Recs[] = { EG90Role::WR1, EG90Role::WR2, EG90Role::TE, EG90Role::RB };
	for (int32 i = 0; i < 4; ++i)
	{
		if (AG90FootballPlayer* P = FindRole(Possession, Recs[i]))
		{
			P->Route = (OffPlay.Routes.IsValidIndex(i) ? OffPlay.Routes[i] : (OffPlay.Kind == EG90PlayKind::Run ? EG90Route::Block : EG90Route::Curl));
			P->RouteTime = 0.f;
			P->RouteSide = FMath::Sign(P->GetActorLocation().Y);
			if (P->RouteSide == 0.f) P->RouteSide = 1.f;
		}
	}
	TArray<AG90FootballPlayer*> DBs;
	TArray<AG90FootballPlayer*> Targets;
	for (AG90FootballPlayer* P : Players)
	{
		if (!P) continue;
		if (P->Team != Possession && P->PositionRole >= EG90Role::DB0 && P->PositionRole <= EG90Role::DB3) DBs.Add(P);
		if (P->Team == Possession && G90IsSkillRole(P->PositionRole) && P->PositionRole != EG90Role::FB) Targets.Add(P);
	}
	for (int32 i = 0; i < DBs.Num(); ++i)
	{
		if (Targets.Num())
		{
			DBs[i]->CoverTarget = Targets[i % Targets.Num()];
		}
	}
}

void AG90MatchDirector::CpuPick()
{
	if (UserTeam != Possession)
	{
		OffPlay = UG90Roster::OffensePlays()[FMath::RandRange(0, UG90Roster::OffensePlays().Num() - 1)];
	}
	if (UserTeam == Possession)
	{
		DefPlay = UG90Roster::DefensePlays()[FMath::RandRange(0, UG90Roster::DefensePlays().Num() - 1)];
	}
}

void AG90MatchDirector::BeginCall()
{
	Phase = EG90Phase::Call;
	bClockRunning = false;
	OffPlay = UG90Roster::OffensePlays()[0];
	DefPlay = UG90Roster::DefensePlays()[0];
	Lineup(false);
	Phase = EG90Phase::Call;
	ShowBanner(UserOnOffense() ? TEXT("Call the offense") : TEXT("Call the defense"));
}

void AG90MatchDirector::SelectPlay(int32 Index)
{
	if (Phase == EG90Phase::Kickoff)
	{
		KickNow();
		return;
	}
	if (Phase != EG90Phase::Call)
	{
		return;
	}
	if (UserOnOffense())
	{
		if (UG90Roster::OffensePlays().IsValidIndex(Index))
		{
			OffPlay = UG90Roster::OffensePlays()[Index];
		}
	}
	else if (UG90Roster::DefensePlays().IsValidIndex(Index))
	{
		DefPlay = UG90Roster::DefensePlays()[Index];
	}
	CpuPick();
	Phase = EG90Phase::Presnap;
	Lineup(false);
	ShowBanner(TEXT("Ready  ·  Space to snap"));
}

void AG90MatchDirector::StartKickoff()
{
	Phase = EG90Phase::Kickoff;
	OffPlay.Id = TEXT("ko");
	OffPlay.Name = TEXT("Kickoff");
	OffPlay.Kind = EG90PlayKind::Kickoff;
	BallOn = 35.f;
	Lineup(true);
	ShowBanner(TEXT("Kickoff  ·  Space"));
}

void AG90MatchDirector::KickoffBy(EG90TeamId KickingTeam)
{
	Possession = G90Other(KickingTeam);
	DriveDir = 1;
	BallOn = 35.f;
	Down = 1;
	ToGo = 10;
	StartKickoff();
}

void AG90MatchDirector::KickNow()
{
	AG90FootballPlayer* Kicker = FindRole(G90Other(Possession), EG90Role::K);
	if (!Kicker)
	{
		Kicker = FindRole(G90Other(Possession), EG90Role::QB);
	}
	bKickThrown = true;
	BallVel = FVector::ZeroVector;
	ThrownTarget.Reset();
	BallCarrier.Reset();
	Phase = EG90Phase::Live;
	bClockRunning = true;
	if (Ball && Kicker)
	{
		Ball->Kick(Kicker->GetActorLocation() + FVector(0, 0, 40), FVector(DriveDir * 2200.f, FMath::FRandRange(-200.f, 200.f), 1400.f));
	}
	ShowBanner(TEXT("Kickoff"));
}

void AG90MatchDirector::SnapOrKick()
{
	if (Phase == EG90Phase::Kickoff)
	{
		KickNow();
		return;
	}
	if (Phase != EG90Phase::Presnap && Phase != EG90Phase::Call)
	{
		return;
	}
	if (Phase == EG90Phase::Call)
	{
		SelectPlay(0);
	}
	Phase = EG90Phase::Live;
	bClockRunning = true;
	bKickThrown = false;
	BallVel = FVector::ZeroVector;
	AssignRoutes();
	if (AG90FootballPlayer* QB = FindRole(Possession, EG90Role::QB))
	{
		BallCarrier = QB;
		QB->bHasBall = true;
		if (Ball)
		{
			Ball->AttachToCarrier(QB);
		}
		if (UserOnOffense())
		{
			Controlled = QB;
		}
	}
	if (Stadium && Stadium->Crowd)
	{
		Stadium->Crowd->SetHype(Down >= 3 ? 0.55f : 0.28f);
	}
	ShowBanner(OffPlay.Name);
}

void AG90MatchDirector::ThrowToSlot(int32 Slot)
{
	AG90FootballPlayer* QB = BallCarrier.Get();
	if (!QB || QB->PositionRole != EG90Role::QB || ThrownTarget.IsValid() || bKickThrown)
	{
		return;
	}
	EG90Role RoleId = EG90Role::WR1;
	if (Slot == 2) RoleId = EG90Role::WR2;
	else if (Slot == 3) RoleId = EG90Role::TE;
	else if (Slot == 4) RoleId = EG90Role::RB;
	else if (Slot == 5) RoleId = EG90Role::FB;
	AG90FootballPlayer* Rec = FindRole(Possession, RoleId);
	if (!Rec || !Ball)
	{
		return;
	}
	ThrownTarget = Rec;
	BallVel = FVector::ZeroVector;
	BallCarrier.Reset();
	QB->bHasBall = false;
	Ball->ThrowToward(QB->GetActorLocation() + FVector(0, 0, 80), Rec->GetActorLocation(), Rec->GetPlanarVelocity(), QB->Rec.Skill);
	ShowBanner(Rec->Rec.Name);
}

void AG90MatchDirector::CatchBall(AG90FootballPlayer* Player)
{
	if (!Player || !Ball)
	{
		return;
	}
	const bool bOffense = Player->Team == Possession;
	BallCarrier = Player;
	Player->bHasBall = true;
	ThrownTarget.Reset();
	bKickThrown = false;
	Ball->AttachToCarrier(Player);
	if (Player->Team == UserTeam)
	{
		Controlled = Player;
	}
	if (!bOffense && OffPlay.Kind != EG90PlayKind::Kickoff)
	{
		ShowBanner(TEXT("INTERCEPTION"));
		const float Spot = YardSpot(Player->GetActorLocation());
		ChangePoss(100.f - Spot);
	}
}

void AG90MatchDirector::SwitchDefender()
{
	if (UserOnOffense())
	{
		return;
	}
	TArray<AG90FootballPlayer*> Defs;
	for (AG90FootballPlayer* P : Players)
	{
		if (P && P->Team == UserTeam)
		{
			Defs.Add(P);
		}
	}
	if (!Defs.Num())
	{
		return;
	}
	int32 Idx = Defs.IndexOfByKey(Controlled.Get());
	Controlled = Defs[(Idx + 1) % Defs.Num()];
}

void AG90MatchDirector::Juke()
{
	if (AG90FootballPlayer* P = Controlled.Get())
	{
		if (P->JukeCd <= 0.f)
		{
			P->Juke = UserAxis.X >= 0.f ? 1.f : -1.f;
			P->JukeCd = 0.45f;
			P->AddActorWorldOffset(FVector(0.f, P->Juke * 80.f, 0.f));
		}
	}
}

void AG90MatchDirector::Dive()
{
	if (AG90FootballPlayer* P = Controlled.Get())
	{
		P->bDiving = true;
		P->LaunchCharacter(FVector(DriveDir * 280.f, 0.f, 80.f), true, true);
	}
}

void AG90MatchDirector::SetUserAxis(const FVector2D& Axis, bool bSprintFlag)
{
	UserAxis = Axis;
	bSprint = bSprintFlag;
}

void AG90MatchDirector::ToggleHighQuality()
{
	if (UG90GameInstance* GI = Cast<UG90GameInstance>(GetWorld()->GetGameInstance()))
	{
		GI->SetHighQuality(!GI->IsHighQuality());
		if (Stadium)
		{
			Stadium->RebuildForStadium(HomeTeam);
		}
		ShowBanner(GI->IsHighQuality() ? TEXT("High settings") : TEXT("APU settings"));
	}
}

void AG90MatchDirector::TickBall(float DeltaSeconds)
{
	if (!Ball)
	{
		return;
	}
	if (BallCarrier.IsValid())
	{
		Ball->AttachToCarrier(BallCarrier.Get());
		if (OffPlay.Kind == EG90PlayKind::Run && BallCarrier->PositionRole == EG90Role::QB)
		{
			AG90FootballPlayer* Back = FindRole(Possession, OffPlay.Id == TEXT("counter") ? EG90Role::FB : EG90Role::RB);
			if (Back && FVector::Dist2D(Back->GetActorLocation(), BallCarrier->GetActorLocation()) < 130.f)
			{
				BallCarrier->bHasBall = false;
				BallCarrier = Back;
				Back->bHasBall = true;
				Ball->AttachToCarrier(Back);
				if (UserOnOffense())
				{
					Controlled = Back;
				}
			}
		}
		return;
	}
	if (!Ball->bLive)
	{
		return;
	}

	if (Ball->bInAir && BallVel.IsNearlyZero())
	{
		if (bKickThrown)
		{
			BallVel = FVector(DriveDir * 2200.f, 0.f, 1400.f);
		}
		else if (AG90FootballPlayer* Rec = ThrownTarget.Get())
		{
			AG90FootballPlayer* QB = FindRole(Possession, EG90Role::QB);
			const FVector From = Ball->GetActorLocation();
			const float Dist = FVector::Dist(From, Rec->GetActorLocation());
			const float Skill = QB ? QB->Rec.Skill : 80.f;
			const float T = FMath::Max(0.35f, Dist / (1600.f + Skill * 8.f));
			BallVel = (Rec->GetActorLocation() + Rec->GetPlanarVelocity() * T - From) / T;
			BallVel.Z = (120.f - From.Z) / T + 0.5f * 980.f * T;
		}
	}
	if (!Ball->bInAir)
	{
		BallVel = FVector::ZeroVector;
		return;
	}
	BallVel.Z -= 980.f * DeltaSeconds;
	Ball->SetActorLocation(Ball->GetActorLocation() + BallVel * DeltaSeconds);
	if (Ball->GetActorLocation().Z < 20.f)
	{
		FVector L = Ball->GetActorLocation();
		L.Z = 20.f;
		Ball->SetActorLocation(L);
		BallVel.Z *= -0.25f;
		BallVel.X *= 0.6f;
		BallVel.Y *= 0.6f;
	}

	AG90FootballPlayer* Best = nullptr;
	float BestD = 130.f;
	for (AG90FootballPlayer* P : Players)
	{
		if (!P || P->bRagdoll || P->bDown) continue;
		const float D = FVector::Dist2D(P->GetActorLocation(), Ball->GetActorLocation());
		if (D < BestD && Ball->GetActorLocation().Z < 240.f)
		{
			BestD = D;
			Best = P;
		}
	}
	if (Best)
	{
		const float Catch = Best->Rec.Skill / 100.f;
		if (Best->Team == Possession || bKickThrown || FMath::FRand() < 0.35f + Catch * 0.5f)
		{
			BallVel = FVector::ZeroVector;
			CatchBall(Best);
			return;
		}
	}
	if (Ball->GetActorLocation().Z <= 24.f && BallVel.Size() < 220.f)
	{
		BallVel = FVector::ZeroVector;
		EndPlay(TEXT("Incomplete"), FVector(LosX(), 0, 0));
	}
}

void AG90MatchDirector::Tackle(AG90FootballPlayer* Defender, AG90FootballPlayer* BallCarrierActor, bool bForce)
{
	if (!Defender || !BallCarrierActor)
	{
		return;
	}
	const float Closing = (Defender->GetPlanarVelocity() - BallCarrierActor->GetPlanarVelocity()).Size() / 100.f;
	const float Power = (Defender->Rec.Str / 100.f) * (0.6f + Closing / 8.f) * (bForce ? 1.6f : 1.f);
	const bool bBig = Power > 1.15f || bForce;
	FVector Hit = BallCarrierActor->GetActorLocation() - Defender->GetActorLocation();
	Hit.Z = 0.f;
	Hit.Normalize();
	if (Cam)
	{
		Cam->AddShake(bBig ? 0.55f : 0.18f);
		Cam->SetHitCam(bBig);
	}
	if (APlayerController* PC = UGameplayStatics::GetPlayerController(GetWorld(), 0))
	{
		PC->ClientStartCameraShake(UG90HitShake::StaticClass(), bBig ? 1.2f : 0.45f);
	}
	if (bBig)
	{
		BallCarrierActor->StartRagdoll(Hit * (600.f + Power * 500.f) + FVector(0, 0, 280.f), 0.45f);
		SlowMo = 0.28f;
		if (Stadium && Stadium->Crowd)
		{
			Stadium->Crowd->React(0.55f);
		}
		ShowBanner(TEXT("BIG HIT"));
	}
	else
	{
		BallCarrierActor->bDown = true;
		BallCarrierActor->DownTime = 0.7f;
	}
	EndPlay(bBig ? TEXT("Big hit") : TEXT("Tackle"), BallCarrierActor->GetActorLocation());
}

void AG90MatchDirector::CheckTackle()
{
	AG90FootballPlayer* Car = BallCarrier.Get();
	if (!Car || Phase != EG90Phase::Live)
	{
		return;
	}
	for (AG90FootballPlayer* D : Players)
	{
		if (!D || D->Team == Car->Team || D->bRagdoll)
		{
			continue;
		}
		if (FVector::Dist2D(D->GetActorLocation(), Car->GetActorLocation()) < 105.f)
		{
			const bool bForce = D->bDiving || D->GetPlanarVelocity().Size() > 700.f;
			const bool bEvade = Car->Juke != 0.f && FMath::FRand() < 0.45f;
			if (!bEvade)
			{
				Tackle(D, Car, bForce);
				return;
			}
		}
	}
	if (FMath::Abs(Car->GetActorLocation().Y) > G90FieldHalfWidth)
	{
		EndPlay(TEXT("Out of bounds"), Car->GetActorLocation());
		return;
	}
	if (YardSpot(Car->GetActorLocation()) >= 100.f)
	{
		EndPlay(TEXT("Touchdown"), Car->GetActorLocation());
	}
}

void AG90MatchDirector::EndPlay(const FString& Why, const FVector& Spot)
{
	if (Phase != EG90Phase::Live)
	{
		return;
	}
	Phase = EG90Phase::Dead;
	bClockRunning = false;
	PendingSpot = FMath::Clamp(YardSpot(Spot), 0.f, 100.f);
	PendingGain = PendingSpot - BallOn;
	DeadTimer = 1.1f;
	ShowBanner(Why);
	if (Ball)
	{
		Ball->Drop();
	}
}

void AG90MatchDirector::AfterPlay()
{
	SlowMo = 1.f;
	if (Cam)
	{
		Cam->SetHitCam(false);
	}
	UGameplayStatics::SetGlobalTimeDilation(GetWorld(), 1.f);
	if (PendingSpot >= 100.f)
	{
		ScoreTD();
		return;
	}
	if (PendingSpot <= 0.f)
	{
		ScoreSafety();
		return;
	}
	BallOn = FMath::Clamp(PendingSpot, 1.f, 99.f);
	ToGo -= FMath::RoundToInt(PendingGain);
	if (ToGo <= 0)
	{
		Down = 1;
		ToGo = FMath::Min(10, 100 - FMath::RoundToInt(BallOn));
		ShowBanner(TEXT("First down"));
		if (Stadium && Stadium->Crowd) Stadium->Crowd->React(0.3f);
	}
	else
	{
		Down++;
		if (Down > 4)
		{
			ChangePoss(100.f - BallOn);
			ShowBanner(TEXT("Turnover on downs"));
			return;
		}
	}
	BeginCall();
}

void AG90MatchDirector::ScoreTD()
{
	if (AG90GameState* GS = GetWorld()->GetGameState<AG90GameState>())
	{
		GS->AddScore(Possession, 6);
		GS->AddScore(Possession, 1);
	}
	ShowBanner(FString::Printf(TEXT("TOUCHDOWN %s"), *UG90Roster::Team(Possession).Name));
	if (Stadium && Stadium->Crowd) Stadium->Crowd->React(0.7f);
	KickoffBy(Possession);
}

void AG90MatchDirector::ScoreSafety()
{
	if (AG90GameState* GS = GetWorld()->GetGameState<AG90GameState>())
	{
		GS->AddScore(G90Other(Possession), 2);
	}
	ShowBanner(TEXT("Safety"));
	KickoffBy(Possession);
}

void AG90MatchDirector::ChangePoss(float Spot)
{
	Possession = G90Other(Possession);
	DriveDir *= -1;
	BallOn = FMath::Clamp(Spot, 1.f, 99.f);
	Down = 1;
	ToGo = FMath::Min(10, 100 - FMath::RoundToInt(BallOn));
	BeginCall();
}

void AG90MatchDirector::TickLive(float DeltaSeconds)
{
	if (AG90FootballPlayer* User = Controlled.Get())
	{
		User->UserDrive(UserAxis, bSprint, DeltaSeconds);
	}
	for (AG90FootballPlayer* P : Players)
	{
		if (!P || P == Controlled.Get())
		{
			continue;
		}
		if (P->Team == Possession)
		{
			UG90PlayAI::TickOffense(P, this, DeltaSeconds);
		}
		else
		{
			UG90PlayAI::TickDefense(P, this, DeltaSeconds);
		}
	}
	TickBall(DeltaSeconds);
	CheckTackle();
}

void AG90MatchDirector::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	const float Raw = DeltaSeconds;
	if (SlowMo < 1.f)
	{
		SlowMo = FMath::Min(1.f, SlowMo + Raw * 0.45f);
	}
	UGameplayStatics::SetGlobalTimeDilation(GetWorld(), SlowMo);
	BannerTime = FMath::Max(0.f, BannerTime - Raw);

	if (Phase == EG90Phase::Live)
	{
		TickLive(Raw * SlowMo);
	}
	if (Phase == EG90Phase::Dead)
	{
		DeadTimer -= Raw;
		if (DeadTimer <= 0.f)
		{
			AfterPlay();
		}
	}
	if (bClockRunning)
	{
		if (AG90GameState* GS = GetWorld()->GetGameState<AG90GameState>())
		{
			GS->Clock = FMath::Max(0.f, GS->Clock - Raw * SlowMo);
			if (GS->Clock <= 0.f)
			{
				GS->Clock = G90QuarterSeconds;
				GS->Quarter++;
				if (GS->Quarter > 4)
				{
					Phase = EG90Phase::Final;
					bClockRunning = false;
					ShowBanner(TEXT("FINAL"));
				}
			}
		}
	}

	FVector Focus = FVector::ZeroVector;
	if (BallCarrier.IsValid()) Focus = BallCarrier->GetActorLocation();
	else if (Ball) Focus = Ball->GetActorLocation();
	if (Cam)
	{
		Cam->SetFocus(Focus);
	}
	SyncState();
}
