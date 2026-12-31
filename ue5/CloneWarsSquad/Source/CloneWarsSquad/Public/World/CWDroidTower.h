#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Core/CWDamageable.h"
#include "CWDroidTower.generated.h"

class UStaticMeshComponent;
class UBoxComponent;
class UGeometryCollectionComponent;
class UPointLightComponent;
class UNiagaraComponent;

UCLASS()
class CLONEWARSSQUAD_API ACWDroidTower : public AActor, public ICWDamageable
{
	GENERATED_BODY()

public:
	ACWDroidTower();
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

	virtual void ApplyCWDamage(float Amount, AActor* DamageInstigator, const FVector& HitDirection, bool bDeflectedBolt) override;
	virtual bool IsCWAlive() const override { return !bCollapsed; }
	virtual ECWTeam GetCWTeam() const override { return ECWTeam::Separatist; }
	virtual FVector GetCWAimPoint() const override;

	UFUNCTION(BlueprintCallable)
	void ApplyBreachDamage(float Amount, AActor* DamageInstigator);

	UFUNCTION(BlueprintCallable)
	void Collapse();

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UBoxComponent> Collision;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UStaticMeshComponent> IntactMesh;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UGeometryCollectionComponent> Fracture;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UPointLightComponent> FireLight;

	UPROPERTY(BlueprintReadOnly)
	float Health = 400.f;

	UPROPERTY(BlueprintReadOnly)
	bool bCollapsed = false;

protected:
	void SpawnDebris();
	void PlayCollapseFX();

	UPROPERTY()
	TArray<TObjectPtr<UStaticMeshComponent>> Pieces;

	float CollapseAge = 0.f;
};
