#pragma once

#include "CoreMinimal.h"
#include "Kismet/BlueprintFunctionLibrary.h"
#include "Core/CWTypes.h"
#include "CWOrderParser.generated.h"

UCLASS()
class CLONEWARSSQUAD_API UCWOrderParser : public UBlueprintFunctionLibrary
{
	GENERATED_BODY()

public:
	UFUNCTION(BlueprintCallable, Category = "CloneWars|Orders")
	static FCWParsedOrder Parse(const FString& Text);

	static bool ContainsWord(const FString& Hay, const TCHAR* Needle);
};
