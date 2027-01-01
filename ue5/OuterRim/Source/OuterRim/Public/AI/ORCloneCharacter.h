#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "Core/ORDamageable.h"
#include "Core/ORTypes.h"
#include "ORCloneCharacter.generated.h"

UCLASS()
class OUTERRIM_API AORCloneCharacter : public ACharacter, public IORDamageable
{
	GENERATED_BODY()

public:
	AORCloneCharacter();
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;
	void Configure(EORCloneId InId);

	virtual void ApplyORDamage(const FORHitInfo& Hit, AActor* DamageInstigator) override;
	virtual bool IsORAlive() const override { return Health > 0.f; }
	virtual EORTeam GetORTeam() const override { return EORTeam::Republic; }
	virtual FVector GetORAimPoint() const override;

	UPROPERTY()
	TArray<TObjectPtr<UStaticMeshComponent>> BodyParts;

	EORCloneId CloneId = EORCloneId::Rex;
	float Health = 90.f;

protected:
	void FireBolt();
	float FireCooldown = 0.f;
};
