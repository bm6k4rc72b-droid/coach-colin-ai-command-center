#include "Core/CWOrderParser.h"

bool UCWOrderParser::ContainsWord(const FString& Hay, const TCHAR* Needle)
{
	return Hay.Contains(Needle, ESearchCase::IgnoreCase);
}

FCWParsedOrder UCWOrderParser::Parse(const FString& Text)
{
	FCWParsedOrder Out;
	Out.Raw = Text.TrimStartAndEnd();
	const FString S = Out.Raw.ToLower();
	if (S.IsEmpty())
	{
		return Out;
	}

	auto Take = [&](ECWCloneId Id, const TCHAR* A, const TCHAR* B = nullptr)
	{
		if (ContainsWord(S, A) || (B && ContainsWord(S, B)))
		{
			Out.Who.AddUnique(Id);
		}
	};
	Take(ECWCloneId::Rex, TEXT("rex"));
	Take(ECWCloneId::Cody, TEXT("cody"), TEXT("codi"));
	Take(ECWCloneId::Echo, TEXT("echo"));
	Take(ECWCloneId::Fives, TEXT("fives"), TEXT("five"));

	Out.bWholeSquad = Out.Who.Num() == 0
		|| ContainsWord(S, TEXT("squad"))
		|| ContainsWord(S, TEXT("everyone"))
		|| ContainsWord(S, TEXT("team"))
		|| ContainsWord(S, TEXT("all of you"));

	if (ContainsWord(S, TEXT("status")) || ContainsWord(S, TEXT("sitrep")) || ContainsWord(S, TEXT("report")))
	{
		Out.Order = ECWOrder::Status;
	}
	else if (ContainsWord(S, TEXT("cancel")) || ContainsWord(S, TEXT("as you were")) || ContainsWord(S, TEXT("stand down")))
	{
		Out.Order = ECWOrder::Cancel;
	}
	else if (ContainsWord(S, TEXT("weapons free")) || ContainsWord(S, TEXT("open fire")) || ContainsWord(S, TEXT("go loud")))
	{
		Out.Order = ECWOrder::WeaponsFree;
	}
	else if (ContainsWord(S, TEXT("hold fire")) || ContainsWord(S, TEXT("weapons hold")) || ContainsWord(S, TEXT("cease fire")))
	{
		Out.Order = ECWOrder::HoldFire;
	}
	else if (ContainsWord(S, TEXT("breach")) || ContainsWord(S, TEXT("rocket")) || ContainsWord(S, TEXT("blow"))
		|| ContainsWord(S, TEXT("collapse")) || ContainsWord(S, TEXT("bring down")) || ContainsWord(S, TEXT("demolish")))
	{
		Out.Order = ECWOrder::Breach;
	}
	else if (ContainsWord(S, TEXT("hack")) || ContainsWord(S, TEXT("terminal")) || ContainsWord(S, TEXT("console"))
		|| ContainsWord(S, TEXT("disable")) || ContainsWord(S, TEXT("override")))
	{
		Out.Order = ECWOrder::Hack;
	}
	else if (ContainsWord(S, TEXT("flank")) || ContainsWord(S, TEXT("go around")) || ContainsWord(S, TEXT("from the side")))
	{
		Out.Order = ECWOrder::Flank;
	}
	else if (ContainsWord(S, TEXT("suppress")) || ContainsWord(S, TEXT("covering fire")) || ContainsWord(S, TEXT("keep them down"))
		|| ContainsWord(S, TEXT("focus fire")) || ContainsWord(S, TEXT("focus")))
	{
		Out.Order = ContainsWord(S, TEXT("focus")) ? ECWOrder::FocusFire : ECWOrder::Suppress;
	}
	else if (ContainsWord(S, TEXT("cover")) || ContainsWord(S, TEXT("covering")))
	{
		Out.Order = ECWOrder::Cover;
	}
	else if (ContainsWord(S, TEXT("hold")) || ContainsWord(S, TEXT("stay")) || ContainsWord(S, TEXT("wait here")))
	{
		Out.Order = ECWOrder::Hold;
	}
	else if (ContainsWord(S, TEXT("follow")) || ContainsWord(S, TEXT("on me")) || ContainsWord(S, TEXT("form up"))
		|| ContainsWord(S, TEXT("regroup")))
	{
		Out.Order = ECWOrder::Follow;
	}
	else if (ContainsWord(S, TEXT("move")) || ContainsWord(S, TEXT("go to")) || ContainsWord(S, TEXT("advance")))
	{
		Out.Order = ECWOrder::Move;
	}

	if (Out.Order == ECWOrder::Breach && Out.Who.Num() == 0)
	{
		Out.Who.Add(ECWCloneId::Fives);
		Out.bWholeSquad = false;
	}
	if (Out.Order == ECWOrder::Hack && Out.Who.Num() == 0)
	{
		Out.Who.Add(ECWCloneId::Echo);
		Out.bWholeSquad = false;
	}

	return Out;
}
