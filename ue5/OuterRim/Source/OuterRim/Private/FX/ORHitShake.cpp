#include "FX/ORHitShake.h"
#include "Shakes/WaveOscillatorCameraShakePattern.h"

UORHitShake::UORHitShake(const FObjectInitializer& ObjectInitializer)
	: Super(ObjectInitializer)
{
	UWaveOscillatorCameraShakePattern* Pattern = ObjectInitializer.CreateDefaultSubobject<UWaveOscillatorCameraShakePattern>(this, TEXT("Wave"));
	Pattern->Duration = 0.28f;
	Pattern->BlendInTime = 0.02f;
	Pattern->BlendOutTime = 0.16f;
	Pattern->X.Amplitude = 6.f;
	Pattern->X.Frequency = 22.f;
	Pattern->Y.Amplitude = 5.f;
	Pattern->Y.Frequency = 18.f;
	Pattern->Z.Amplitude = 7.f;
	Pattern->Z.Frequency = 20.f;
	Pattern->Pitch.Amplitude = 1.4f;
	Pattern->Pitch.Frequency = 16.f;
	Pattern->Yaw.Amplitude = 1.1f;
	Pattern->Yaw.Frequency = 14.f;
	SetRootShakePattern(Pattern);
}
