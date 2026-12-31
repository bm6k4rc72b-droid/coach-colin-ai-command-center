#pragma once

#include "CoreMinimal.h"
#include "G90Types.generated.h"

static constexpr float G90YardCm = 91.44f;
static constexpr float G90FieldHalfWidth = 26.6665f * G90YardCm;
static constexpr float G90GoalX = 50.f * G90YardCm;
static constexpr float G90EndX = 60.f * G90YardCm;
static constexpr float G90QuarterSeconds = 300.f;

UENUM(BlueprintType)
enum class EG90TeamId : uint8
{
	SF,
	DEN
};

UENUM(BlueprintType)
enum class EG90Phase : uint8
{
	Title,
	Select,
	Call,
	Presnap,
	Live,
	Dead,
	Kickoff,
	Final
};

UENUM(BlueprintType)
enum class EG90PlayKind : uint8
{
	Run,
	Pass,
	Kickoff,
	Punt,
	FieldGoal,
	Pat
};

UENUM(BlueprintType)
enum class EG90Route : uint8
{
	None,
	Go,
	Slant,
	Curl,
	Flat,
	Out,
	Post,
	Corner,
	Seam,
	Drag,
	Hitch,
	Block
};

UENUM(BlueprintType)
enum class EG90Role : uint8
{
	QB,
	RB,
	FB,
	WR1,
	WR2,
	TE,
	OL0,
	OL1,
	OL2,
	OL3,
	OL4,
	DL0,
	DL1,
	DL2,
	LB0,
	LB1,
	LB2,
	LB3,
	DB0,
	DB1,
	DB2,
	DB3,
	K,
	KR
};

USTRUCT(BlueprintType)
struct FG90TeamInfo
{
	GENERATED_BODY()

	UPROPERTY(BlueprintReadOnly) EG90TeamId Id = EG90TeamId::SF;
	UPROPERTY(BlueprintReadOnly) FString City;
	UPROPERTY(BlueprintReadOnly) FString Name;
	UPROPERTY(BlueprintReadOnly) FString Abbr;
	UPROPERTY(BlueprintReadOnly) FString Coach;
	UPROPERTY(BlueprintReadOnly) FString Record;
	UPROPERTY(BlueprintReadOnly) FString Home;
	UPROPERTY(BlueprintReadOnly) FLinearColor Primary = FLinearColor::Red;
	UPROPERTY(BlueprintReadOnly) FLinearColor Secondary = FLinearColor::Yellow;
	UPROPERTY(BlueprintReadOnly) FLinearColor Helmet = FLinearColor::Yellow;
	UPROPERTY(BlueprintReadOnly) FLinearColor Number = FLinearColor::White;
	UPROPERTY(BlueprintReadOnly) FLinearColor Road = FLinearColor::White;
	UPROPERTY(BlueprintReadOnly) FLinearColor RoadNumber = FLinearColor::Red;
	UPROPERTY(BlueprintReadOnly) FLinearColor Pants = FLinearColor::Gray;
	UPROPERTY(BlueprintReadOnly) FLinearColor Socks = FLinearColor::Red;
};

USTRUCT(BlueprintType)
struct FG90PlayerRec
{
	GENERATED_BODY()

	UPROPERTY(BlueprintReadOnly) FString Pos;
	UPROPERTY(BlueprintReadOnly) int32 Num = 0;
	UPROPERTY(BlueprintReadOnly) FString Name;
	UPROPERTY(BlueprintReadOnly) int32 Spd = 50;
	UPROPERTY(BlueprintReadOnly) int32 Acc = 50;
	UPROPERTY(BlueprintReadOnly) int32 Agi = 50;
	UPROPERTY(BlueprintReadOnly) int32 Str = 50;
	UPROPERTY(BlueprintReadOnly) int32 Awr = 50;
	UPROPERTY(BlueprintReadOnly) int32 Skill = 50;
};

USTRUCT(BlueprintType)
struct FG90OffPlay
{
	GENERATED_BODY()

	UPROPERTY(BlueprintReadOnly) FName Id;
	UPROPERTY(BlueprintReadOnly) FString Name;
	UPROPERTY(BlueprintReadOnly) FString Form;
	UPROPERTY(BlueprintReadOnly) EG90PlayKind Kind = EG90PlayKind::Run;
	UPROPERTY(BlueprintReadOnly) int32 Hole = 0;
	UPROPERTY(BlueprintReadOnly) int32 Drop = 0;
	UPROPERTY(BlueprintReadOnly) bool bPlayAction = false;
	UPROPERTY(BlueprintReadOnly) TArray<EG90Route> Routes;
};

USTRUCT(BlueprintType)
struct FG90DefPlay
{
	GENERATED_BODY()

	UPROPERTY(BlueprintReadOnly) FName Id;
	UPROPERTY(BlueprintReadOnly) FString Name;
	UPROPERTY(BlueprintReadOnly) FString Form;
	UPROPERTY(BlueprintReadOnly) int32 Cover = 3;
	UPROPERTY(BlueprintReadOnly) bool bBlitz = false;
};

inline EG90TeamId G90Other(EG90TeamId Team)
{
	return Team == EG90TeamId::SF ? EG90TeamId::DEN : EG90TeamId::SF;
}

inline bool G90IsOffenseRole(EG90Role Role)
{
	return Role <= EG90Role::OL4 || Role == EG90Role::K;
}

inline bool G90IsSkillRole(EG90Role Role)
{
	return Role == EG90Role::WR1 || Role == EG90Role::WR2 || Role == EG90Role::TE || Role == EG90Role::RB || Role == EG90Role::FB;
}

inline FString G90DownSuffix(int32 Down)
{
	if (Down == 1) return TEXT("st");
	if (Down == 2) return TEXT("nd");
	if (Down == 3) return TEXT("rd");
	return TEXT("th");
}

inline FString G90FormatClock(float Seconds)
{
	const int32 S = FMath::Max(0, FMath::FloorToInt(Seconds));
	return FString::Printf(TEXT("%d:%02d"), S / 60, S % 60);
}
