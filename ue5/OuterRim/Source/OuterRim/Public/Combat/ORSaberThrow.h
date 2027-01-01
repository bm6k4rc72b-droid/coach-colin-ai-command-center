#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "ORSaberThrow.generated.h"

class USphereComponent;
class UStaticMeshComponent;
class AORJediCharacter;

UCLASS()
class OUTERRIM_API AORSaberThrow : public AActor
{
	GENERATED_BODY()

public:
	AORSaberThrow();
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

	void Launch(AORJediCharacter* InOwner, const FVector& Direction, const FLinearColor& Color);

protected:
	UPROPERTY(VisibleAnywhere)
	TObjectPtr<USphereComponent> Collision;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UStaticMeshComponent> Blade;

	TWeakObjectPtr<AORJediCharacter> Jedi;
	FVector FlyDir = FVector::ForwardVector;
	float Age = 0.f;
	bool bReturning = false;
	TSet<TWeakObjectPtr<AActor>> HitActors;
};
