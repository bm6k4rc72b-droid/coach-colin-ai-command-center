#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "Core/G90Types.h"
#include "G90FootballPlayer.generated.h"

class UStaticMeshComponent;
class UTextRenderComponent;
class UPhysicalAnimationComponent;
class UPhysicsConstraintComponent;
class USkeletalMeshComponent;

UCLASS()
class GRIDIRON90_API AG90FootballPlayer : public ACharacter
{
	GENERATED_BODY()

public:
	AG90FootballPlayer();
	virtual void Tick(float DeltaSeconds) override;
	virtual void BeginPlay() override;

	void SetupPlayer(EG90TeamId InTeam, EG90Role InRole, const FG90PlayerRec& Rec, bool bHomeJersey);
	void ResetForPlay(const FVector& Location, float Yaw);
	void DriveToward(const FVector& Target, float Speed, float DeltaSeconds);
	void UserDrive(const FVector2D& Axis, bool bSprint, float DeltaSeconds);
	void FaceYaw(float Yaw);
	void StartRagdoll(const FVector& Impulse, float BlendSeconds);
	void RecoverFromHit();
	void TryAssignImportedArt();

	UFUNCTION(BlueprintPure, Category = "Gridiron90")
	FVector GetPlanarVelocity() const;

	UPROPERTY(BlueprintReadOnly) EG90TeamId Team = EG90TeamId::SF;
	UPROPERTY(BlueprintReadOnly) EG90Role PositionRole = EG90Role::QB;
	UPROPERTY(BlueprintReadOnly) FG90PlayerRec Rec;
	UPROPERTY(BlueprintReadOnly) EG90Route Route = EG90Route::None;
	UPROPERTY(BlueprintReadOnly) float RouteTime = 0.f;
	UPROPERTY(BlueprintReadOnly) float RouteSide = 1.f;
	UPROPERTY() TWeakObjectPtr<AG90FootballPlayer> CoverTarget;
	UPROPERTY(BlueprintReadOnly) bool bHasBall = false;
	UPROPERTY(BlueprintReadOnly) bool bRagdoll = false;
	UPROPERTY(BlueprintReadOnly) bool bDown = false;
	UPROPERTY(BlueprintReadOnly) float DownTime = 0.f;
	UPROPERTY(BlueprintReadOnly) float Juke = 0.f;
	UPROPERTY(BlueprintReadOnly) float JukeCd = 0.f;
	UPROPERTY(BlueprintReadOnly) bool bDiving = false;
	UPROPERTY(BlueprintReadOnly) float PhysBlend = 0.f;

	UPROPERTY()
	TArray<TObjectPtr<UStaticMeshComponent>> BodyParts;

	UPROPERTY()
	TObjectPtr<UTextRenderComponent> NumberPlate;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UPhysicalAnimationComponent> PhysicalAnimation;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<USkeletalMeshComponent> OptionalBody;

protected:
	void AnimateStride(float DeltaSeconds);
	void BuildConstraints();
	void ClearConstraints();
	void ApplyPhysicalBlend(float DeltaSeconds);

	UPROPERTY()
	TArray<TObjectPtr<UPhysicsConstraintComponent>> Constraints;

	float Stride = 0.f;
	float BlendTarget = 0.f;
	float RecoverTimer = 0.f;
	TArray<FTransform> RestRel;
};
