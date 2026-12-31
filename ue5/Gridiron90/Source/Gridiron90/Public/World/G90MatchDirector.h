#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Core/G90Types.h"
#include "G90MatchDirector.generated.h"

class AG90FootballPlayer;
class AG90Football;
class AG90StadiumBuilder;
class AG90CameraPawn;
class AG90Crowd;
class AG90GameState;

UCLASS()
class GRIDIRON90_API AG90MatchDirector : public AActor
{
	GENERATED_BODY()

public:
	AG90MatchDirector();
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

	void StartExhibition(EG90TeamId UserTeam);
	void SelectPlay(int32 Index);
	void SnapOrKick();
	void ThrowToSlot(int32 Slot);
	void SwitchDefender();
	void Juke();
	void Dive();
	void SetUserAxis(const FVector2D& Axis, bool bSprint);
	void ToggleHighQuality();

	AG90FootballPlayer* FindRole(EG90TeamId Team, EG90Role Role) const;
	AG90FootballPlayer* Carrier() const { return BallCarrier.Get(); }
	AG90Football* GetBall() const { return Ball; }
	const TArray<TObjectPtr<AG90FootballPlayer>>& GetPlayers() const { return Players; }
	float LosX() const;
	float YardSpot(const FVector& Loc) const;
	bool UserOnOffense() const;
	EG90Phase GetPhase() const { return Phase; }
	const FG90OffPlay& GetOffPlay() const { return OffPlay; }
	const FG90DefPlay& GetDefPlay() const { return DefPlay; }

	UPROPERTY(BlueprintReadOnly) EG90TeamId UserTeam = EG90TeamId::SF;
	UPROPERTY(BlueprintReadOnly) EG90TeamId HomeTeam = EG90TeamId::SF;
	UPROPERTY(BlueprintReadOnly) EG90TeamId Possession = EG90TeamId::DEN;
	UPROPERTY(BlueprintReadOnly) int32 DriveDir = 1;
	UPROPERTY(BlueprintReadOnly) float BallOn = 35.f;
	UPROPERTY(BlueprintReadOnly) int32 Down = 1;
	UPROPERTY(BlueprintReadOnly) int32 ToGo = 10;
	UPROPERTY(BlueprintReadOnly) FString Banner;

protected:
	void SyncState();
	void ShowBanner(const FString& Line);
	void ClearPlayers();
	void Lineup(bool bKickoff);
	void AssignRoutes();
	void CpuPick();
	void BeginCall();
	void StartKickoff();
	void KickNow();
	void TickLive(float DeltaSeconds);
	void TickBall(float DeltaSeconds);
	void CheckTackle();
	void Tackle(AG90FootballPlayer* Defender, AG90FootballPlayer* BallCarrierActor, bool bForce);
	void EndPlay(const FString& Why, const FVector& Spot);
	void AfterPlay();
	void ScoreTD();
	void ScoreSafety();
	void ChangePoss(float Spot);
	void KickoffBy(EG90TeamId KickingTeam);
	void CatchBall(AG90FootballPlayer* Player);
	AG90FootballPlayer* SpawnPlayer(EG90TeamId Team, EG90Role Role, bool bOffense);
	void PossessCamera();

	UPROPERTY() TArray<TObjectPtr<AG90FootballPlayer>> Players;
	UPROPERTY() TObjectPtr<AG90Football> Ball;
	UPROPERTY() TObjectPtr<AG90StadiumBuilder> Stadium;
	UPROPERTY() TWeakObjectPtr<AG90FootballPlayer> BallCarrier;
	UPROPERTY() TWeakObjectPtr<AG90FootballPlayer> Controlled;
	UPROPERTY() TWeakObjectPtr<AG90FootballPlayer> ThrownTarget;
	UPROPERTY() TObjectPtr<AG90CameraPawn> Cam;

	EG90Phase Phase = EG90Phase::Title;
	FG90OffPlay OffPlay;
	FG90DefPlay DefPlay;
	FVector2D UserAxis = FVector2D::ZeroVector;
	bool bSprint = false;
	bool bClockRunning = false;
	float DeadTimer = 0.f;
	float PendingSpot = 35.f;
	float PendingGain = 0.f;
	float BannerTime = 0.f;
	float SlowMo = 1.f;
	bool bKickThrown = false;
	FVector BallVel = FVector::ZeroVector;
};
