#include "Player/N9Character.h"
#include "Core/N9Visuals.h"
#include "Core/N9GameInstance.h"
#include "Core/N9GameState.h"
#include "Vehicle/N9Vehicle.h"
#include "Law/N9WantedSystem.h"
#include "Mission/N9MissionDirector.h"
#include "World/N9AudioDirector.h"
#include "AI/N9Pedestrian.h"
#include "Camera/CameraComponent.h"
#include "GameFramework/SpringArmComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Components/CapsuleComponent.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "InputAction.h"
#include "InputMappingContext.h"
#include "InputModifiers.h"
#include "InputActionValue.h"
#include "Kismet/GameplayStatics.h"
#include "Engine/World.h"
#include "Engine/LocalPlayer.h"
#include "Engine/OverlapResult.h"
#include "DrawDebugHelpers.h"

AN9Character::AN9Character()
{
	PrimaryActorTick.bCanEverTick = true;
	GetCapsuleComponent()->InitCapsuleSize(38.f, 92.f);
	bUseControllerRotationYaw = false;
	GetCharacterMovement()->bOrientRotationToMovement = true;
	GetCharacterMovement()->RotationRate = FRotator(0.f, 540.f, 0.f);
	GetCharacterMovement()->MaxWalkSpeed = 410.f;
	GetCharacterMovement()->MaxWalkSpeedCrouched = 170.f;
	GetCharacterMovement()->JumpZVelocity = 500.f;
	GetCharacterMovement()->AirControl = 0.28f;
	GetCharacterMovement()->GetNavAgentPropertiesRef().bCanCrouch = true;
	GetCharacterMovement()->BrakingDecelerationWalking = 1800.f;

	CameraBoom = CreateDefaultSubobject<USpringArmComponent>(TEXT("CameraBoom"));
	CameraBoom->SetupAttachment(RootComponent);
	CameraBoom->TargetArmLength = 340.f;
	CameraBoom->SocketOffset = FVector(0.f, 48.f, 62.f);
	CameraBoom->bUsePawnControlRotation = true;
	CameraBoom->bEnableCameraLag = true;
	CameraBoom->CameraLagSpeed = 14.f;

	FollowCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("FollowCamera"));
	FollowCamera->SetupAttachment(CameraBoom, USpringArmComponent::SocketName);
	FollowCamera->bUsePawnControlRotation = false;

	GetMesh()->SetHiddenInGame(true);
	GetMesh()->SetCollisionEnabled(ECollisionEnabled::NoCollision);
}

void AN9Character::BeginPlay()
{
	Super::BeginPlay();
	if (UN9GameInstance* GI = GetGameInstance<UN9GameInstance>())
	{
		AmmoPistol = GI->AmmoPistol;
		AmmoSmg = GI->AmmoSmg;
		AmmoShot = GI->AmmoShot;
		ApplyHero(GI->Hero);
		if (GI->bOwnBat)
		{
			Weapon = EN9Weapon::Bat;
		}
	}
	else
	{
		ApplyHero(EN9Hero::Nell);
	}
	BuildRuntimeInput();
}

void AN9Character::ApplyHero(EN9Hero InHero)
{
	Hero = InHero;
	const FLinearColor Cloth = Hero == EN9Hero::Nell ? FLinearColor(0.60f, 0.29f, 0.13f) : FLinearColor(0.07f, 0.48f, 0.47f);
	for (UStaticMeshComponent* Part : BodyParts)
	{
		if (Part)
		{
			Part->DestroyComponent();
		}
	}
	UN9Visuals::BuildPerson(this, GetCapsuleComponent(), Cloth, BodyParts);
}

void AN9Character::BuildRuntimeInput()
{
	APlayerController* PC = Cast<APlayerController>(GetController());
	if (!PC)
	{
		return;
	}
	Mapping = NewObject<UInputMappingContext>(this);
	auto MakeAxis = [this](const FName& Name) {
		UInputAction* Action = NewObject<UInputAction>(this, Name);
		Action->ValueType = EInputActionValueType::Axis2D;
		return Action;
	};
	auto MakeBool = [this](const FName& Name) {
		UInputAction* Action = NewObject<UInputAction>(this, Name);
		Action->ValueType = EInputActionValueType::Boolean;
		return Action;
	};
	MoveAction = MakeAxis(TEXT("Move"));
	LookAction = MakeAxis(TEXT("Look"));
	JumpAction = MakeBool(TEXT("Jump"));
	SprintAction = MakeBool(TEXT("Sprint"));
	CrouchAction = MakeBool(TEXT("Crouch"));
	InteractAction = MakeBool(TEXT("Interact"));
	AttackAction = MakeBool(TEXT("Attack"));
	AimAction = MakeBool(TEXT("Aim"));
	ReloadAction = MakeBool(TEXT("Reload"));
	CycleAction = MakeBool(TEXT("Cycle"));
	SwapAction = MakeBool(TEXT("Swap"));
	RadioAction = MakeBool(TEXT("Radio"));
	HornAction = MakeBool(TEXT("Horn"));
	HighAction = MakeBool(TEXT("High"));

	Mapping->MapKey(MoveAction, EKeys::W).Modifiers.Add(NewObject<UInputModifierSwizzleAxis>(this));
	{
		FEnhancedActionKeyMapping& S = Mapping->MapKey(MoveAction, EKeys::S);
		S.Modifiers.Add(NewObject<UInputModifierSwizzleAxis>(this));
		S.Modifiers.Add(NewObject<UInputModifierNegate>(this));
	}
	Mapping->MapKey(MoveAction, EKeys::D);
	Mapping->MapKey(MoveAction, EKeys::A).Modifiers.Add(NewObject<UInputModifierNegate>(this));
	Mapping->MapKey(LookAction, EKeys::Mouse2D);
	Mapping->MapKey(JumpAction, EKeys::SpaceBar);
	Mapping->MapKey(SprintAction, EKeys::LeftShift);
	Mapping->MapKey(CrouchAction, EKeys::C);
	Mapping->MapKey(InteractAction, EKeys::F);
	Mapping->MapKey(InteractAction, EKeys::E);
	Mapping->MapKey(AttackAction, EKeys::LeftMouseButton);
	Mapping->MapKey(AimAction, EKeys::RightMouseButton);
	Mapping->MapKey(ReloadAction, EKeys::R);
	Mapping->MapKey(CycleAction, EKeys::Q);
	Mapping->MapKey(SwapAction, EKeys::X);
	Mapping->MapKey(RadioAction, EKeys::N);
	Mapping->MapKey(HornAction, EKeys::H);
	Mapping->MapKey(HighAction, EKeys::F8);

	if (UEnhancedInputLocalPlayerSubsystem* Sub = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(PC->GetLocalPlayer()))
	{
		Sub->AddMappingContext(Mapping, 0);
	}
}

void AN9Character::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);
	if (UEnhancedInputComponent* EIC = Cast<UEnhancedInputComponent>(PlayerInputComponent))
	{
		EIC->BindAction(MoveAction, ETriggerEvent::Triggered, this, &AN9Character::Move);
		EIC->BindAction(LookAction, ETriggerEvent::Triggered, this, &AN9Character::Look);
		EIC->BindAction(JumpAction, ETriggerEvent::Started, this, &AN9Character::JumpPressed);
		EIC->BindAction(SprintAction, ETriggerEvent::Started, this, &AN9Character::StartSprint);
		EIC->BindAction(SprintAction, ETriggerEvent::Completed, this, &AN9Character::StopSprint);
		EIC->BindAction(CrouchAction, ETriggerEvent::Started, this, &AN9Character::ToggleCrouch);
		EIC->BindAction(InteractAction, ETriggerEvent::Started, this, &AN9Character::Interact);
		EIC->BindAction(AttackAction, ETriggerEvent::Started, this, &AN9Character::Attack);
		EIC->BindAction(AimAction, ETriggerEvent::Started, this, &AN9Character::AimPressed);
		EIC->BindAction(AimAction, ETriggerEvent::Completed, this, &AN9Character::AimReleased);
		EIC->BindAction(ReloadAction, ETriggerEvent::Started, this, &AN9Character::Reload);
		EIC->BindAction(CycleAction, ETriggerEvent::Started, this, &AN9Character::CycleWeapon);
		EIC->BindAction(SwapAction, ETriggerEvent::Started, this, &AN9Character::SwapHero);
		EIC->BindAction(RadioAction, ETriggerEvent::Started, this, &AN9Character::RadioNext);
		EIC->BindAction(HornAction, ETriggerEvent::Started, this, &AN9Character::Horn);
		EIC->BindAction(HighAction, ETriggerEvent::Started, this, &AN9Character::ToggleHigh);
	}
}

void AN9Character::Move(const FInputActionValue& Value)
{
	if (CurrentVehicle)
	{
		const FVector2D Axis = Value.Get<FVector2D>();
		CurrentVehicle->ApplyDrive(Axis.Y, Axis.X, Axis.Y < -0.1f ? 1.f : 0.f, false);
		return;
	}
	const FVector2D Axis = Value.Get<FVector2D>();
	const FRotator Yaw(0.f, GetControlRotation().Yaw, 0.f);
	AddMovementInput(FRotationMatrix(Yaw).GetUnitAxis(EAxis::X), Axis.Y);
	AddMovementInput(FRotationMatrix(Yaw).GetUnitAxis(EAxis::Y), Axis.X);
}

void AN9Character::Look(const FInputActionValue& Value)
{
	const FVector2D Axis = Value.Get<FVector2D>();
	AddControllerYawInput(Axis.X);
	AddControllerPitchInput(Axis.Y);
}

void AN9Character::StartSprint()
{
	bSprinting = true;
	GetCharacterMovement()->MaxWalkSpeed = 730.f;
	if (CurrentVehicle)
	{
		CurrentVehicle->ApplyDrive(1.f, 0.f, 0.f, false);
	}
}
void AN9Character::StopSprint()
{
	bSprinting = false;
	GetCharacterMovement()->MaxWalkSpeed = 410.f;
}
void AN9Character::ToggleCrouch()
{
	if (bIsCrouched) UnCrouch();
	else Crouch();
}
void AN9Character::JumpPressed()
{
	if (CurrentVehicle)
	{
		CurrentVehicle->ApplyDrive(0.f, 0.f, 0.f, true);
		return;
	}
	Jump();
}
void AN9Character::AimPressed() { bAiming = true; CameraBoom->TargetArmLength = 180.f; }
void AN9Character::AimReleased() { bAiming = false; CameraBoom->TargetArmLength = 340.f; }
void AN9Character::Interact()
{
	if (CurrentVehicle)
	{
		ExitVehicle();
		return;
	}
	TryEnterVehicle();
	TArray<AActor*> Missions;
	UGameplayStatics::GetAllActorsOfClass(GetWorld(), AN9MissionDirector::StaticClass(), Missions);
	if (Missions.Num())
	{
		Cast<AN9MissionDirector>(Missions[0])->TryStartNearby(this);
	}
}
void AN9Character::Attack() { Fire(); }
void AN9Character::SwapHero()
{
	if (UN9GameInstance* GI = GetGameInstance<UN9GameInstance>())
	{
		if (GI->MissionIndex < 1)
		{
			return;
		}
		GI->Hero = GI->Hero == EN9Hero::Nell ? EN9Hero::Tino : EN9Hero::Nell;
		ApplyHero(GI->Hero);
	}
}
void AN9Character::RadioNext()
{
	TArray<AActor*> Found;
	UGameplayStatics::GetAllActorsOfClass(GetWorld(), AN9AudioDirector::StaticClass(), Found);
	if (Found.Num())
	{
		Cast<AN9AudioDirector>(Found[0])->CycleRadio();
	}
}
void AN9Character::Horn()
{
	TArray<AActor*> Found;
	UGameplayStatics::GetAllActorsOfClass(GetWorld(), AN9AudioDirector::StaticClass(), Found);
	if (Found.Num())
	{
		Cast<AN9AudioDirector>(Found[0])->PlayHook(TEXT("horn"), GetActorLocation());
	}
}
void AN9Character::ToggleHigh()
{
	if (UN9GameInstance* GI = GetGameInstance<UN9GameInstance>())
	{
		GI->ToggleHighSettings();
	}
}

void AN9Character::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	TickWeapon(DeltaSeconds);
	if (CurrentVehicle)
	{
		SetActorLocation(CurrentVehicle->GetActorLocation() + FVector(0, 0, 40));
		SetActorHiddenInGame(true);
	}
	else
	{
		SetActorHiddenInGame(false);
	}
	if (Health < 55.f)
	{
		Health = FMath::Min(55.f, Health + DeltaSeconds * 5.f);
	}
	if (AN9GameState* GS = GetWorld()->GetGameState<AN9GameState>())
	{
		GS->Health = Health;
		GS->Armour = Armour;
		GS->WeaponName = DefFor(Weapon).Name;
		GS->Mag = Mag;
		GS->Reserve = ReserveFor(Weapon);
		GS->bInVehicle = CurrentVehicle != nullptr;
		GS->SpeedMph = CurrentVehicle ? CurrentVehicle->GetSpeedCms() * 0.0223694f : 0.f;
		GS->Hero = Hero;
	}
}

FN9WeaponDef AN9Character::DefFor(EN9Weapon W) const
{
	FN9WeaponDef D;
	switch (W)
	{
	case EN9Weapon::Bat: D.Name = TEXT("Bat"); D.bMelee = true; D.Damage = 34.f; break;
	case EN9Weapon::Kestrel9: D.Name = TEXT("Kestrel 9"); D.bMelee = false; D.Damage = 27.f; D.Gap = 0.20f; D.Mag = 12; D.Reload = 1.5f; D.Spread = 0.01f; break;
	case EN9Weapon::Stitch: D.Name = TEXT("Stitch"); D.bMelee = false; D.Damage = 15.f; D.Gap = 0.078f; D.Mag = 32; D.Reload = 1.8f; D.Spread = 0.024f; D.bAuto = true; break;
	case EN9Weapon::Dockhand: D.Name = TEXT("Dockhand"); D.bMelee = false; D.Damage = 13.f; D.Gap = 0.78f; D.Mag = 6; D.Reload = 2.2f; D.Spread = 0.052f; D.Pellets = 8; break;
	default: D.Name = TEXT("Hands"); D.bMelee = true; D.Damage = 16.f; break;
	}
	return D;
}

int32& AN9Character::ReserveFor(EN9Weapon W)
{
	if (W == EN9Weapon::Stitch) return AmmoSmg;
	if (W == EN9Weapon::Dockhand) return AmmoShot;
	return AmmoPistol;
}

bool AN9Character::Owns(EN9Weapon W) const
{
	UN9GameInstance* GI = GetGameInstance<UN9GameInstance>();
	if (W == EN9Weapon::Fists) return true;
	if (!GI) return W == EN9Weapon::Bat;
	if (W == EN9Weapon::Bat) return GI->bOwnBat;
	if (W == EN9Weapon::Kestrel9) return GI->bOwnPistol;
	if (W == EN9Weapon::Stitch) return GI->bOwnSmg;
	return GI->bOwnShot;
}

void AN9Character::GiveWeapon(EN9Weapon W, int32 Ammo)
{
	if (UN9GameInstance* GI = GetGameInstance<UN9GameInstance>())
	{
		if (W == EN9Weapon::Bat) GI->bOwnBat = true;
		if (W == EN9Weapon::Kestrel9) GI->bOwnPistol = true;
		if (W == EN9Weapon::Stitch) GI->bOwnSmg = true;
		if (W == EN9Weapon::Dockhand) GI->bOwnShot = true;
	}
	ReserveFor(W) += Ammo;
	Equip(W);
}

void AN9Character::Equip(EN9Weapon W)
{
	if (!Owns(W)) return;
	Weapon = W;
	const FN9WeaponDef D = DefFor(W);
	Mag = FMath::Min(D.Mag, ReserveFor(W));
}

void AN9Character::CycleWeapon()
{
	const EN9Weapon Order[] = { EN9Weapon::Fists, EN9Weapon::Bat, EN9Weapon::Kestrel9, EN9Weapon::Stitch, EN9Weapon::Dockhand };
	int32 Idx = 0;
	for (int32 i = 0; i < 5; ++i) if (Order[i] == Weapon) Idx = i;
	for (int32 n = 1; n <= 5; ++n)
	{
		const EN9Weapon Next = Order[(Idx + n) % 5];
		if (Owns(Next)) { Equip(Next); return; }
	}
}

void AN9Character::Reload()
{
	const FN9WeaponDef D = DefFor(Weapon);
	if (D.bMelee || ReloadT > 0.f) return;
	ReloadT = D.Reload;
}

void AN9Character::TickWeapon(float DeltaSeconds)
{
	FireCd = FMath::Max(0.f, FireCd - DeltaSeconds);
	if (ReloadT > 0.f)
	{
		ReloadT -= DeltaSeconds;
		if (ReloadT <= 0.f)
		{
			const FN9WeaponDef D = DefFor(Weapon);
			Mag = FMath::Min(D.Mag, ReserveFor(Weapon));
		}
	}
	if (bAiming && DefFor(Weapon).bAuto && FireCd <= 0.f)
	{
		Fire();
	}
}

void AN9Character::Fire()
{
	if (FireCd > 0.f || ReloadT > 0.f) return;
	const FN9WeaponDef D = DefFor(Weapon);
	FireCd = D.Gap;
	if (D.bMelee) MeleeHit();
	else HitscanShot();
}

void AN9Character::MeleeHit()
{
	const FVector Start = GetActorLocation();
	const FVector End = Start + GetActorForwardVector() * 180.f;
	FHitResult Hit;
	FCollisionQueryParams Params(SCENE_QUERY_STAT(N9Melee), false, this);
	if (GetWorld()->LineTraceSingleByChannel(Hit, Start, End, ECC_Pawn, Params) || GetWorld()->LineTraceSingleByChannel(Hit, Start, End, ECC_WorldDynamic, Params))
	{
		if (AN9Pedestrian* Ped = Cast<AN9Pedestrian>(Hit.GetActor()))
		{
			Ped->KnockDown(GetActorForwardVector() * 400.f);
			Ped->Health -= DefFor(Weapon).Damage;
			if (Ped->Team == EN9Team::Civilian)
			{
				TArray<AActor*> Wanted;
				UGameplayStatics::GetAllActorsOfClass(GetWorld(), AN9WantedSystem::StaticClass(), Wanted);
				if (Wanted.Num()) Cast<AN9WantedSystem>(Wanted[0])->Crime(0.45f, GetActorLocation());
			}
		}
		else if (AN9Vehicle* Car = Cast<AN9Vehicle>(Hit.GetActor()))
		{
			Car->Hurt(DefFor(Weapon).Damage * 0.4f);
		}
	}
}

void AN9Character::HitscanShot()
{
	if (Mag <= 0)
	{
		Reload();
		return;
	}
	--Mag;
	ReserveFor(Weapon) = FMath::Max(0, ReserveFor(Weapon) - 1);
	const FN9WeaponDef D = DefFor(Weapon);
	const FVector Start = FollowCamera->GetComponentLocation();
	for (int32 i = 0; i < D.Pellets; ++i)
	{
		FVector Dir = FollowCamera->GetForwardVector();
		Dir += FVector(FMath::FRandRange(-D.Spread, D.Spread), FMath::FRandRange(-D.Spread, D.Spread), FMath::FRandRange(-D.Spread, D.Spread));
		Dir.Normalize();
		FHitResult Hit;
		FCollisionQueryParams Params(SCENE_QUERY_STAT(N9Shot), false, this);
		if (CurrentVehicle) Params.AddIgnoredActor(CurrentVehicle);
		GetWorld()->LineTraceSingleByChannel(Hit, Start, Start + Dir * 16000.f, ECC_Visibility, Params);
		if (AN9Pedestrian* Ped = Cast<AN9Pedestrian>(Hit.GetActor()))
		{
			Ped->Health -= D.Damage;
			Ped->KnockDown(Dir * 500.f);
			TArray<AActor*> Wanted;
			UGameplayStatics::GetAllActorsOfClass(GetWorld(), AN9WantedSystem::StaticClass(), Wanted);
			if (Wanted.Num()) Cast<AN9WantedSystem>(Wanted[0])->Crime(Ped->Team == EN9Team::Police ? 0.9f : 1.3f, GetActorLocation());
		}
		else if (AN9Vehicle* Car = Cast<AN9Vehicle>(Hit.GetActor()))
		{
			Car->Hurt(D.Damage * 0.34f);
		}
	}
	TArray<AActor*> Wanted;
	UGameplayStatics::GetAllActorsOfClass(GetWorld(), AN9WantedSystem::StaticClass(), Wanted);
	if (Wanted.Num()) Cast<AN9WantedSystem>(Wanted[0])->Crime(0.3f, GetActorLocation());
	TArray<AActor*> Audio;
	UGameplayStatics::GetAllActorsOfClass(GetWorld(), AN9AudioDirector::StaticClass(), Audio);
	if (Audio.Num()) Cast<AN9AudioDirector>(Audio[0])->PlayHook(TEXT("shot"), GetActorLocation());
}

void AN9Character::TryEnterVehicle()
{
	TArray<AActor*> Cars;
	UGameplayStatics::GetAllActorsOfClass(GetWorld(), AN9Vehicle::StaticClass(), Cars);
	AN9Vehicle* Best = nullptr;
	float BestD = 280.f;
	for (AActor* A : Cars)
	{
		AN9Vehicle* Car = Cast<AN9Vehicle>(A);
		if (!Car || Car->IsWrecked()) continue;
		const float Dist = FVector::Dist(Car->GetActorLocation(), GetActorLocation());
		if (Dist < BestD)
		{
			BestD = Dist;
			Best = Car;
		}
	}
	if (!Best) return;
	if (Best->bTraffic || Best->bOccupied)
	{
		TArray<AActor*> Wanted;
		UGameplayStatics::GetAllActorsOfClass(GetWorld(), AN9WantedSystem::StaticClass(), Wanted);
		if (Wanted.Num()) Cast<AN9WantedSystem>(Wanted[0])->Crime(Best->bPolice ? 0.9f : 0.55f, GetActorLocation());
	}
	Best->Enter(this);
	CurrentVehicle = Best;
	if (APlayerController* PC = Cast<APlayerController>(GetController()))
	{
		PC->Possess(Best);
	}
}

void AN9Character::ExitVehicle()
{
	if (!CurrentVehicle) return;
	AN9Vehicle* Car = CurrentVehicle;
	CurrentVehicle = nullptr;
	Car->Exit();
	SetActorLocation(Car->GetActorLocation() + Car->GetActorRightVector() * 140.f + FVector(0, 0, 40));
	if (APlayerController* PC = Cast<APlayerController>(Car->GetController()))
	{
		PC->Possess(this);
	}
}

void AN9Character::Hurt(float Amount)
{
	if (Armour > 0.f)
	{
		const float Soak = FMath::Min(Armour, Amount * 0.75f);
		Armour -= Soak;
		Amount -= Soak;
	}
	Health -= Amount;
	if (Health <= 0.f)
	{
		Health = 0.f;
	}
}

float AN9Character::TakeDamage(float DamageAmount, FDamageEvent const& DamageEvent, AController* EventInstigator, AActor* DamageCauser)
{
	Hurt(DamageAmount);
	return DamageAmount;
}
