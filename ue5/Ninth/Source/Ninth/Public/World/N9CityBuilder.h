#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "N9CityBuilder.generated.h"

UCLASS()
class NINTH_API AN9CityBuilder : public AActor
{
	GENERATED_BODY()

public:
	AN9CityBuilder();
	virtual void BeginPlay() override;

	void BuildIfNeeded();
	FVector Place(const FString& Name) const;
	FString Hood(const FVector& At) const;

	UPROPERTY() TMap<FString, FVector> Places;
	TArray<float> Avenues;
	TArray<float> Streets;

protected:
	bool LoadLayout(bool bSpawn);
	void BuildFallback();
	void SpawnBox(const FVector& Loc, const FVector& Scale, const FLinearColor& Color, FName Tag, bool bCollision = true, float Emissive = 0.f);

	bool bBuilt = false;
};
