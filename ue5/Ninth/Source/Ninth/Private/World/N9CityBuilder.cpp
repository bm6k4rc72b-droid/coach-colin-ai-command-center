#include "World/N9CityBuilder.h"
#include "Core/N9Visuals.h"
#include "Core/N9Types.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "Dom/JsonObject.h"
#include "Kismet/GameplayStatics.h"

AN9CityBuilder::AN9CityBuilder()
{
	PrimaryActorTick.bCanEverTick = false;
}

void AN9CityBuilder::BeginPlay()
{
	Super::BeginPlay();
	BuildIfNeeded();
}

FVector AN9CityBuilder::Place(const FString& Name) const
{
	if (const FVector* Found = Places.Find(Name))
	{
		return *Found;
	}
	return FVector::ZeroVector;
}

FString AN9CityBuilder::Hood(const FVector& At) const
{
	const float X = At.X / 100.f;
	const float Z = At.Y / 100.f;
	if (Z > 410.f) return TEXT("The Harbor");
	if (X < -345.f) return TEXT("West Piers");
	if (X > 345.f) return TEXT("East Water");
	if (Z < -100.f && X < -110.f) return TEXT("Cloister Heights");
	if (X > -110.f && X < 110.f && Z < -180.f) return TEXT("The Meadow");
	if (Z < -100.f) return TEXT("Orchard Hill");
	if (Z < 80.f && FMath::Abs(X) < 120.f) return TEXT("Crossing Square");
	if (Z < 80.f) return TEXT("Midtown");
	if (Z < 220.f && X < 0.f) return TEXT("Tannery");
	if (Z < 220.f) return TEXT("Lantern Row");
	return TEXT("Battery");
}

void AN9CityBuilder::SpawnBox(const FVector& Loc, const FVector& Scale, const FLinearColor& Color, FName Tag, bool bCollision, float Emissive)
{
	UN9Visuals::SpawnProp(GetWorld(), UN9Visuals::Cube(), Loc, FRotator::ZeroRotator, Scale, Color, Tag, bCollision, Emissive);
}

bool AN9CityBuilder::LoadLayout(bool bSpawn)
{
	const FString Path = FPaths::ProjectContentDir() / TEXT("Data/city_layout.json");
	FString Raw;
	if (!FFileHelper::LoadFileToString(Raw, *Path))
	{
		return false;
	}
	TSharedPtr<FJsonObject> Root;
	const TSharedRef<TJsonReader<>> Reader = TJsonReaderFactory<>::Create(Raw);
	if (!FJsonSerializer::Deserialize(Reader, Root) || !Root.IsValid())
	{
		return false;
	}
	const TSharedPtr<FJsonObject>* PlacesObj = nullptr;
	if (Root->TryGetObjectField(TEXT("places"), PlacesObj))
	{
		for (const auto& Pair : (*PlacesObj)->Values)
		{
			const TSharedPtr<FJsonObject> Obj = Pair.Value->AsObject();
			if (!Obj.IsValid()) continue;
			Places.Add(FString(Pair.Key), N9FromWeb(Obj->GetNumberField(TEXT("x")), Obj->GetNumberField(TEXT("z")), 1.f));
		}
	}
	const TArray<TSharedPtr<FJsonValue>>* Ave = nullptr;
	if (Root->TryGetArrayField(TEXT("avenues"), Ave))
	{
		for (const TSharedPtr<FJsonValue>& V : *Ave) Avenues.Add(V->AsNumber());
	}
	const TArray<TSharedPtr<FJsonValue>>* St = nullptr;
	if (Root->TryGetArrayField(TEXT("streets"), St))
	{
		for (const TSharedPtr<FJsonValue>& V : *St) Streets.Add(V->AsNumber());
	}

	if (!bSpawn)
	{
		return true;
	}

	SpawnBox(N9FromWeb(0.f, 20.f, -0.5f), FVector(760.f, 870.f, 1.f), FLinearColor(0.12f, 0.13f, 0.14f), TEXT("N9Ground"));
	SpawnBox(N9FromWeb(0.f, 20.f, -2.2f), FVector(1200.f, 1400.f, 0.4f), FLinearColor(0.05f, 0.12f, 0.18f), TEXT("N9Water"), false);

	for (float X : Avenues)
	{
		SpawnBox(N9FromWeb(X, 17.f, 0.02f), FVector(18.f, 860.f, 0.04f), FLinearColor(0.08f, 0.08f, 0.09f), TEXT("N9Road"), false);
	}
	for (float Z : Streets)
	{
		SpawnBox(N9FromWeb(0.f, Z, 0.03f), FVector(760.f, 11.6f, 0.04f), FLinearColor(0.08f, 0.08f, 0.09f), TEXT("N9Road"), false);
	}

	const TSharedPtr<FJsonObject>* Park = nullptr;
	if (Root->TryGetObjectField(TEXT("park"), Park))
	{
		const float X0 = (*Park)->GetNumberField(TEXT("x0"));
		const float X1 = (*Park)->GetNumberField(TEXT("x1"));
		const float Z0 = (*Park)->GetNumberField(TEXT("z0"));
		const float Z1 = (*Park)->GetNumberField(TEXT("z1"));
		SpawnBox(N9FromWeb((X0 + X1) * 0.5f, (Z0 + Z1) * 0.5f, 0.05f), FVector(X1 - X0, Z1 - Z0, 0.08f), FLinearColor(0.12f, 0.28f, 0.14f), TEXT("N9Park"), false);
	}
	const TSharedPtr<FJsonObject>* Lake = nullptr;
	if (Root->TryGetObjectField(TEXT("lake"), Lake))
	{
		SpawnBox(N9FromWeb((*Lake)->GetNumberField(TEXT("x")), (*Lake)->GetNumberField(TEXT("z")), 0.04f), FVector((*Lake)->GetNumberField(TEXT("rx")) * 2.f, (*Lake)->GetNumberField(TEXT("rz")) * 2.f, 0.06f), FLinearColor(0.08f, 0.2f, 0.28f), TEXT("N9Lake"), false);
	}

	const TArray<TSharedPtr<FJsonValue>>* Buildings = nullptr;
	if (Root->TryGetArrayField(TEXT("buildings"), Buildings))
	{
		int32 N = 0;
		for (const TSharedPtr<FJsonValue>& V : *Buildings)
		{
			const TSharedPtr<FJsonObject> B = V->AsObject();
			if (!B.IsValid()) continue;
			const float H = B->GetNumberField(TEXT("h"));
			const float W = B->GetNumberField(TEXT("w"));
			const float D = B->GetNumberField(TEXT("d"));
			const int32 Mat = static_cast<int32>(B->GetNumberField(TEXT("mat")));
			FLinearColor Col(0.42f, 0.22f, 0.16f);
			if (Mat == 2) Col = FLinearColor(0.12f, 0.18f, 0.22f);
			else if (Mat == 3) Col = FLinearColor(0.48f, 0.48f, 0.46f);
			else if (Mat == 4) Col = FLinearColor(0.32f, 0.2f, 0.15f);
			SpawnBox(N9FromWeb(B->GetNumberField(TEXT("x")), B->GetNumberField(TEXT("z")), H * 0.5f), FVector(W, D, H), Col, TEXT("N9Building"));
			++N;
			if (N > 900) break;
		}
	}

	const TSharedPtr<FJsonObject>* Vale = nullptr;
	if (Root->TryGetObjectField(TEXT("valeTower"), Vale))
	{
		const float X = (*Vale)->GetNumberField(TEXT("x"));
		const float Z = (*Vale)->GetNumberField(TEXT("z"));
		SpawnBox(N9FromWeb(X, Z, 51.f), FVector(52.f, 38.f, 82.f), FLinearColor(0.07f, 0.1f, 0.13f), TEXT("N9Vale"));
		SpawnBox(N9FromWeb(X, Z, 132.f), FVector(42.f, 30.f, 80.f), FLinearColor(0.08f, 0.12f, 0.16f), TEXT("N9Vale"));
		SpawnBox(N9FromWeb(X, Z, 204.f), FVector(30.f, 22.f, 64.f), FLinearColor(0.1f, 0.14f, 0.18f), TEXT("N9Vale"));
	}

	const TArray<TSharedPtr<FJsonValue>>* Shops = nullptr;
	if (Root->TryGetArrayField(TEXT("shops"), Shops))
	{
		for (const TSharedPtr<FJsonValue>& V : *Shops)
		{
			const TSharedPtr<FJsonObject> S = V->AsObject();
			if (!S.IsValid()) continue;
			SpawnBox(N9FromWeb(S->GetNumberField(TEXT("x")), S->GetNumberField(TEXT("z")), 2.3f), FVector(8.f, 6.f, 4.6f), FLinearColor(0.9f, 0.75f, 0.3f), TEXT("N9Shop"), false, 2.f);
		}
	}

	for (float X : Avenues)
	{
		for (float Z : Streets)
		{
			if (FMath::Fmod(Z, 144.f) < 1.f)
			{
				UN9Visuals::SpawnProp(GetWorld(), UN9Visuals::Cylinder(), N9FromWeb(X + 10.f, Z + 12.f, 3.f), FRotator::ZeroRotator, FVector(0.12f, 0.12f, 6.f), FLinearColor(0.2f, 0.2f, 0.22f), TEXT("N9Lamp"), true);
			}
		}
	}
	return true;
}

void AN9CityBuilder::BuildFallback()
{
	Places.Add(TEXT("yard"), N9FromWeb(-295.5f, 220.f, 1.f));
	Places.Add(TEXT("square"), N9FromWeb(-22.5f, 0.f, 1.f));
	Places.Add(TEXT("vale"), N9FromWeb(165.f, 144.f, 1.f));
	Places.Add(TEXT("vault"), N9FromWeb(165.f, 152.f, 1.f));
	Places.Add(TEXT("market"), N9FromWeb(-165.f, 374.f, 1.f));
	Places.Add(TEXT("pier"), N9FromWeb(106.f, 470.f, 1.f));
	Places.Add(TEXT("boat"), N9FromWeb(106.f, 566.f, 1.f));
	Places.Add(TEXT("nellHome"), N9FromWeb(-312.5f, 223.f, 1.f));
	Places.Add(TEXT("tinoHome"), N9FromWeb(-96.f, 160.f, 1.f));
	Places.Add(TEXT("orchardCoupe"), N9FromWeb(212.f, -262.f, 1.f));
	Places.Add(TEXT("alderPickup"), N9FromWeb(-172.f, -316.6f, 1.f));
	SpawnBox(N9FromWeb(0.f, 20.f, -0.5f), FVector(760.f, 870.f, 1.f), FLinearColor(0.12f, 0.13f, 0.14f), TEXT("N9Ground"));
	for (int32 i = 0; i < 7; ++i)
	{
		const float X = -330.f + 110.f * i;
		Avenues.Add(X);
		SpawnBox(N9FromWeb(X, 17.f, 0.02f), FVector(18.f, 860.f, 0.04f), FLinearColor(0.08f, 0.08f, 0.09f), TEXT("N9Road"), false);
	}
	for (int32 j = 0; j < 12; ++j)
	{
		const float Z = -396.f + 72.f * j;
		Streets.Add(Z);
		SpawnBox(N9FromWeb(0.f, Z, 0.03f), FVector(760.f, 11.6f, 0.04f), FLinearColor(0.08f, 0.08f, 0.09f), TEXT("N9Road"), false);
	}
	for (int32 i = 0; i < 6; ++i)
	{
		for (int32 j = 0; j < 11; ++j)
		{
			if (i >= 2 && i <= 3 && j <= 2) continue;
			const float X = -330.f + 110.f * i + 55.f;
			const float Z = -396.f + 72.f * j + 36.f;
			const float H = 18.f + float((i * 13 + j * 7) % 40);
			SpawnBox(N9FromWeb(X, Z, H * 0.5f), FVector(70.f, 42.f, H), FLinearColor(0.4f, 0.22f, 0.16f), TEXT("N9Building"));
		}
	}
	SpawnBox(N9FromWeb(165.f, 144.f, 118.f), FVector(52.f, 38.f, 236.f), FLinearColor(0.07f, 0.1f, 0.13f), TEXT("N9Vale"));
}

void AN9CityBuilder::BuildIfNeeded()
{
	if (bBuilt)
	{
		return;
	}
	TArray<AActor*> Existing;
	UGameplayStatics::GetAllActorsWithTag(GetWorld(), TEXT("N9Built"), Existing);
	if (Existing.Num() > 20)
	{
		LoadLayout(false);
		bBuilt = true;
		return;
	}
	if (!LoadLayout(true))
	{
		BuildFallback();
	}
	bBuilt = true;
}
