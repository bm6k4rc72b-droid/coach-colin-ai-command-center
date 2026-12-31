#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Pawn.h"
#include "G90CameraPawn.generated.h"

class UCameraComponent;
class USpringArmComponent;

UCLASS()
class GRIDIRON90_API AG90CameraPawn : public APawn
{
	GENERATED_BODY()

public:
	AG90CameraPawn();
	virtual void Tick(float DeltaSeconds) override;

	void SetFocus(const FVector& WorldFocus);
	void SetHitCam(bool bHit);
	void AddShake(float Amount);

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<USpringArmComponent> Boom;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UCameraComponent> Camera;

private:
	FVector Focus = FVector::ZeroVector;
	bool bHitCam = false;
	float Shake = 0.f;
};
