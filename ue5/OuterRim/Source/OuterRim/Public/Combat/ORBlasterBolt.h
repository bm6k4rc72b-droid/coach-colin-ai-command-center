#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Core/ORTypes.h"
#include "ORBlasterBolt.generated.h"

class USphereComponent;
class UStaticMeshComponent;
class UPointLightComponent;
class UProjectileMovementComponent;

UCLASS()
class OUTERRIM_API AORBlasterBolt : public AActor
{
	GENERATED_BODY()

public:
	AORBlasterBolt();
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

	void InitBolt(const FVector& Direction, EORTeam InTeam, AActor* InShooter, float InDamage, float Speed, const FLinearColor& Color);
	void Deflect(AActor* NewShooter, const FVector& NewDir, bool bPerfect);

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<USphereComponent> Collision;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UStaticMeshComponent> Mesh;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UPointLightComponent> Glow;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UProjectileMovementComponent> Movement;

	EORTeam Team = EORTeam::Separatist;
	TWeakObjectPtr<AActor> Shooter;
	float Damage = 12.f;
	bool bDeflected = false;

protected:
	UFUNCTION()
	void OnHit(UPrimitiveComponent* HitComp, AActor* Other, UPrimitiveComponent* OtherComp, FVector NormalImpulse, const FHitResult& Hit);

	UFUNCTION()
	void OnOverlap(UPrimitiveComponent* Overlapped, AActor* Other, UPrimitiveComponent* OtherComp, int32 BodyIndex, bool bFromSweep, const FHitResult& Sweep);
};
