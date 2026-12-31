#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "Core/N9Types.h"
#include "N9Character.generated.h"

class USpringArmComponent;
class UCameraComponent;
class UStaticMeshComponent;
class UInputAction;
class UInputMappingContext;
class AN9Vehicle;
struct FInputActionValue;

UCLASS()
class NINTH_API AN9Character : public ACharacter
{
	GENERATED_BODY()

public:
	AN9Character();
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;
	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;
	virtual float TakeDamage(float DamageAmount, FDamageEvent const& DamageEvent, AController* EventInstigator, AActor* DamageCauser) override;

	void ApplyHero(EN9Hero InHero);
	void TryEnterVehicle();
	void ExitVehicle();
	void Fire();
	void Reload();
	void CycleWeapon();
	void Equip(EN9Weapon Weapon);
	void Hurt(float Amount);
	void GiveWeapon(EN9Weapon Weapon, int32 Ammo);

	UFUNCTION(BlueprintPure) float GetHealth() const { return Health; }
	UFUNCTION(BlueprintPure) bool IsInVehicle() const { return CurrentVehicle != nullptr; }
	UFUNCTION(BlueprintPure) AN9Vehicle* GetVehicle() const { return CurrentVehicle; }

	UPROPERTY(VisibleAnywhere) TObjectPtr<USpringArmComponent> CameraBoom;
	UPROPERTY(VisibleAnywhere) TObjectPtr<UCameraComponent> FollowCamera;
	UPROPERTY() TArray<TObjectPtr<UStaticMeshComponent>> BodyParts;

	UPROPERTY(BlueprintReadOnly) EN9Hero Hero = EN9Hero::Nell;
	UPROPERTY(BlueprintReadOnly) EN9Weapon Weapon = EN9Weapon::Fists;
	UPROPERTY(BlueprintReadOnly) float Health = 100.f;
	UPROPERTY(BlueprintReadOnly) float Armour = 0.f;
	UPROPERTY(BlueprintReadOnly) int32 Mag = 0;
	UPROPERTY() TObjectPtr<AN9Vehicle> CurrentVehicle;

protected:
	void BuildRuntimeInput();
	void Move(const FInputActionValue& Value);
	void Look(const FInputActionValue& Value);
	void StartSprint();
	void StopSprint();
	void ToggleCrouch();
	void JumpPressed();
	void Interact();
	void AimPressed();
	void AimReleased();
	void Attack();
	void SwapHero();
	void RadioNext();
	void Horn();
	void ToggleHigh();

	void TickWeapon(float DeltaSeconds);
	void MeleeHit();
	void HitscanShot();
	FN9WeaponDef DefFor(EN9Weapon W) const;
	int32& ReserveFor(EN9Weapon W);
	bool Owns(EN9Weapon W) const;

	UPROPERTY() TObjectPtr<UInputMappingContext> Mapping;
	UPROPERTY() TObjectPtr<UInputAction> MoveAction;
	UPROPERTY() TObjectPtr<UInputAction> LookAction;
	UPROPERTY() TObjectPtr<UInputAction> JumpAction;
	UPROPERTY() TObjectPtr<UInputAction> SprintAction;
	UPROPERTY() TObjectPtr<UInputAction> CrouchAction;
	UPROPERTY() TObjectPtr<UInputAction> InteractAction;
	UPROPERTY() TObjectPtr<UInputAction> AttackAction;
	UPROPERTY() TObjectPtr<UInputAction> AimAction;
	UPROPERTY() TObjectPtr<UInputAction> ReloadAction;
	UPROPERTY() TObjectPtr<UInputAction> CycleAction;
	UPROPERTY() TObjectPtr<UInputAction> SwapAction;
	UPROPERTY() TObjectPtr<UInputAction> RadioAction;
	UPROPERTY() TObjectPtr<UInputAction> HornAction;
	UPROPERTY() TObjectPtr<UInputAction> HighAction;

	float FireCd = 0.f;
	float ReloadT = 0.f;
	bool bAiming = false;
	bool bSprinting = false;
	int32 AmmoPistol = 0;
	int32 AmmoSmg = 0;
	int32 AmmoShot = 0;
};
