#include "Mission/N9MissionDirector.h"
#include "Core/N9GameInstance.h"
#include "Core/N9GameState.h"
#include "Player/N9Character.h"
#include "Vehicle/N9Vehicle.h"
#include "AI/N9Pedestrian.h"
#include "AI/N9TrafficDirector.h"
#include "Law/N9WantedSystem.h"
#include "World/N9CityBuilder.h"
#include "Kismet/GameplayStatics.h"

AN9MissionDirector::AN9MissionDirector()
{
	PrimaryActorTick.bCanEverTick = true;
}

void AN9MissionDirector::BeginPlay()
{
	Super::BeginPlay();
}

TArray<FN9JobDef> AN9MissionDirector::Jobs() const
{
	auto P = [this](const FString& Name) {
		TArray<AActor*> Cities;
		UGameplayStatics::GetAllActorsOfClass(GetWorld(), AN9CityBuilder::StaticClass(), Cities);
		return Cities.Num() ? Cast<AN9CityBuilder>(Cities[0])->Place(Name) : FVector::ZeroVector;
	};
	TArray<FN9JobDef> Out;
	auto Add = [&](EN9JobId Id, const TCHAR* Name, const TCHAR* Who, const TCHAR* Brief, int32 Pay, const FVector& Start) {
		FN9JobDef J; J.Id = Id; J.Name = Name; J.Who = Who; J.Brief = Brief; J.Pay = Pay; J.Start = Start; Out.Add(J);
	};
	Add(EN9JobId::NightShift, TEXT("Night Shift"), TEXT("nell"), TEXT("One last tow before bed."), 250, P(TEXT("nellHome")));
	Add(EN9JobId::Repossession, TEXT("Repossession"), TEXT("nell"), TEXT("A coupe that belongs to family."), 600, P(TEXT("nellHome")));
	Add(EN9JobId::PaperRoute, TEXT("Paper Route"), TEXT("tino"), TEXT("Six doors, one petition, one fast bike."), 700, P(TEXT("tinoHome")));
	Add(EN9JobId::LongLens, TEXT("Long Lens"), TEXT("nell"), TEXT("A meeting in the Meadow, and a camera."), 900, N9FromWeb(-88.f, -178.f, 1.f));
	Add(EN9JobId::MovingDay, TEXT("Moving Day"), TEXT("nell"), TEXT("Stop the truck. Take the books."), 1500, P(TEXT("nellHome")));
	Add(EN9JobId::SoupAndSigns, TEXT("Soup and Signs"), TEXT("nell"), TEXT("Four hundred people in Crossing Square."), 1800, P(TEXT("square")));
	Add(EN9JobId::ParcelNine, TEXT("Parcel Nine"), TEXT("tino"), TEXT("The deed is under Vale Tower."), 5000, N9FromWeb(98.f, 180.f, 1.f));
	Add(EN9JobId::LastBoat, TEXT("Last Boat"), TEXT("nell"), TEXT("Vale is leaving. He should not be."), 12000, N9FromWeb(96.f, 330.f, 1.f));
	return Out;
}

void AN9MissionDirector::SetGoal(const FVector& At, const FString& Text)
{
	Goal = At;
	bHasGoal = At.SizeSquared() > 1.f;
	Objective = Text;
	if (AN9GameState* GS = GetWorld()->GetGameState<AN9GameState>())
	{
		GS->Objective = Text;
	}
}

bool AN9MissionDirector::Near(AN9Character* Hero, const FVector& At, float Radius) const
{
	return Hero && FVector::Dist2D(Hero->GetActorLocation(), At) < Radius;
}

void AN9MissionDirector::ClearJobActors()
{
	if (JobCar) { JobCar->Destroy(); JobCar = nullptr; }
	if (JobNpc) { JobNpc->Destroy(); JobNpc = nullptr; }
	for (AN9Pedestrian* F : JobFoes) if (F) F->Destroy();
	JobFoes.Reset();
}

void AN9MissionDirector::SpawnFoes(const FVector& At, int32 Count, EN9Team Team)
{
	for (int32 i = 0; i < Count; ++i)
	{
		FActorSpawnParameters Params;
		Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		const FVector Loc = At + FVector(FMath::FRandRange(-400.f, 400.f), FMath::FRandRange(-400.f, 400.f), 40.f);
		if (AN9Pedestrian* Foe = GetWorld()->SpawnActor<AN9Pedestrian>(Loc, FRotator::ZeroRotator, Params))
		{
			Foe->Team = Team;
			Foe->Health = 80.f;
			JobFoes.Add(Foe);
		}
	}
}

void AN9MissionDirector::TryStartNearby(AN9Character* Hero)
{
	if (Active >= 0 || !Hero) return;
	UN9GameInstance* GI = GetGameInstance<UN9GameInstance>();
	const int32 Next = GI ? GI->MissionIndex : 0;
	const TArray<FN9JobDef> All = Jobs();
	if (!All.IsValidIndex(Next)) return;
	if (Near(Hero, All[Next].Start, 420.f))
	{
		StartJob(Next);
	}
}

void AN9MissionDirector::StartJob(int32 Index)
{
	ClearJobActors();
	Active = Index;
	Step = 0;
	StepT = 0.f;
	Doors = 0;
	bPhoto = false;
	const TArray<FN9JobDef> All = Jobs();
	if (!All.IsValidIndex(Index)) { Active = -1; return; }
	TArray<AActor*> Cities;
	UGameplayStatics::GetAllActorsOfClass(GetWorld(), AN9CityBuilder::StaticClass(), Cities);
	AN9CityBuilder* City = Cities.Num() ? Cast<AN9CityBuilder>(Cities[0]) : nullptr;
	TArray<AActor*> Traffic;
	UGameplayStatics::GetAllActorsOfClass(GetWorld(), AN9TrafficDirector::StaticClass(), Traffic);
	AN9TrafficDirector* Cars = Traffic.Num() ? Cast<AN9TrafficDirector>(Traffic[0]) : nullptr;

	if (Index == 0 && Cars && City)
	{
		JobCar = Cars->SpawnCar(City->Place(TEXT("yard")) + FVector(-800, 0, 80), -90.f, static_cast<uint8>(EN9VehicleKind::Hauler), false);
		if (JobCar) JobCar->SetupKind(EN9VehicleKind::Hauler, FLinearColor(0.54f, 0.23f, 0.07f));
		SetGoal(JobCar ? JobCar->GetActorLocation() : City->Place(TEXT("yard")), TEXT("Get in the Hauler"));
	}
	else if (Index == 1 && Cars && City)
	{
		JobCar = Cars->SpawnCar(City->Place(TEXT("orchardCoupe")) + FVector(0, 0, 80), 0.f, static_cast<uint8>(EN9VehicleKind::Sport), false);
		if (JobCar) JobCar->SetupKind(EN9VehicleKind::Sport, FLinearColor(0.77f, 0.23f, 0.07f));
		SpawnFoes(City->Place(TEXT("orchardCoupe")), 2, EN9Team::Goon);
		SetGoal(City->Place(TEXT("orchardCoupe")), TEXT("Find the coupe on Orchard Hill"));
	}
	else if (Index == 2 && Cars && City)
	{
		JobCar = Cars->SpawnCar(City->Place(TEXT("tinoHome")) + FVector(200, 0, 80), 0.f, static_cast<uint8>(EN9VehicleKind::Moto), false);
		SetGoal(JobCar ? JobCar->GetActorLocation() : City->Place(TEXT("tinoHome")), TEXT("Get on the Wasp"));
	}
	else if (Index == 3 && City)
	{
		SpawnFoes(N9FromWeb(-40.f, -280.f), 3, EN9Team::Goon);
		SetGoal(N9FromWeb(-40.f, -280.f, 1.f), TEXT("Get close to Vale without being seen"));
	}
	else if (Index == 4 && Cars)
	{
		JobCar = Cars->SpawnCar(N9FromWeb(-220.f, 30.f, 1.f), 0.f, static_cast<uint8>(EN9VehicleKind::Box), true);
		if (JobCar) JobCar->SetupKind(EN9VehicleKind::Box, FLinearColor(0.35f, 0.38f, 0.41f));
		SetGoal(JobCar->GetActorLocation(), TEXT("Catch the grey truck"));
	}
	else if (Index == 5 && City)
	{
		SpawnFoes(City->Place(TEXT("square")), 4, EN9Team::Goon);
		SetGoal(City->Place(TEXT("square")), TEXT("Protect the rally"));
	}
	else if (Index == 6 && City)
	{
		SpawnFoes(City->Place(TEXT("vault")), 5, EN9Team::Goon);
		SetGoal(City->Place(TEXT("vault")), TEXT("Reach the vault under Vale Tower"));
	}
	else if (Index == 7 && Cars && City)
	{
		JobCar = Cars->SpawnCar(City->Place(TEXT("nellHome")) + FVector(400, 0, 80), 0.f, static_cast<uint8>(EN9VehicleKind::Sport), false);
		SetGoal(JobCar->GetActorLocation(), TEXT("Get in the coupe"));
	}
}

void AN9MissionDirector::TickJob(float DeltaSeconds, AN9Character* Hero)
{
	if (Active < 0 || !Hero) return;
	StepT += DeltaSeconds;
	TArray<AActor*> Cities;
	UGameplayStatics::GetAllActorsOfClass(GetWorld(), AN9CityBuilder::StaticClass(), Cities);
	AN9CityBuilder* City = Cities.Num() ? Cast<AN9CityBuilder>(Cities[0]) : nullptr;
	TArray<AActor*> WantedA;
	UGameplayStatics::GetAllActorsOfClass(GetWorld(), AN9WantedSystem::StaticClass(), WantedA);
	AN9WantedSystem* Wanted = WantedA.Num() ? Cast<AN9WantedSystem>(WantedA[0]) : nullptr;

	if (Active == 0 && City)
	{
		if (Step == 0 && Hero->GetVehicle() && JobCar && Hero->GetVehicle() == JobCar) { Step = 1; SetGoal(City->Place(TEXT("alderPickup")), TEXT("Pick up the courier on Alder")); }
		else if (Step == 1 && Near(Hero, City->Place(TEXT("alderPickup")), 1400.f)) { Step = 2; SetGoal(City->Place(TEXT("yard")), TEXT("Take Tino back to the yard")); }
		else if (Step == 2 && Near(Hero, City->Place(TEXT("yard")), 1400.f) && Hero->GetVehicle()) Complete();
	}
	else if (Active == 1 && City)
	{
		if (Step == 0 && Hero->GetVehicle() == JobCar)
		{
			Step = 1;
			if (Wanted) Wanted->Crime(2.1f, Hero->GetActorLocation());
			SetGoal(Hero->GetActorLocation(), TEXT("Lose the police"));
		}
		else if (Step == 1 && Wanted && Wanted->Lamps == 0) { Step = 2; SetGoal(City->Place(TEXT("yard")), TEXT("Bring the coupe home to the yard")); }
		else if (Step == 2 && Near(Hero, City->Place(TEXT("yard")), 1400.f)) Complete();
	}
	else if (Active == 2 && City)
	{
		static const float DoorsXY[][2] = { {-208,110},{-318,40},{-206,-100},{-96,-178},{14,-106},{98,40} };
		if (Step == 0 && Hero->GetVehicle() == JobCar) { Step = 1; SetGoal(N9FromWeb(DoorsXY[0][0], DoorsXY[0][1], 1.f), TEXT("Collect the signatures")); }
		else if (Step == 1 && Doors < 6 && Near(Hero, N9FromWeb(DoorsXY[Doors][0], DoorsXY[Doors][1], 1.f), 900.f))
		{
			++Doors;
			if (Doors >= 6) Complete();
			else SetGoal(N9FromWeb(DoorsXY[Doors][0], DoorsXY[Doors][1], 1.f), FString::Printf(TEXT("Collect the signatures (%d/6)"), Doors));
		}
	}
	else if (Active == 3)
	{
		if (Step == 0 && Near(Hero, N9FromWeb(-40.f, -280.f, 1.f), 3400.f) && !Hero->IsInVehicle()) { Step = 1; bPhoto = true; SetGoal(N9FromWeb(-40.f, -280.f, 1.f), TEXT("Take the picture")); }
		else if (Step == 1 && bPhoto && Near(Hero, N9FromWeb(-40.f, -280.f, 1.f), 1800.f)) { Step = 2; SetGoal(N9FromWeb(-120.f, -200.f, 1.f), TEXT("Get out of the Meadow")); }
		else if (Step == 2 && !Near(Hero, N9FromWeb(-40.f, -280.f, 1.f), 8000.f)) Complete();
	}
	else if (Active == 4 && City)
	{
		if (JobCar) SetGoal(JobCar->GetActorLocation(), Step == 0 ? TEXT("Catch the grey truck") : TEXT("Stop the truck"));
		if (Step == 0 && JobCar && Near(Hero, JobCar->GetActorLocation(), 2500.f)) Step = 1;
		if (Step == 1 && JobCar && JobCar->Health < JobCar->MaxHealth * 0.4f) { Step = 2; JobCar->bTraffic = false; SetGoal(JobCar->GetActorLocation(), TEXT("Take the case from the back of the truck")); }
		if (Step == 2 && JobCar && Near(Hero, JobCar->GetActorLocation(), 400.f) && !Hero->IsInVehicle()) { Step = 3; SetGoal(City->Place(TEXT("yard")), TEXT("Get the books to the yard")); }
		if (Step == 3 && Near(Hero, City->Place(TEXT("yard")), 1500.f)) Complete();
	}
	else if (Active == 5)
	{
		int32 Left = 0;
		for (AN9Pedestrian* F : JobFoes) if (F && F->Health > 0.f && !F->bDown) ++Left;
		if (Left == 0) Complete();
		else if (AN9GameState* GS = GetWorld()->GetGameState<AN9GameState>()) GS->Hint = FString::Printf(TEXT("%d left"), Left);
	}
	else if (Active == 6 && City)
	{
		if (Step == 0 && Near(Hero, City->Place(TEXT("vault")), 400.f)) { Step = 1; StepT = 0.f; SetGoal(City->Place(TEXT("vault")), TEXT("Hold the lobby until the drill is through")); }
		else if (Step == 1 && StepT > 20.f) { Step = 2; if (Wanted) Wanted->Crime(4.2f, Hero->GetActorLocation()); SetGoal(City->Place(TEXT("yard")), TEXT("Get away from Vale Tower")); }
		else if (Step == 2 && Wanted && Wanted->Lamps == 0) Complete();
	}
	else if (Active == 7 && City)
	{
		if (Step == 0 && Hero->GetVehicle() == JobCar) { Step = 1; SetGoal(City->Place(TEXT("pier")), TEXT("Jump the loading ramp on the Battery pier")); }
		else if (Step == 1 && Near(Hero, City->Place(TEXT("boat")), 1800.f)) { Step = 2; SpawnFoes(City->Place(TEXT("boat")), 3, EN9Team::Goon); SetGoal(City->Place(TEXT("boat")), TEXT("Clear the deck")); }
		else if (Step == 2)
		{
			int32 Left = 0;
			for (AN9Pedestrian* F : JobFoes) if (F && F->Health > 0.f && !F->bDown) ++Left;
			if (Left == 0) Complete();
		}
	}

	for (AN9Pedestrian* F : JobFoes)
	{
		if (F && !F->bDown && FVector::Dist(F->GetActorLocation(), Hero->GetActorLocation()) < 2200.f)
		{
			F->SetFightTarget(Hero);
			F->Team = EN9Team::Goon;
		}
	}
}

void AN9MissionDirector::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	AN9Character* Hero = Cast<AN9Character>(UGameplayStatics::GetPlayerCharacter(this, 0));
	if (!Hero)
	{
		if (AN9Vehicle* Car = Cast<AN9Vehicle>(UGameplayStatics::GetPlayerPawn(this, 0)))
		{
			Hero = Car->Driver;
		}
	}
	if (Active < 0)
	{
		UN9GameInstance* GI = GetGameInstance<UN9GameInstance>();
		const int32 Next = GI ? GI->MissionIndex : 0;
		const TArray<FN9JobDef> All = Jobs();
		if (All.IsValidIndex(Next))
		{
			SetGoal(All[Next].Start, FString::Printf(TEXT("%s  —  stand here and press E"), *All[Next].Name));
		}
		else
		{
			SetGoal(FVector::ZeroVector, TEXT("The corner stays. The city is yours."));
		}
		return;
	}
	TickJob(DeltaSeconds, Hero);
}

void AN9MissionDirector::Fail(const FString& Why)
{
	ClearJobActors();
	Active = -1;
	Objective = Why;
}

void AN9MissionDirector::Complete()
{
	const TArray<FN9JobDef> All = Jobs();
	UN9GameInstance* GI = GetGameInstance<UN9GameInstance>();
	if (GI && All.IsValidIndex(Active))
	{
		GI->Cash += All[Active].Pay;
		GI->MissionIndex = FMath::Max(GI->MissionIndex, Active + 1);
		if (Active == 0) GI->bOwnBat = true;
		if (Active == 4) { GI->bOwnPistol = true; GI->AmmoPistol += 72; }
		if (Active == 6) { GI->bOwnSmg = true; GI->AmmoSmg += 160; }
		GI->SaveCampaign();
		if (AN9GameState* GS = GetWorld()->GetGameState<AN9GameState>())
		{
			GS->Cash = GI->Cash;
		}
	}
	ClearJobActors();
	Active = -1;
	SetGoal(FVector::ZeroVector, TEXT("Done"));
}
