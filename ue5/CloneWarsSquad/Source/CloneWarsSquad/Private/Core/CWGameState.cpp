#include "Core/CWGameState.h"
#include "CloneWarsSquad.h"

ACWGameState::ACWGameState()
{
	PrimaryActorTick.bCanEverTick = false;
}

void ACWGameState::SetAlarm(ECWAlarm NewAlarm)
{
	if (Alarm == NewAlarm)
	{
		return;
	}
	Alarm = NewAlarm;
	UE_LOG(LogCloneWars, Log, TEXT("Alarm -> %d"), static_cast<int32>(Alarm));
	OnAlarmChanged.Broadcast(Alarm);
}

void ACWGameState::RaiseAlarm(ECWAlarm AtLeast)
{
	if (static_cast<uint8>(Alarm) < static_cast<uint8>(AtLeast))
	{
		SetAlarm(AtLeast);
	}
}

void ACWGameState::SetObjective(const FString& Title, const FString& Detail, const FVector& Location)
{
	ObjectiveTitle = Title;
	ObjectiveDetail = Detail;
	ObjectiveLocation = Location;
}

void ACWGameState::Caption(const FString& Line)
{
	LastOrderCaption = Line;
	OnCaption.Broadcast(Line);
}
