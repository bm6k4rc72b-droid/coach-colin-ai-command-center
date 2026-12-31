#include "FX/CWExplosionShake.h"
#include "Shakes/WaveOscillatorCameraShakePattern.h"

UCWExplosionShake::UCWExplosionShake(const FObjectInitializer& ObjectInitializer)
	: Super(ObjectInitializer)
{
	UWaveOscillatorCameraShakePattern* Pattern = ObjectInitializer.CreateDefaultSubobject<UWaveOscillatorCameraShakePattern>(this, TEXT("Wave"));
	Pattern->Duration = 0.85f;
	Pattern->BlendInTime = 0.05f;
	Pattern->BlendOutTime = 0.35f;
	Pattern->X.Amplitude = 12.f;
	Pattern->X.Frequency = 18.f;
	Pattern->Y.Amplitude = 10.f;
	Pattern->Y.Frequency = 16.f;
	Pattern->Z.Amplitude = 14.f;
	Pattern->Z.Frequency = 20.f;
	Pattern->Pitch.Amplitude = 2.4f;
	Pattern->Pitch.Frequency = 14.f;
	Pattern->Yaw.Amplitude = 2.0f;
	Pattern->Yaw.Frequency = 12.f;
	SetRootShakePattern(Pattern);
}
