#include "AI/G90PlayAI.h"
#include "Player/G90FootballPlayer.h"
#include "World/G90MatchDirector.h"
#include "Ball/G90Football.h"
#include "GameFramework/CharacterMovementComponent.h"

FVector UG90PlayAI::RouteTarget(const AG90FootballPlayer* Player, float LosX, int32 Dir)
{
	if (!Player)
	{
		return FVector::ZeroVector;
	}
	const float T = Player->RouteTime;
	const float Side = Player->RouteSide;
	const FVector Loc = Player->GetActorLocation();
	const float Y = Loc.Y;
	switch (Player->Route)
	{
	case EG90Route::Go:
		return FVector(LosX + Dir * (6.f + T * 9.f) * G90YardCm, Y, Loc.Z);
	case EG90Route::Slant:
		if (T < 0.45f) return FVector(LosX + Dir * (2.f + T * 8.f) * G90YardCm, Y, Loc.Z);
		return FVector(LosX + Dir * (6.f + (T - 0.45f) * 6.f) * G90YardCm, Y - Side * (T - 0.45f) * 10.f * G90YardCm, Loc.Z);
	case EG90Route::Curl:
		if (T < 0.7f) return FVector(LosX + Dir * (3.f + T * 8.f) * G90YardCm, Y, Loc.Z);
		return FVector(LosX + Dir * 8.f * G90YardCm, Y, Loc.Z);
	case EG90Route::Flat:
		return FVector(LosX + Dir * (1.f + T * 2.f) * G90YardCm, Y + Side * T * 8.f * G90YardCm, Loc.Z);
	case EG90Route::Out:
		if (T < 0.5f) return FVector(LosX + Dir * (2.f + T * 8.f) * G90YardCm, Y, Loc.Z);
		return FVector(LosX + Dir * 6.f * G90YardCm, Y + Side * (T - 0.5f) * 12.f * G90YardCm, Loc.Z);
	case EG90Route::Post:
		if (T < 0.55f) return FVector(LosX + Dir * (3.f + T * 9.f) * G90YardCm, Y, Loc.Z);
		return FVector(LosX + Dir * (8.f + (T - 0.55f) * 8.f) * G90YardCm, Y - Side * (T - 0.55f) * 10.f * G90YardCm, Loc.Z);
	case EG90Route::Corner:
		if (T < 0.55f) return FVector(LosX + Dir * (3.f + T * 9.f) * G90YardCm, Y, Loc.Z);
		return FVector(LosX + Dir * (8.f + (T - 0.55f) * 8.f) * G90YardCm, Y + Side * (T - 0.55f) * 10.f * G90YardCm, Loc.Z);
	case EG90Route::Seam:
		return FVector(LosX + Dir * (4.f + T * 9.f) * G90YardCm, Y * 0.4f, Loc.Z);
	case EG90Route::Drag:
		return FVector(LosX + Dir * 3.f * G90YardCm, Y - Side * T * 10.f * G90YardCm, Loc.Z);
	case EG90Route::Hitch:
		return FVector(LosX + Dir * FMath::Min(5.f, 2.f + T * 6.f) * G90YardCm, Y, Loc.Z);
	default:
		return Loc + FVector(Dir * 4.f * G90YardCm, 0.f, 0.f);
	}
}

FVector UG90PlayAI::PursuitPoint(const AG90FootballPlayer* Defender, const AG90FootballPlayer* Carrier, float LookAhead)
{
	if (!Defender || !Carrier)
	{
		return FVector::ZeroVector;
	}
	const FVector Def = Defender->GetActorLocation();
	const FVector Car = Carrier->GetActorLocation();
	const FVector Vel = Carrier->GetPlanarVelocity();
	const float Dist = FVector::Dist2D(Def, Car);
	const float Speed = FMath::Max(280.f, Defender->GetCharacterMovement() ? 420.f + Defender->Rec.Spd * 2.4f : 500.f);
	const float T = FMath::Clamp(Dist / Speed, 0.08f, LookAhead);
	return Car + Vel * T;
}

void UG90PlayAI::TickOffense(AG90FootballPlayer* Player, AG90MatchDirector* Match, float DeltaSeconds)
{
	if (!Player || !Match || Player->bRagdoll || Player->bDown)
	{
		return;
	}
	const float Los = Match->LosX();
	const int32 Dir = Match->DriveDir;
	const FG90OffPlay& Play = Match->GetOffPlay();
	AG90FootballPlayer* Car = Match->Carrier();
	const float Z = Player->GetActorLocation().Z;

	if (Player->PositionRole == EG90Role::QB)
	{
		if (Play.Kind == EG90PlayKind::Pass && Car == Player)
		{
			const float Drop = static_cast<float>(Play.Drop > 0 ? Play.Drop : 5);
			Player->DriveToward(FVector(Los - Dir * Drop * G90YardCm, 0.f, Z), 420.f, DeltaSeconds);
			Player->FaceYaw(Dir > 0 ? 0.f : 180.f);
			if (!Match->UserOnOffense() && FMath::Abs(Player->GetActorLocation().X - (Los - Dir * Drop * G90YardCm)) < 70.f)
			{
				if (AG90FootballPlayer* Rec = BestOpenReceiver(Match))
				{
					const int32 Slot = Rec->PositionRole == EG90Role::WR1 ? 1 : Rec->PositionRole == EG90Role::WR2 ? 2 : Rec->PositionRole == EG90Role::TE ? 3 : Rec->PositionRole == EG90Role::RB ? 4 : 5;
					Match->ThrowToSlot(Slot);
				}
			}
		}
		else if (Play.Kind == EG90PlayKind::Run && Car == Player)
		{
			if (AG90FootballPlayer* RB = Match->FindRole(Player->Team, Play.Id == TEXT("counter") ? EG90Role::FB : EG90Role::RB))
			{
				Player->DriveToward(RB->GetActorLocation(), 340.f, DeltaSeconds);
			}
		}
		return;
	}

	if (Player->PositionRole == EG90Role::RB || Player->PositionRole == EG90Role::FB || Player->PositionRole == EG90Role::KR)
	{
		if (Car == Player)
		{
			Player->DriveToward(FVector(Player->GetActorLocation().X + Dir * 12.f * G90YardCm, Player->GetActorLocation().Y * 0.25f, Z), 640.f, DeltaSeconds);
		}
		else if (Play.Kind == EG90PlayKind::Run)
		{
			Player->DriveToward(FVector(Los + Dir * 1.5f * G90YardCm, Play.Hole * 2.2f * G90YardCm, Z), 540.f, DeltaSeconds);
		}
		else
		{
			Player->RouteTime += DeltaSeconds;
			Player->DriveToward(RouteTarget(Player, Los, Dir), 560.f, DeltaSeconds);
		}
		return;
	}

	if (Player->PositionRole == EG90Role::WR1 || Player->PositionRole == EG90Role::WR2 || Player->PositionRole == EG90Role::TE)
	{
		Player->RouteTime += DeltaSeconds;
		Player->DriveToward(RouteTarget(Player, Los, Dir), 620.f, DeltaSeconds);
		return;
	}

	if (Player->PositionRole >= EG90Role::OL0 && Player->PositionRole <= EG90Role::OL4)
	{
		AG90FootballPlayer* Best = nullptr;
		float BestD = 1.e9f;
		for (AG90FootballPlayer* Other : Match->GetPlayers())
		{
			if (!Other || Other->Team == Player->Team)
			{
				continue;
			}
			const float D = FVector::Dist2D(Other->GetActorLocation(), Player->GetActorLocation());
			if (D < BestD)
			{
				BestD = D;
				Best = Other;
			}
		}
		if (Best)
		{
			const float BlockSpeed = Play.Kind == EG90PlayKind::Pass ? 240.f : 360.f;
			FVector Aim = Best->GetActorLocation();
			if (Play.Kind == EG90PlayKind::Run)
			{
				Aim.Y += Play.Hole * 80.f;
			}
			Player->DriveToward(Aim, BlockSpeed, DeltaSeconds);
		}
	}
}

void UG90PlayAI::TickDefense(AG90FootballPlayer* Player, AG90MatchDirector* Match, float DeltaSeconds)
{
	if (!Player || !Match || Player->bRagdoll || Player->bDown)
	{
		return;
	}
	const float Los = Match->LosX();
	const int32 Dir = Match->DriveDir;
	const FG90DefPlay& Play = Match->GetDefPlay();
	AG90FootballPlayer* Car = Match->Carrier();
	AG90Football* Ball = Match->GetBall();
	const float Z = Player->GetActorLocation().Z;
	const FVector Target = Car ? Car->GetActorLocation() : (Ball && Ball->bLive ? Ball->GetActorLocation() : FVector(Los, 0, Z));

	if (Player->PositionRole >= EG90Role::DL0 && Player->PositionRole <= EG90Role::DL2)
	{
		if (Car || (Ball && Ball->bLive))
		{
			Player->DriveToward(PursuitPoint(Player, Car, 0.55f), 540.f, DeltaSeconds);
		}
		else
		{
			Player->DriveToward(FVector(Los - Dir * 20.f, Player->GetActorLocation().Y, Z), 300.f, DeltaSeconds);
		}
		return;
	}

	if (Player->PositionRole >= EG90Role::LB0 && Player->PositionRole <= EG90Role::LB3)
	{
		if (Play.bBlitz && (Car || (Ball && Ball->bLive)))
		{
			Player->DriveToward(PursuitPoint(Player, Car, 0.45f), 600.f, DeltaSeconds);
		}
		else if (Car)
		{
			const bool bPassPlay = Match->GetOffPlay().Kind == EG90PlayKind::Pass;
			const bool bFill = !bPassPlay || FVector::Dist2D(Car->GetActorLocation(), FVector(Los, 0, Z)) < 8.f * G90YardCm || Car->PositionRole != EG90Role::QB;
			if (bFill || (Car->bHasBall && Car->PositionRole != EG90Role::QB))
			{
				Player->DriveToward(PursuitPoint(Player, Car, 0.5f), 560.f, DeltaSeconds);
			}
			else
			{
				Player->DriveToward(FVector(Los + Dir * 5.f * G90YardCm, Player->GetActorLocation().Y * 0.7f, Z), 420.f, DeltaSeconds);
			}
		}
		else
		{
			Player->DriveToward(FVector(Los + Dir * 5.f * G90YardCm, Player->GetActorLocation().Y * 0.7f, Z), 420.f, DeltaSeconds);
		}
		return;
	}

	if (Player->PositionRole >= EG90Role::DB0 && Player->PositionRole <= EG90Role::DB3)
	{
		if (Car && FVector::Dist2D(Car->GetActorLocation(), Player->GetActorLocation()) < 8.f * G90YardCm && Car->PositionRole != EG90Role::QB)
		{
			Player->DriveToward(PursuitPoint(Player, Car, 0.4f), 640.f, DeltaSeconds);
			return;
		}
		if (Ball && Ball->bInAir)
		{
			Player->DriveToward(Ball->GetActorLocation(), 640.f, DeltaSeconds);
			return;
		}
		if (AG90FootballPlayer* Cover = Player->CoverTarget.Get())
		{
			if (Play.Cover == 1)
			{
				Player->DriveToward(Cover->GetActorLocation() - FVector(Dir * 1.2f * G90YardCm, 0.f, 0.f), 620.f, DeltaSeconds);
			}
			else
			{
				const float Depth = Play.Cover == 2 ? 10.f : 12.f;
				FVector Zone = Cover->GetActorLocation();
				Zone.X = (Dir > 0) ? FMath::Max(Zone.X, Los + Dir * Depth * G90YardCm) : FMath::Min(Zone.X, Los + Dir * Depth * G90YardCm);
				Zone.Y *= 0.6f;
				Player->DriveToward(Zone, 540.f, DeltaSeconds);
				Player->FaceYaw(Dir > 0 ? 180.f : 0.f);
			}
		}
	}
}

AG90FootballPlayer* UG90PlayAI::BestOpenReceiver(AG90MatchDirector* Match)
{
	if (!Match)
	{
		return nullptr;
	}
	AG90FootballPlayer* Best = nullptr;
	float Score = -1.f;
	for (AG90FootballPlayer* Rec : Match->GetPlayers())
	{
		if (!Rec || Rec->Team != Match->Possession || !G90IsSkillRole(Rec->PositionRole))
		{
			continue;
		}
		float Near = 99999.f;
		for (AG90FootballPlayer* Def : Match->GetPlayers())
		{
			if (Def && Def->Team != Rec->Team)
			{
				Near = FMath::Min(Near, FVector::Dist2D(Def->GetActorLocation(), Rec->GetActorLocation()));
			}
		}
		const float S = Near + Rec->Rec.Skill * 4.f;
		if (S > Score)
		{
			Score = S;
			Best = Rec;
		}
	}
	return Best;
}
