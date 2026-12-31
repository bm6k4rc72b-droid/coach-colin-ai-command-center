#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Core/CWTypes.h"
#include "CWBlasterBolt.generated.h"

class USphereComponent;
class UStaticMeshComponent;
class UProjectileMovementComponent;
class UPointLightComponent;

UCLASS()
class CLONEWARSSQUAD_API ACWBlasterBolt : public AActor
{
	GENERATED_BODY()

public:
	ACWBlasterBolt();

	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

	void InitBolt(const FVector& Direction, ECWTeam InTeam, AActor* InShooter, float InDamage, float Speed, const FLinearColor& Color);

	UFUNCTION(BlueprintCallable, Category = "CloneWars|Combat")
	void Deflect(AActor* NewShooter, const FVector& NewDirection);

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<USphereComponent> Collision;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UStaticMeshComponent> Mesh;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UProjectileMovementComponent> Movement;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UPointLightComponent> Glow;

	UPROPERTY(BlueprintReadOnly)
	ECWTeam Team = ECWTeam::Separatist;

	UPROPERTY(BlueprintReadOnly)
	float Damage = 12.f;

	UPROPERTY(BlueprintReadOnly)
	bool bDeflected = false;

	TWeakObjectPtr<AActor> Shooter;

protected:
	UFUNCTION()
	void OnHit(UPrimitiveComponent* HitComp, AActor* Other, UPrimitiveComponent* OtherComp, FVector NormalImpulse, const FHitResult& Hit);

	UFUNCTION()
	void OnOverlap(UPrimitiveComponent* Overlapped, AActor* Other, UPrimitiveComponent* OtherComp, int32 BodyIndex, bool bFromSweep, const FHitResult& Sweep);

	void ResolveHit(AActor* Other, const FVector& HitDir);
};
