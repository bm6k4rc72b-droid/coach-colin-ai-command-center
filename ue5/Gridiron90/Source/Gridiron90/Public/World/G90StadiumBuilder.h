#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Core/G90Types.h"
#include "G90StadiumBuilder.generated.h"

class AG90Crowd;

UCLASS()
class GRIDIRON90_API AG90StadiumBuilder : public AActor
{
	GENERATED_BODY()

public:
	AG90StadiumBuilder();
	virtual void BeginPlay() override;

	UFUNCTION(BlueprintCallable, Category = "Gridiron90")
	void BuildIfNeeded();

	UFUNCTION(BlueprintCallable, Category = "Gridiron90")
	void RebuildForStadium(EG90TeamId Stadium);

	UPROPERTY()
	TObjectPtr<AG90Crowd> Crowd;

	UPROPERTY(BlueprintReadOnly)
	EG90TeamId BuiltStadium = EG90TeamId::SF;

protected:
	bool WorldAlreadyBuilt() const;
	void ClearBuilt();
	void EnsureLighting(EG90TeamId Stadium);
	void BuildField(EG90TeamId Stadium);
	void BuildStands(EG90TeamId Stadium);
	void BuildSurroundings(EG90TeamId Stadium);
	void BuildCrowd(EG90TeamId Stadium);
};
