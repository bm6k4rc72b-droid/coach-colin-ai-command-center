#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "Core/N9Types.h"
#include "N9Pedestrian.generated.h"

UCLASS()
class NINTH_API AN9Pedestrian : public ACharacter
{
	GENERATED_BODY()

public:
	AN9Pedestrian();
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

	void SetupLook(const FLinearColor& Cloth);
	void Scare(const FVector& From);
	void KnockDown(const FVector& Impulse);
	void SetFightTarget(AActor* Target);

	UPROPERTY() TArray<TObjectPtr<UStaticMeshComponent>> BodyParts;
	UPROPERTY(BlueprintReadOnly) EN9Team Team = EN9Team::Civilian;
	UPROPERTY(BlueprintReadOnly) float Health = 50.f;
	UPROPERTY(BlueprintReadOnly) bool bDown = false;
	UPROPERTY() TWeakObjectPtr<AActor> FightTarget;

	FVector WalkTarget = FVector::ZeroVector;
	float FleeT = 0.f;
	float DownT = 0.f;
};
