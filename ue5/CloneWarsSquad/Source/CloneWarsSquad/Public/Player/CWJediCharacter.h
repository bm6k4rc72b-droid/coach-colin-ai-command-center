#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "Core/CWDamageable.h"
#include "Core/CWTypes.h"
#include "CWJediCharacter.generated.h"

class USpringArmComponent;
class UCameraComponent;
class UStaticMeshComponent;
class UInputAction;
class UInputMappingContext;
class ACWBlasterBolt;
struct FInputActionValue;

UCLASS()
class CLONEWARSSQUAD_API ACWJediCharacter : public ACharacter, public ICWDamageable
{
	GENERATED_BODY()

public:
	ACWJediCharacter();

	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;
	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;
	virtual void Landed(const FHitResult& Hit) override;

	virtual void ApplyCWDamage(float Amount, AActor* DamageInstigator, const FVector& HitDirection, bool bDeflectedBolt) override;
	virtual bool IsCWAlive() const override { return Health > 0.f; }
	virtual ECWTeam GetCWTeam() const override { return ECWTeam::Republic; }
	virtual FVector GetCWAimPoint() const override;

	void TryDeflectBolt(ACWBlasterBolt* Bolt);
	void ApplyKit(ECWPlayerKit Kit);
	void NotifyMissionStarted();

	UFUNCTION(BlueprintPure)
	float GetHealth() const { return Health; }

	UFUNCTION(BlueprintPure)
	float GetMaxHealth() const { return MaxHealth; }

	UFUNCTION(BlueprintPure)
	int32 GetAmmo() const { return bCloneKit ? Ammo : 0; }

	UFUNCTION(BlueprintPure)
	bool IsCloneKit() const { return bCloneKit; }

	UFUNCTION(BlueprintPure)
	bool IsDeflecting() const { return bDeflectHeld; }

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly)
	TObjectPtr<USpringArmComponent> CameraBoom;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly)
	TObjectPtr<UCameraComponent> FollowCamera;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UStaticMeshComponent> SaberBlade;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UStaticMeshComponent> BlasterMesh;

protected:
	void BuildRuntimeInput();
	void RebuildBody();
	void Move(const FInputActionValue& Value);
	void Look(const FInputActionValue& Value);
	void StartSprint();
	void StopSprint();
	void ToggleCrouch();
	void Dodge();
	void AttackPressed();
	void DeflectPressed();
	void DeflectReleased();
	void ForcePush();
	void FireBlaster();
	void SwapKit();
	void JumpPressed();

	void TickCombo(float DeltaSeconds);
	void TickDodge(float DeltaSeconds);
	void PerformSaberHit();
	void SpawnBolt(const FVector& Dir, float Damage, const FLinearColor& Color);

	UPROPERTY()
	TObjectPtr<UInputMappingContext> Mapping;

	UPROPERTY()
	TObjectPtr<UInputAction> MoveAction;
	UPROPERTY()
	TObjectPtr<UInputAction> LookAction;
	UPROPERTY()
	TObjectPtr<UInputAction> JumpAction;
	UPROPERTY()
	TObjectPtr<UInputAction> SprintAction;
	UPROPERTY()
	TObjectPtr<UInputAction> CrouchAction;
	UPROPERTY()
	TObjectPtr<UInputAction> DodgeAction;
	UPROPERTY()
	TObjectPtr<UInputAction> AttackAction;
	UPROPERTY()
	TObjectPtr<UInputAction> DeflectAction;
	UPROPERTY()
	TObjectPtr<UInputAction> ForceAction;
	UPROPERTY()
	TObjectPtr<UInputAction> FireAction;
	UPROPERTY()
	TObjectPtr<UInputAction> SwapAction;

	UPROPERTY()
	TArray<TObjectPtr<UStaticMeshComponent>> BodyParts;

	float Health = 140.f;
	float MaxHealth = 140.f;
	int32 Ammo = 180;
	int32 ComboIndex = 0;
	float ComboTimer = 0.f;
	float AttackLock = 0.f;
	float DodgeTimer = 0.f;
	float DodgeCooldown = 0.f;
	float ForceCooldown = 0.f;
	float FireCooldown = 0.f;
	float DeflectWindow = 0.f;
	float Invuln = 0.f;
	bool bSprinting = false;
	bool bDeflectHeld = false;
	bool bCloneKit = false;
	bool bDodging = false;
	FVector DodgeDir = FVector::ForwardVector;
};
