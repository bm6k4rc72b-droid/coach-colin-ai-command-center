#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "CWWorldBuilder.generated.h"

UCLASS()
class CLONEWARSSQUAD_API ACWWorldBuilder : public AActor
{
	GENERATED_BODY()

public:
	ACWWorldBuilder();
	virtual void BeginPlay() override;

	UFUNCTION(BlueprintCallable, Category = "CloneWars|World")
	void BuildIfNeeded();

	UPROPERTY(BlueprintReadOnly)
	FVector PlayerSpawn = FVector(-6200.f, 0.f, 140.f);

	UPROPERTY(BlueprintReadOnly)
	FVector TowerLocation = FVector(2800.f, 200.f, 900.f);

	UPROPERTY(BlueprintReadOnly)
	FVector TerminalLocation = FVector(4200.f, -2600.f, 80.f);

	UPROPERTY(BlueprintReadOnly)
	FVector FoundryLocation = FVector(4600.f, -2800.f, 40.f);

protected:
	bool WorldAlreadyBuilt() const;
	void EnsureLighting();
	void BuildDesert();
	void BuildCover();
	void BuildFoundry();
	void BuildGameplayActors();
	void BuildNavBounds();
};
