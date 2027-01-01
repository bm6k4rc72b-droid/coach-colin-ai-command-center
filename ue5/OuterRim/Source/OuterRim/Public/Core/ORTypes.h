#pragma once

#include "CoreMinimal.h"
#include "ORTypes.generated.h"

UENUM(BlueprintType)
enum class EORTeam : uint8
{
	Republic,
	Separatist,
	Neutral
};

UENUM(BlueprintType)
enum class EORJediId : uint8
{
	Anakin,
	ObiWan
};

UENUM(BlueprintType)
enum class EORSaberForm : uint8
{
	DjemSo,
	Soresu
};

UENUM(BlueprintType)
enum class EORDroidKind : uint8
{
	B1,
	B1Shield,
	B1Marksman,
	B2,
	Droideka,
	Commando
};

UENUM(BlueprintType)
enum class EORBossId : uint8
{
	Ventress,
	Dooku,
	Grievous
};

UENUM(BlueprintType)
enum class EORCloneId : uint8
{
	Rex,
	Cody,
	Trooper501,
	Trooper212
};

UENUM(BlueprintType)
enum class EORPower : uint8
{
	ForceHeal,
	DroidOverride,
	ForceStasis,
	ForceSlam,
	SeekerSparks,
	LAATStrike
};

UENUM(BlueprintType)
enum class EORMissionPhase : uint8
{
	Loadout,
	Ignite,
	Tunnel,
	Span,
	Ventress,
	Gap,
	Court,
	Grievous,
	Hub,
	Campaign,
	Victory
};

USTRUCT(BlueprintType)
struct FORHitInfo
{
	GENERATED_BODY()

	UPROPERTY()
	float Amount = 0.f;

	UPROPERTY()
	bool bSaber = false;

	UPROPERTY()
	bool bHeavy = false;

	UPROPERTY()
	bool bBolt = false;

	UPROPERTY()
	bool bForce = false;

	UPROPERTY()
	bool bLightning = false;

	UPROPERTY()
	bool bRend = false;

	UPROPERTY()
	FVector Direction = FVector::ForwardVector;
};
