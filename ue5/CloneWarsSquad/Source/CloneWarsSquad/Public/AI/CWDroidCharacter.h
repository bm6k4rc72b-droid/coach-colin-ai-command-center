#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "Core/CWDamageable.h"
#include "Core/CWTypes.h"
#include "CWDroidCharacter.generated.h"

class UStaticMeshComponent;

UCLASS()
class CLONEWARSSQUAD_API ACWDroidCharacter : public ACharacter, public ICWDamageable
{
	GENERATED_BODY()

public:
	ACWDroidCharacter();

	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

	virtual void ApplyCWDamage(float Amount, AActor* DamageInstigator, const FVector& HitDirection, bool bDeflectedBolt) override;
	virtual bool IsCWAlive() const override { return Health > 0.f; }
	virtual ECWTeam GetCWTeam() const override { return ECWTeam::Separatist; }
	virtual FVector GetCWAimPoint() const override;

	void Configure(ECWDroidKind InKind);
	void FireAt(AActor* Target);
	void HearNoise(const FVector& Location, float Loudness);
	void SetAlarmed(bool bInAlarm);

	UFUNCTION(BlueprintPure)
	bool IsAlarmed() const { return bAlarmed; }

	UPROPERTY(BlueprintReadOnly)
	ECWDroidKind Kind = ECWDroidKind::B1;

	UPROPERTY(BlueprintReadOnly)
	float Awareness = 0.f;

	UPROPERTY(BlueprintReadOnly)
	FVector LastKnownThreat = FVector::ZeroVector;

	UPROPERTY(BlueprintReadOnly)
	bool bAlarmed = false;

protected:
	UPROPERTY()
	TArray<TObjectPtr<UStaticMeshComponent>> BodyParts;

	float Health = 40.f;
	float MaxHealth = 40.f;
	float FireCooldown = 0.f;
	float BoltDamage = 9.f;
};
