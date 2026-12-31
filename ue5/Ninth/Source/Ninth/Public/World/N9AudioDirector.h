#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "N9AudioDirector.generated.h"

UCLASS()
class NINTH_API AN9AudioDirector : public AActor
{
	GENERATED_BODY()

public:
	AN9AudioDirector();
	virtual void Tick(float DeltaSeconds) override;

	void PlayHook(FName Hook, const FVector& At);
	void SetRadio(int32 Index);
	void CycleRadio();

	UPROPERTY(BlueprintReadOnly) int32 Station = 1;
	UPROPERTY(BlueprintReadOnly) FString StationName = TEXT("99.1 Low Tide");

	static const TArray<FString>& Stations();
};
