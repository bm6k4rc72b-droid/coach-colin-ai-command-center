#include "Vehicle/N9VehicleWheel.h"

UN9FrontWheel::UN9FrontWheel()
{
	AxleType = EAxleType::Front;
	bAffectedBySteering = true;
	bAffectedByEngine = true;
	bAffectedByHandbrake = false;
	WheelRadius = 34.f;
	WheelWidth = 22.f;
	MaxSteerAngle = 38.f;
	SuspensionMaxRaise = 8.f;
	SuspensionMaxDrop = 10.f;
	WheelLoadRatio = 0.5f;
	SpringRate = 250.f;
	SpringPreload = 50.f;
	SuspensionDampingRatio = 0.5f;
	SweepShape = ESweepShape::Shapecast;
}

UN9RearWheel::UN9RearWheel()
{
	AxleType = EAxleType::Rear;
	bAffectedBySteering = false;
	bAffectedByEngine = true;
	bAffectedByHandbrake = true;
	WheelRadius = 34.f;
	WheelWidth = 22.f;
	MaxSteerAngle = 0.f;
	SuspensionMaxRaise = 8.f;
	SuspensionMaxDrop = 10.f;
	WheelLoadRatio = 0.5f;
	SpringRate = 250.f;
	SpringPreload = 50.f;
	SuspensionDampingRatio = 0.5f;
	SweepShape = ESweepShape::Shapecast;
}
