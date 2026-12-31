#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Pawn.h"
#include "Core/CWDamageable.h"
#include "CWTurret.generated.h"

class UStaticMeshComponent;
class USphereComponent;

UCLASS()
class CLONEWARSSQUAD_API ACWTurret : public APawn, public ICWDamageable
{
	GENERATED_BODY()

public:
	ACWTurret();
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

	virtual void ApplyCWDamage(float Amount, AActor* DamageInstigator, const FVector& HitDirection, bool bDeflectedBolt) override;
	virtual bool IsCWAlive() const override { return Health > 0.f; }
	virtual ECWTeam GetCWTeam() const override { return ECWTeam::Separatist; }
	virtual FVector GetCWAimPoint() const override;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<USphereComponent> Collision;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UStaticMeshComponent> BaseMesh;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UStaticMeshComponent> BarrelMesh;

protected:
	float Health = 90.f;
	float FireCooldown = 0.f;
};
