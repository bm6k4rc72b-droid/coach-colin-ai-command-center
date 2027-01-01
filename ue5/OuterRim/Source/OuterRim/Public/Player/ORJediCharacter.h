#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "Core/ORDamageable.h"
#include "Core/ORTypes.h"
#include "ORJediCharacter.generated.h"

class USpringArmComponent;
class UCameraComponent;
class UStaticMeshComponent;
class USkeletalMeshComponent;
class UPointLightComponent;
class UInputAction;
class UAnimMontage;
class UInputMappingContext;
class AORBlasterBolt;
class AORSaberThrow;
struct FInputActionValue;

UCLASS()
class OUTERRIM_API AORJediCharacter : public ACharacter, public IORDamageable
{
	GENERATED_BODY()

public:
	AORJediCharacter();

	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;
	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;
	virtual void Landed(const FHitResult& Hit) override;
	virtual void Jump() override;

	virtual void ApplyORDamage(const FORHitInfo& Hit, AActor* DamageInstigator) override;
	virtual bool IsORAlive() const override { return Health > 0.f; }
	virtual EORTeam GetORTeam() const override { return EORTeam::Republic; }
	virtual FVector GetORAimPoint() const override;

	void TryDeflectBolt(AORBlasterBolt* Bolt);
	void ApplyJedi(EORJediId Id);
	void NotifyMissionStarted();
	void NotifySaberReturned();
	void SetCombatEnabled(bool bEnabled);
	void RespawnAt(const FVector& Location);

	UFUNCTION(BlueprintPure)
	float GetHealth() const { return Health; }
	UFUNCTION(BlueprintPure)
	float GetMaxHealth() const { return MaxHealth; }
	UFUNCTION(BlueprintPure)
	float GetForce() const { return Force; }
	UFUNCTION(BlueprintPure)
	float GetMaxForce() const { return MaxForce; }
	UFUNCTION(BlueprintPure)
	float GetStamina() const { return Stamina; }
	UFUNCTION(BlueprintPure)
	float GetFury() const { return FuryMeter; }
	UFUNCTION(BlueprintPure)
	int32 GetBacta() const { return Bacta; }
	UFUNCTION(BlueprintPure)
	bool IsGuarding() const { return bGuarding; }
	UFUNCTION(BlueprintPure)
	bool IsSaberOn() const { return bSaberOn; }
	UFUNCTION(BlueprintPure)
	EORJediId GetJediId() const { return JediId; }
	UFUNCTION(BlueprintPure)
	FString GetJediName() const;
	UFUNCTION(BlueprintPure)
	bool IsWheelOpen() const { return bWheelOpen; }
	UFUNCTION(BlueprintPure)
	EORPower GetWheelPower() const { return WheelPower; }
	UFUNCTION(BlueprintPure)
	bool IsCombatEnabled() const { return bCombatEnabled; }

	void ConfirmLoadout();

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly)
	TObjectPtr<USpringArmComponent> CameraBoom;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly)
	TObjectPtr<UCameraComponent> FollowCamera;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UPointLightComponent> SaberLight;

protected:
	void BuildRuntimeInput();
	void RebuildLook();
	void Move(const FInputActionValue& Value);
	void Look(const FInputActionValue& Value);
	void StartSprint();
	void StopSprint();
	void AttackPressed();
	void AttackReleased();
	void GuardPressed();
	void GuardReleased();
	void Dodge();
	void LockOn();
	void ForcePush();
	void PullPressed();
	void PullReleased();
	void LightningPressed();
	void LightningReleased();
	void ThrowSaber();
	void BarrierPressed();
	void BarrierReleased();
	void Fury();
	void BactaHeal();
	void ToggleSaber();
	void ToggleView();
	void WheelPressed();
	void WheelReleased();
	void Rend();
	void SwitchJedi();

	void TickCombo(float DeltaSeconds);
	void TickForce(float DeltaSeconds);
	void TickHeld(float DeltaSeconds);
	void PerformSaberHit(bool bHeavy);
	void ApplyForceImpulse(const FVector& Origin, const FVector& Dir, float Radius, float Strength, bool bPull);
	AActor* FindForceTarget() const;
	AActor* FindLockTarget() const;
	void HitStop(float Seconds);
	void ShakeCam();
	void UseWheelPower();

	UPROPERTY()
	TObjectPtr<UInputMappingContext> Mapping;
	UPROPERTY() TObjectPtr<UInputAction> MoveAction;
	UPROPERTY() TObjectPtr<UInputAction> LookAction;
	UPROPERTY() TObjectPtr<UInputAction> JumpAction;
	UPROPERTY() TObjectPtr<UInputAction> SprintAction;
	UPROPERTY() TObjectPtr<UInputAction> AttackAction;
	UPROPERTY() TObjectPtr<UInputAction> GuardAction;
	UPROPERTY() TObjectPtr<UInputAction> GuardAltAction;
	UPROPERTY() TObjectPtr<UInputAction> DodgeAction;
	UPROPERTY() TObjectPtr<UInputAction> LockAction;
	UPROPERTY() TObjectPtr<UInputAction> PushAction;
	UPROPERTY() TObjectPtr<UInputAction> PullAction;
	UPROPERTY() TObjectPtr<UInputAction> LightningAction;
	UPROPERTY() TObjectPtr<UInputAction> ThrowAction;
	UPROPERTY() TObjectPtr<UInputAction> BarrierAction;
	UPROPERTY() TObjectPtr<UInputAction> FuryAction;
	UPROPERTY() TObjectPtr<UInputAction> BactaAction;
	UPROPERTY() TObjectPtr<UInputAction> IgniteAction;
	UPROPERTY() TObjectPtr<UInputAction> ViewAction;
	UPROPERTY() TObjectPtr<UInputAction> WheelAction;
	UPROPERTY() TObjectPtr<UInputAction> RendAction;
	UPROPERTY() TObjectPtr<UInputAction> SwitchAction;

	UPROPERTY()
	TArray<TObjectPtr<UStaticMeshComponent>> BodyParts;

	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> SaberHilt;
	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> SaberBlade;
	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> SaberGlow;
	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> BarrierMesh;
	UPROPERTY()
	TObjectPtr<UStaticMeshComponent> TrailMesh;

	UPROPERTY()
	TWeakObjectPtr<AActor> HeldActor;
	UPROPERTY()
	TWeakObjectPtr<AActor> LockTarget;
	UPROPERTY()
	TObjectPtr<AORSaberThrow> ThrownSaber;

	EORJediId JediId = EORJediId::Anakin;
	EORSaberForm Form = EORSaberForm::DjemSo;
	EORPower WheelPower = EORPower::ForceHeal;
	FLinearColor SaberColor = FLinearColor(0.18f, 0.55f, 1.f);

	float Health = 100.f;
	float MaxHealth = 100.f;
	float Force = 100.f;
	float MaxForce = 100.f;
	float Stamina = 100.f;
	float MaxStamina = 100.f;
	float FuryMeter = 0.f;
	float FuryTime = 0.f;
	int32 Bacta = 2;
	int32 ComboIndex = 0;
	int32 JumpsUsed = 0;

	float ComboTimer = 0.f;
	float AttackLock = 0.f;
	float AttackHold = 0.f;
	float GuardAge = 0.f;
	float DodgeTimer = 0.f;
	float DodgeCooldown = 0.f;
	float Invuln = 0.f;
	float PushCharge = 0.f;
	float LightningTick = 0.f;
	float BarrierAmount = 0.f;
	float HitStopLeft = 0.f;
	float RendCooldown = 0.f;

	bool bSprinting = false;
	bool bGuarding = false;
	bool bSaberOn = false;
	bool bThirdPerson = true;
	bool bDodging = false;
	bool bLightning = false;
	bool bBarrier = false;
	bool bWheelOpen = false;
	bool bCombatEnabled = false;
	bool bAttackHeld = false;
	bool bPushHeld = false;
	bool bSaberThrown = false;
	FVector DodgeDir = FVector::ForwardVector;
	void PlayHeroMontage(const TCHAR* Path, float PlayRate = 1.f, bool bHoldPose = false);
	void StopHeroMontage();
	void ResolvePendingSaberHit();
	void UpdateSaberVisibility();

	UPROPERTY() TObjectPtr<UAnimMontage> GuardMontage;
	float PendingHitDelay = -1.f;
	bool bPendingHeavy = false;
	bool bGuardPoseHeld = false;
};
