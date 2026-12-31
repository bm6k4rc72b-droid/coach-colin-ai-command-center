#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "Core/CWDamageable.h"
#include "Core/CWTypes.h"
#include "CWCloneCharacter.generated.h"

class UStaticMeshComponent;
class ACWSquadAIController;

UCLASS()
class CLONEWARSSQUAD_API ACWCloneCharacter : public ACharacter, public ICWDamageable
{
	GENERATED_BODY()

public:
	ACWCloneCharacter();

	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

	virtual void ApplyCWDamage(float Amount, AActor* DamageInstigator, const FVector& HitDirection, bool bDeflectedBolt) override;
	virtual bool IsCWAlive() const override { return Health > 0.f && !bDown; }
	virtual ECWTeam GetCWTeam() const override { return ECWTeam::Republic; }
	virtual FVector GetCWAimPoint() const override;

	void Configure(ECWCloneId InId, const FCWCloneMind& InMind);
	void SetTaskLabel(const FString& Label);
	void FireAt(AActor* Target);
	void FireRocketAt(const FVector& Target);
	bool TryHack(AActor* Terminal, float DeltaSeconds);
	void ResetHack();

	UFUNCTION(BlueprintPure)
	FString GetDisplayName() const { return CWCloneName(CloneId); }

	UFUNCTION(BlueprintPure)
	FString GetTaskLabel() const { return TaskLabel; }

	UFUNCTION(BlueprintPure)
	float GetHealth() const { return Health; }

	UFUNCTION(BlueprintPure)
	float GetMaxHealth() const { return MaxHealth; }

	UPROPERTY(BlueprintReadOnly)
	ECWCloneId CloneId = ECWCloneId::Rex;

	UPROPERTY(BlueprintReadOnly)
	FCWCloneMind Mind;

	UPROPERTY(BlueprintReadOnly)
	ECWOrder CurrentOrder = ECWOrder::Follow;

	UPROPERTY(BlueprintReadOnly)
	bool bDown = false;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UStaticMeshComponent> Rifle;

	float HackProgress = 0.f;

protected:
	UPROPERTY()
	TArray<TObjectPtr<UStaticMeshComponent>> BodyParts;

	float Health = 110.f;
	float MaxHealth = 110.f;
	float FireCooldown = 0.f;
	float DownTimer = 0.f;
	FString TaskLabel = TEXT("With you");
};
