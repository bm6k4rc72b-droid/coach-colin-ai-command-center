#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Core/G90Types.h"
#include "G90Crowd.generated.h"

class UInstancedStaticMeshComponent;

UCLASS()
class GRIDIRON90_API AG90Crowd : public AActor
{
	GENERATED_BODY()

public:
	AG90Crowd();
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

	void BuildCrowd(EG90TeamId Stadium, bool bHighQuality);
	void SetHype(float InHype);
	void React(float Burst);

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UInstancedStaticMeshComponent> Bodies;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UInstancedStaticMeshComponent> Heads;

private:
	TArray<FTransform> RestBodies;
	TArray<FTransform> RestHeads;
	TArray<float> Phase;
	float Hype = 0.25f;
	float ReactTimer = 0.f;
	float Time = 0.f;
};
