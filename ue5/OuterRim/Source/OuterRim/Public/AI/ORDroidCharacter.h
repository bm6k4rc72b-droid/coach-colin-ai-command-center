#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "Core/ORDamageable.h"
#include "Core/ORTypes.h"
#include "ORDroidCharacter.generated.h"

UCLASS()
class OUTERRIM_API AORDroidCharacter : public ACharacter, public IORDamageable
{
	GENERATED_BODY()

public:
	AORDroidCharacter();
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

	void Configure(EORDroidKind InKind);
	void StunFor(float Seconds);
	void OverrideFor(float Seconds);
	void Dismember();

	virtual void ApplyORDamage(const FORHitInfo& Hit, AActor* DamageInstigator) override;
	virtual bool IsORAlive() const override { return Health > 0.f && !bDead; }
	virtual EORTeam GetORTeam() const override { return Team; }
	virtual FVector GetORAimPoint() const override;

	UPROPERTY()
	TArray<TObjectPtr<UStaticMeshComponent>> BodyParts;

	EORDroidKind Kind = EORDroidKind::B1;
	EORTeam Team = EORTeam::Separatist;
	float Health = 72.f;
	float MaxHealth = 72.f;

protected:
	void RebuildBody();
	void FireBolt();
	void Die(const FORHitInfo& Hit);
	APawn* FindPrey() const;

	float FireCooldown = 0.f;
	float StunLeft = 0.f;
	float OverrideLeft = 0.f;
	float Dissolve = 0.f;
	bool bDead = false;
	bool bShield = false;
};
