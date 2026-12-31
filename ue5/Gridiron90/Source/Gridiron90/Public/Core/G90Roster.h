#pragma once

#include "CoreMinimal.h"
#include "Kismet/BlueprintFunctionLibrary.h"
#include "Core/G90Types.h"
#include "G90Roster.generated.h"

UCLASS()
class GRIDIRON90_API UG90Roster : public UBlueprintFunctionLibrary
{
	GENERATED_BODY()

public:
	UFUNCTION(BlueprintPure, Category = "Gridiron90")
	static FG90TeamInfo Team(EG90TeamId Id);

	static const TArray<FG90PlayerRec>& Roster(EG90TeamId Id);
	static const FG90PlayerRec* Find(EG90TeamId Id, int32 Num);
	static int32 StarterNum(EG90TeamId Id, EG90Role Role);

	static const TArray<FG90OffPlay>& OffensePlays();
	static const TArray<FG90DefPlay>& DefensePlays();
	static const FG90OffPlay* FindOff(FName Id);
	static const FG90DefPlay* FindDef(FName Id);
};
