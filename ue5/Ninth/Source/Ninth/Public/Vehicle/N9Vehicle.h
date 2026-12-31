#pragma once

#include "CoreMinimal.h"
#include "WheeledVehiclePawn.h"
#include "Core/N9Types.h"
#include "N9Vehicle.generated.h"

class UBoxComponent;
class UStaticMeshComponent;
class UChaosWheeledVehicleMovementComponent;
class AN9Character;

UCLASS()
class NINTH_API AN9Vehicle : public AWheeledVehiclePawn
{
	GENERATED_BODY()

public:
	AN9Vehicle();
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;
	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;

	void SetupKind(EN9VehicleKind InKind, const FLinearColor& Paint);
	void Enter(AN9Character* Who);
	void Exit();
	void ApplyDrive(float Throttle, float Steer, float Brake, bool bHandbrake);
	void Hurt(float Amount);
	void Repair();

	UFUNCTION(BlueprintPure) float GetSpeedCms() const;
	UFUNCTION(BlueprintPure) bool IsWrecked() const { return Health <= 0.f; }

	UPROPERTY(BlueprintReadOnly) EN9VehicleKind Kind = EN9VehicleKind::Sedan;
	UPROPERTY(BlueprintReadOnly) float Health = 100.f;
	UPROPERTY(BlueprintReadOnly) float MaxHealth = 100.f;
	UPROPERTY(BlueprintReadOnly) bool bOccupied = false;
	UPROPERTY(BlueprintReadOnly) bool bPolice = false;
	UPROPERTY(BlueprintReadOnly) bool bTraffic = false;
	UPROPERTY(BlueprintReadOnly) bool bSiren = false;
	UPROPERTY() TObjectPtr<AN9Character> Driver;

	UPROPERTY(VisibleAnywhere) TObjectPtr<UBoxComponent> FallbackBody;
	UPROPERTY(VisibleAnywhere) TObjectPtr<UStaticMeshComponent> ChassisMesh;
	UPROPERTY(VisibleAnywhere) TObjectPtr<UStaticMeshComponent> CabinMesh;
	UPROPERTY() TArray<TObjectPtr<UStaticMeshComponent>> WheelMeshes;

	FVector TrafficTarget = FVector::ZeroVector;
	int32 RoadA = 0;
	int32 RoadB = 1;
	float Cruise = 1100.f;

protected:
	void BuildFallbackBody();
	void TickFallback(float DeltaSeconds);
	void TickDamageSmoke();
	bool HasChaosMesh() const;

	float FallbackSpeed = 0.f;
	float FallbackSteer = 0.f;
	float ThrottleIn = 0.f;
	float SteerIn = 0.f;
	float BrakeIn = 0.f;
	bool bHandbrake = false;
	bool bFallback = true;
	float SmokeT = 0.f;
};
