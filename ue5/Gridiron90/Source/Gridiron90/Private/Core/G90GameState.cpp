#include "Core/G90GameState.h"

AG90GameState::AG90GameState()
{
	PrimaryActorTick.bCanEverTick = false;
}

void AG90GameState::AddScore(EG90TeamId Team, int32 Pts)
{
	if (Team == EG90TeamId::SF)
	{
		ScoreSF += Pts;
	}
	else
	{
		ScoreDEN += Pts;
	}
}
