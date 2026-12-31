#pragma once

#include "CoreMinimal.h"
#include "CWTypes.generated.h"

UENUM(BlueprintType)
enum class ECWTeam : uint8
{
	Republic,
	Separatist,
	Neutral
};

UENUM(BlueprintType)
enum class ECWCloneId : uint8
{
	Rex,
	Cody,
	Echo,
	Fives
};

UENUM(BlueprintType)
enum class ECWOrder : uint8
{
	None,
	Follow,
	Hold,
	Cover,
	Suppress,
	Flank,
	Breach,
	Hack,
	FocusFire,
	Move,
	WeaponsFree,
	HoldFire,
	Status,
	Cancel
};

UENUM(BlueprintType)
enum class ECWSkill : uint8
{
	Aim,
	Stealth,
	Demo,
	Hack,
	Nerve
};

UENUM(BlueprintType)
enum class ECWMissionPath : uint8
{
	Undecided,
	LoudBreach,
	QuietHack
};

UENUM(BlueprintType)
enum class ECWMissionPhase : uint8
{
	Loadout,
	Infiltrate,
	Assault,
	Complete,
	Failed
};

UENUM(BlueprintType)
enum class ECWPlayerKit : uint8
{
	Jedi,
	CloneTrooper
};

UENUM(BlueprintType)
enum class ECWDroidKind : uint8
{
	B1,
	B2,
	Turret
};

UENUM(BlueprintType)
enum class ECWAlarm : uint8
{
	Quiet,
	Suspicious,
	Combat,
	Lockdown
};

USTRUCT(BlueprintType)
struct FCWCloneMind
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, SaveGame)
	ECWCloneId Id = ECWCloneId::Rex;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, SaveGame)
	float Trust = 55.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, SaveGame)
	float Aim = 60.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, SaveGame)
	float Stealth = 50.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, SaveGame)
	float Demo = 40.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, SaveGame)
	float Hack = 40.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, SaveGame)
	float Nerve = 60.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, SaveGame)
	int32 Missions = 0;

	float SkillValue(ECWSkill Skill) const
	{
		switch (Skill)
		{
		case ECWSkill::Aim: return Aim;
		case ECWSkill::Stealth: return Stealth;
		case ECWSkill::Demo: return Demo;
		case ECWSkill::Hack: return Hack;
		default: return Nerve;
		}
	}

	void Train(ECWSkill Skill, float Amount)
	{
		float* Slot = &Nerve;
		switch (Skill)
		{
		case ECWSkill::Aim: Slot = &Aim; break;
		case ECWSkill::Stealth: Slot = &Stealth; break;
		case ECWSkill::Demo: Slot = &Demo; break;
		case ECWSkill::Hack: Slot = &Hack; break;
		default: Slot = &Nerve; break;
		}
		const float Gain = Amount * (1.25f - (*Slot) / 110.f);
		*Slot = FMath::Clamp(*Slot + Gain, 5.f, 100.f);
	}

	void AdjustTrust(float Delta)
	{
		Trust = FMath::Clamp(Trust + Delta, 0.f, 100.f);
	}
};

USTRUCT(BlueprintType)
struct FCWParsedOrder
{
	GENERATED_BODY()

	UPROPERTY(BlueprintReadOnly)
	ECWOrder Order = ECWOrder::None;

	UPROPERTY(BlueprintReadOnly)
	TArray<ECWCloneId> Who;

	UPROPERTY(BlueprintReadOnly)
	bool bWholeSquad = false;

	UPROPERTY(BlueprintReadOnly)
	FString Raw;

	UPROPERTY(BlueprintReadOnly)
	FString ReplyHint;
};

inline FString CWCloneName(ECWCloneId Id)
{
	switch (Id)
	{
	case ECWCloneId::Rex: return TEXT("Rex");
	case ECWCloneId::Cody: return TEXT("Cody");
	case ECWCloneId::Echo: return TEXT("Echo");
	default: return TEXT("Fives");
	}
}

inline FString CWOrderName(ECWOrder Order)
{
	switch (Order)
	{
	case ECWOrder::Follow: return TEXT("FOLLOW");
	case ECWOrder::Hold: return TEXT("HOLD");
	case ECWOrder::Cover: return TEXT("COVER");
	case ECWOrder::Suppress: return TEXT("SUPPRESS");
	case ECWOrder::Flank: return TEXT("FLANK");
	case ECWOrder::Breach: return TEXT("BREACH");
	case ECWOrder::Hack: return TEXT("HACK");
	case ECWOrder::FocusFire: return TEXT("FOCUS FIRE");
	case ECWOrder::Move: return TEXT("MOVE");
	case ECWOrder::WeaponsFree: return TEXT("WEAPONS FREE");
	case ECWOrder::HoldFire: return TEXT("HOLD FIRE");
	case ECWOrder::Status: return TEXT("STATUS");
	case ECWOrder::Cancel: return TEXT("CANCEL");
	default: return TEXT("NONE");
	}
}

inline FLinearColor CWCloneTint(ECWCloneId Id)
{
	switch (Id)
	{
	case ECWCloneId::Rex: return FLinearColor(0.12f, 0.32f, 0.72f);
	case ECWCloneId::Cody: return FLinearColor(0.85f, 0.42f, 0.08f);
	case ECWCloneId::Echo: return FLinearColor(0.18f, 0.42f, 0.78f);
	default: return FLinearColor(0.22f, 0.38f, 0.82f);
	}
}

inline FCWCloneMind CWDefaultMind(ECWCloneId Id)
{
	FCWCloneMind M;
	M.Id = Id;
	M.Trust = 55.f;
	switch (Id)
	{
	case ECWCloneId::Rex:
		M.Aim = 74.f; M.Stealth = 48.f; M.Demo = 52.f; M.Hack = 28.f; M.Nerve = 82.f; M.Trust = 62.f;
		break;
	case ECWCloneId::Cody:
		M.Aim = 70.f; M.Stealth = 50.f; M.Demo = 46.f; M.Hack = 34.f; M.Nerve = 78.f; M.Trust = 60.f;
		break;
	case ECWCloneId::Echo:
		M.Aim = 62.f; M.Stealth = 72.f; M.Demo = 30.f; M.Hack = 84.f; M.Nerve = 58.f; M.Trust = 54.f;
		break;
	default:
		M.Aim = 68.f; M.Stealth = 44.f; M.Demo = 80.f; M.Hack = 26.f; M.Nerve = 76.f; M.Trust = 58.f;
		break;
	}
	return M;
}
