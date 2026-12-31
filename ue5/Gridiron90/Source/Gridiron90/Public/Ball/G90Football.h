#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "G90Football.generated.h"

class UStaticMeshComponent;
class USphereComponent;

UCLASS()
class GRIDIRON90_API AG90Football : public AActor
{
	GENERATED_BODY()

public:
	AG90Football();
	virtual void Tick(float DeltaSeconds) override;

	void Place(const FVector& Location);
	void AttachToCarrier(AActor* Carrier);
	void ThrowToward(const FVector& From, const FVector& Target, const FVector& TargetVel, float ThrowSkill);
	void Kick(const FVector& From, const FVector& Velocity);
	void Drop();

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<USphereComponent> Collision;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UStaticMeshComponent> Mesh;

	UPROPERTY(BlueprintReadOnly)
	bool bLive = false;

	UPROPERTY(BlueprintReadOnly)
	bool bInAir = false;

	UPROPERTY()
	TWeakObjectPtr<AActor> Carrier;
};
