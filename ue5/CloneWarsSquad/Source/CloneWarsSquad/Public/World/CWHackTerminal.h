#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "CWHackTerminal.generated.h"

class UStaticMeshComponent;
class UBoxComponent;
class ACWCloneCharacter;

UCLASS()
class CLONEWARSSQUAD_API ACWHackTerminal : public AActor
{
	GENERATED_BODY()

public:
	ACWHackTerminal();
	virtual void BeginPlay() override;

	void SetProgress(float Value);
	void CompleteHack(ACWCloneCharacter* Hacker);

	UFUNCTION(BlueprintCallable)
	bool TryPlayerHack(APawn* Player);

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UBoxComponent> Collision;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UStaticMeshComponent> Console;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UStaticMeshComponent> Screen;

	UPROPERTY(BlueprintReadOnly)
	bool bHacked = false;

	UPROPERTY(BlueprintReadOnly)
	float Progress = 0.f;
};
