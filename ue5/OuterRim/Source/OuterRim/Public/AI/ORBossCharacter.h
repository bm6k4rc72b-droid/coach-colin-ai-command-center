#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "Core/ORDamageable.h"
#include "Core/ORTypes.h"
#include "ORBossCharacter.generated.h"

UCLASS()
class OUTERRIM_API AORBossCharacter : public ACharacter, public IORDamageable
{
	GENERATED_BODY()

public:
	AORBossCharacter();
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;
	void Configure(EORBossId InBoss);

	virtual void ApplyORDamage(const FORHitInfo& Hit, AActor* DamageInstigator) override;
	virtual bool IsORAlive() const override { return Health > 0.f; }
	virtual EORTeam GetORTeam() const override { return EORTeam::Separatist; }
	virtual FVector GetORAimPoint() const override;

	UPROPERTY()
	TArray<TObjectPtr<UStaticMeshComponent>> BodyParts;

	EORBossId BossId = EORBossId::Ventress;
	float Health = 330.f;
	float MaxHealth = 330.f;
	FString DisplayName;

protected:
	void Attack(APawn* Prey);
	float AttackCooldown = 1.2f;
	int32 ArmIndex = 0;
};
