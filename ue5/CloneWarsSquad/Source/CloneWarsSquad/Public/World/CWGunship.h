#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "CWGunship.generated.h"

class UStaticMeshComponent;
class USpotLightComponent;
class USceneComponent;

UCLASS()
class CLONEWARSSQUAD_API ACWGunship : public AActor
{
	GENERATED_BODY()

public:
	ACWGunship();
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

	void SetPatrol(const TArray<FVector>& Points);

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<USceneComponent> Root;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UStaticMeshComponent> Hull;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UStaticMeshComponent> WingL;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UStaticMeshComponent> WingR;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<USpotLightComponent> Searchlight;

	UPROPERTY(BlueprintReadOnly)
	bool bSpottedPlayer = false;

protected:
	bool PlayerInBeam() const;

	TArray<FVector> Patrol;
	int32 PatrolIndex = 0;
	float SpotHold = 0.f;
};
