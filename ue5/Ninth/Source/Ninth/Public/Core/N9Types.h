#pragma once

#include "CoreMinimal.h"
#include "N9Types.generated.h"

UENUM(BlueprintType)
enum class EN9Hero : uint8
{
	Nell,
	Tino
};

UENUM(BlueprintType)
enum class EN9Weapon : uint8
{
	Fists,
	Bat,
	Kestrel9,
	Stitch,
	Dockhand
};

UENUM(BlueprintType)
enum class EN9Team : uint8
{
	Civilian,
	Player,
	Ally,
	Goon,
	Police
};

UENUM(BlueprintType)
enum class EN9VehicleKind : uint8
{
	Sedan,
	Taxi,
	Hauler,
	Sport,
	Police,
	Moto,
	Box,
	Suv
};

UENUM(BlueprintType)
enum class EN9JobId : uint8
{
	NightShift,
	Repossession,
	PaperRoute,
	LongLens,
	MovingDay,
	SoupAndSigns,
	ParcelNine,
	LastBoat,
	None
};

USTRUCT(BlueprintType)
struct FN9WeaponDef
{
	GENERATED_BODY()

	UPROPERTY() FString Name;
	UPROPERTY() bool bMelee = true;
	UPROPERTY() float Damage = 16.f;
	UPROPERTY() float Gap = 0.35f;
	UPROPERTY() int32 Mag = 0;
	UPROPERTY() float Reload = 1.2f;
	UPROPERTY() float Spread = 0.f;
	UPROPERTY() bool bAuto = false;
	UPROPERTY() int32 Pellets = 1;
};

USTRUCT(BlueprintType)
struct FN9JobDef
{
	GENERATED_BODY()

	UPROPERTY() EN9JobId Id = EN9JobId::None;
	UPROPERTY() FString Name;
	UPROPERTY() FString Who;
	UPROPERTY() FString Brief;
	UPROPERTY() int32 Pay = 0;
	UPROPERTY() FVector Start = FVector::ZeroVector;
};

inline FVector N9FromWeb(float X, float Z, float Y = 0.f)
{
	return FVector(X * 100.f, Z * 100.f, Y * 100.f);
}
