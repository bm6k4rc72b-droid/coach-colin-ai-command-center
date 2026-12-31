#include "FX/G90HitShake.h"
#include "Shakes/WaveOscillatorCameraShakePattern.h"

UG90HitShake::UG90HitShake(const FObjectInitializer& ObjectInitializer)
	: Super(ObjectInitializer)
{
	UWaveOscillatorCameraShakePattern* Pattern = ObjectInitializer.CreateDefaultSubobject<UWaveOscillatorCameraShakePattern>(this, TEXT("Wave"));
	Pattern->Duration = 0.7f;
	Pattern->BlendInTime = 0.04f;
	Pattern->BlendOutTime = 0.28f;
	Pattern->X.Amplitude = 14.f;
	Pattern->X.Frequency = 20.f;
	Pattern->Y.Amplitude = 12.f;
	Pattern->Y.Frequency = 18.f;
	Pattern->Z.Amplitude = 16.f;
	Pattern->Z.Frequency = 22.f;
	Pattern->Pitch.Amplitude = 2.8f;
	Pattern->Pitch.Frequency = 16.f;
	Pattern->Yaw.Amplitude = 2.2f;
	Pattern->Yaw.Frequency = 14.f;
	SetRootShakePattern(Pattern);
}
