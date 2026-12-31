#pragma once

#include "CoreMinimal.h"
#include "ChaosVehicleWheel.h"
#include "N9VehicleWheel.generated.h"

UCLASS()
class NINTH_API UN9FrontWheel : public UChaosVehicleWheel
{
	GENERATED_BODY()

public:
	UN9FrontWheel();
};

UCLASS()
class NINTH_API UN9RearWheel : public UChaosVehicleWheel
{
	GENERATED_BODY()

public:
	UN9RearWheel();
};
