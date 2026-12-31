#pragma once

#include "CoreMinimal.h"
#include "Kismet/BlueprintFunctionLibrary.h"
#include "Core/G90Types.h"
#include "G90PlayAI.generated.h"

class AG90FootballPlayer;
class AG90MatchDirector;

UCLASS()
class GRIDIRON90_API UG90PlayAI : public UBlueprintFunctionLibrary
{
	GENERATED_BODY()

public:
	static FVector RouteTarget(const AG90FootballPlayer* Player, float LosX, int32 Dir);
	static FVector PursuitPoint(const AG90FootballPlayer* Defender, const AG90FootballPlayer* Carrier, float LookAhead);
	static void TickOffense(AG90FootballPlayer* Player, AG90MatchDirector* Match, float DeltaSeconds);
	static void TickDefense(AG90FootballPlayer* Player, AG90MatchDirector* Match, float DeltaSeconds);
	static AG90FootballPlayer* BestOpenReceiver(AG90MatchDirector* Match);
};
