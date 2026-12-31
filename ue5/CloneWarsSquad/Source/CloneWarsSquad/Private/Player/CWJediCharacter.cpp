#include "Player/CWJediCharacter.h"
#include "Core/CWVisuals.h"
#include "Core/CWGameState.h"
#include "Combat/CWBlasterBolt.h"
#include "Squad/CWCloneCharacter.h"
#include "AI/CWDroidCharacter.h"
#include "Camera/CameraComponent.h"
#include "GameFramework/SpringArmComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/StaticMeshComponent.h"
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

ACWJediCharacter::ACWJediCharacter()
{
	PrimaryActorTick.bCanEverTick = true;

	GetCapsuleComponent()->InitCapsuleSize(38.f, 92.f);
	bUseControllerRotationYaw = false;
	GetCharacterMovement()->bOrientRotationToMovement = true;
	GetCharacterMovement()->RotationRate = FRotator(0.f, 540.f, 0.f);
	GetCharacterMovement()->MaxWalkSpeed = 480.f;
	GetCharacterMovement()->MaxWalkSpeedCrouched = 220.f;
	GetCharacterMovement()->JumpZVelocity = 520.f;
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
	CameraBoom->ProbeSize = 12.f;

	FollowCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("FollowCamera"));
	FollowCamera->SetupAttachment(CameraBoom, USpringArmComponent::SocketName);
	FollowCamera->bUsePawnControlRotation = false;

	SaberBlade = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("SaberBlade"));
	SaberBlade->SetupAttachment(RootComponent);
	SaberBlade->SetRelativeLocation(FVector(28.f, 22.f, 28.f));
	SaberBlade->SetRelativeRotation(FRotator(0.f, 0.f, 12.f));
	SaberBlade->SetRelativeScale3D(FVector(0.06f, 0.06f, 1.15f));
	SaberBlade->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	BlasterMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("BlasterMesh"));
	BlasterMesh->SetupAttachment(RootComponent);
	BlasterMesh->SetRelativeLocation(FVector(32.f, 18.f, 22.f));
	BlasterMesh->SetRelativeScale3D(FVector(0.55f, 0.08f, 0.12f));
	BlasterMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	BlasterMesh->SetHiddenInGame(true);

	GetMesh()->SetHiddenInGame(true);
	GetMesh()->SetCollisionEnabled(ECollisionEnabled::NoCollision);
}

void ACWJediCharacter::BeginPlay()
{
	Super::BeginPlay();
	Health = MaxHealth;
	if (UStaticMesh* Cyl = UCWVisuals::Cylinder())
	{
		SaberBlade->SetStaticMesh(Cyl);
		if (UMaterialInstanceDynamic* MID = UCWVisuals::Tint(SaberBlade, FLinearColor(0.15f, 0.45f, 1.f), 20.f))
		{
			SaberBlade->SetMaterial(0, MID);
		}
	}
	if (UStaticMesh* Cube = UCWVisuals::Cube())
	{
		BlasterMesh->SetStaticMesh(Cube);
		if (UMaterialInstanceDynamic* MID = UCWVisuals::Tint(BlasterMesh, FLinearColor(0.12f, 0.12f, 0.13f)))
		{
			BlasterMesh->SetMaterial(0, MID);
		}
	}
	RebuildBody();
	BuildRuntimeInput();
}

void ACWJediCharacter::RebuildBody()
{
	for (UStaticMeshComponent* Part : BodyParts)
	{
		if (Part)
		{
			Part->DestroyComponent();
		}
	}
	BodyParts.Reset();
	if (bCloneKit)
	{
		UCWVisuals::BuildCloneBody(this, RootComponent, ECWCloneId::Rex, BodyParts);
		SaberBlade->SetHiddenInGame(true);
		BlasterMesh->SetHiddenInGame(false);
	}
	else
	{
		UCWVisuals::BuildJediBody(this, RootComponent, BodyParts);
		SaberBlade->SetHiddenInGame(false);
		BlasterMesh->SetHiddenInGame(true);
	}
}

void ACWJediCharacter::ApplyKit(ECWPlayerKit Kit)
{
	bCloneKit = (Kit == ECWPlayerKit::CloneTrooper);
	MaxHealth = bCloneKit ? 120.f : 140.f;
	Health = MaxHealth;
	Ammo = 180;
	RebuildBody();
}

void ACWJediCharacter::NotifyMissionStarted()
{
	Invuln = 1.5f;
}

FVector ACWJediCharacter::GetCWAimPoint() const
{
	return GetActorLocation() + FVector(0.f, 0.f, 60.f);
}

void ACWJediCharacter::BuildRuntimeInput()
{
	APlayerController* PC = Cast<APlayerController>(GetController());
	if (!PC)
	{
		return;
	}
	Mapping = NewObject<UInputMappingContext>(this, TEXT("CW_IMC"));

	auto Make = [this](const TCHAR* Name, EInputActionValueType Type)
	{
		UInputAction* Action = NewObject<UInputAction>(this, Name);
		Action->ValueType = Type;
		return Action;
	};

	MoveAction = Make(TEXT("IA_Move"), EInputActionValueType::Axis2D);
	LookAction = Make(TEXT("IA_Look"), EInputActionValueType::Axis2D);
	JumpAction = Make(TEXT("IA_Jump"), EInputActionValueType::Boolean);
	SprintAction = Make(TEXT("IA_Sprint"), EInputActionValueType::Boolean);
	CrouchAction = Make(TEXT("IA_Crouch"), EInputActionValueType::Boolean);
	DodgeAction = Make(TEXT("IA_Dodge"), EInputActionValueType::Boolean);
	AttackAction = Make(TEXT("IA_Attack"), EInputActionValueType::Boolean);
	DeflectAction = Make(TEXT("IA_Deflect"), EInputActionValueType::Boolean);
	ForceAction = Make(TEXT("IA_Force"), EInputActionValueType::Boolean);
	FireAction = Make(TEXT("IA_Fire"), EInputActionValueType::Boolean);
	SwapAction = Make(TEXT("IA_Swap"), EInputActionValueType::Boolean);

	{
		FEnhancedActionKeyMapping& W = Mapping->MapKey(MoveAction, EKeys::W);
		UInputModifierSwizzleAxis* Swz = NewObject<UInputModifierSwizzleAxis>(Mapping);
		Swz->Order = EInputAxisSwizzle::YXZ;
		W.Modifiers.Add(Swz);
	}
	{
		FEnhancedActionKeyMapping& S = Mapping->MapKey(MoveAction, EKeys::S);
		UInputModifierSwizzleAxis* Swz = NewObject<UInputModifierSwizzleAxis>(Mapping);
		Swz->Order = EInputAxisSwizzle::YXZ;
		UInputModifierNegate* Neg = NewObject<UInputModifierNegate>(Mapping);
		S.Modifiers.Add(Swz);
		S.Modifiers.Add(Neg);
	}
	Mapping->MapKey(MoveAction, EKeys::D);
	{
		FEnhancedActionKeyMapping& A = Mapping->MapKey(MoveAction, EKeys::A);
		UInputModifierNegate* Neg = NewObject<UInputModifierNegate>(Mapping);
		A.Modifiers.Add(Neg);
	}

	Mapping->MapKey(LookAction, EKeys::MouseX);
	{
		FEnhancedActionKeyMapping& MY = Mapping->MapKey(LookAction, EKeys::MouseY);
		UInputModifierSwizzleAxis* Swz = NewObject<UInputModifierSwizzleAxis>(Mapping);
		Swz->Order = EInputAxisSwizzle::YXZ;
		UInputModifierNegate* Neg = NewObject<UInputModifierNegate>(Mapping);
		MY.Modifiers.Add(Swz);
		MY.Modifiers.Add(Neg);
	}

	Mapping->MapKey(JumpAction, EKeys::SpaceBar);
	Mapping->MapKey(SprintAction, EKeys::LeftShift);
	Mapping->MapKey(CrouchAction, EKeys::LeftControl);
	Mapping->MapKey(CrouchAction, EKeys::C);
	Mapping->MapKey(DodgeAction, EKeys::LeftAlt);
	Mapping->MapKey(AttackAction, EKeys::LeftMouseButton);
	Mapping->MapKey(FireAction, EKeys::LeftMouseButton);
	Mapping->MapKey(DeflectAction, EKeys::RightMouseButton);
	Mapping->MapKey(ForceAction, EKeys::Q);
	Mapping->MapKey(SwapAction, EKeys::X);

	if (UEnhancedInputLocalPlayerSubsystem* Sub = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(PC->GetLocalPlayer()))
	{
		Sub->AddMappingContext(Mapping, 1);
	}
}

void ACWJediCharacter::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);
	if (!MoveAction)
	{
		BuildRuntimeInput();
	}
	if (UEnhancedInputComponent* In = Cast<UEnhancedInputComponent>(PlayerInputComponent))
	{
		In->BindAction(MoveAction, ETriggerEvent::Triggered, this, &ACWJediCharacter::Move);
		In->BindAction(LookAction, ETriggerEvent::Triggered, this, &ACWJediCharacter::Look);
		In->BindAction(JumpAction, ETriggerEvent::Started, this, &ACWJediCharacter::JumpPressed);
		In->BindAction(JumpAction, ETriggerEvent::Completed, this, &ACharacter::StopJumping);
		In->BindAction(SprintAction, ETriggerEvent::Started, this, &ACWJediCharacter::StartSprint);
		In->BindAction(SprintAction, ETriggerEvent::Completed, this, &ACWJediCharacter::StopSprint);
		In->BindAction(CrouchAction, ETriggerEvent::Started, this, &ACWJediCharacter::ToggleCrouch);
		In->BindAction(DodgeAction, ETriggerEvent::Started, this, &ACWJediCharacter::Dodge);
		In->BindAction(AttackAction, ETriggerEvent::Started, this, &ACWJediCharacter::AttackPressed);
		In->BindAction(DeflectAction, ETriggerEvent::Started, this, &ACWJediCharacter::DeflectPressed);
		In->BindAction(DeflectAction, ETriggerEvent::Completed, this, &ACWJediCharacter::DeflectReleased);
		In->BindAction(ForceAction, ETriggerEvent::Started, this, &ACWJediCharacter::ForcePush);
		In->BindAction(SwapAction, ETriggerEvent::Started, this, &ACWJediCharacter::SwapKit);
	}
}

void ACWJediCharacter::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	Invuln = FMath::Max(0.f, Invuln - DeltaSeconds);
	AttackLock = FMath::Max(0.f, AttackLock - DeltaSeconds);
	DodgeCooldown = FMath::Max(0.f, DodgeCooldown - DeltaSeconds);
	ForceCooldown = FMath::Max(0.f, ForceCooldown - DeltaSeconds);
	FireCooldown = FMath::Max(0.f, FireCooldown - DeltaSeconds);
	ComboTimer = FMath::Max(0.f, ComboTimer - DeltaSeconds);
	if (ComboTimer <= 0.f)
	{
		ComboIndex = 0;
	}
	if (bDeflectHeld)
	{
		DeflectWindow = 0.22f;
	}
	else
	{
		DeflectWindow = FMath::Max(0.f, DeflectWindow - DeltaSeconds);
	}
	TickCombo(DeltaSeconds);
	TickDodge(DeltaSeconds);

	if (bCloneKit && FireAction)
	{
		if (APlayerController* PC = Cast<APlayerController>(GetController()))
		{
			if (PC->IsInputKeyDown(EKeys::LeftMouseButton))
			{
				FireBlaster();
			}
		}
	}

	const float Speed = bSprinting ? 760.f : (bIsCrouched ? 220.f : 480.f);
	GetCharacterMovement()->MaxWalkSpeed = Speed;
}

void ACWJediCharacter::Move(const FInputActionValue& Value)
{
	if (bDodging)
	{
		return;
	}
	const FVector2D Axis = Value.Get<FVector2D>();
	if (Controller)
	{
		const FRotator Yaw(0.f, Controller->GetControlRotation().Yaw, 0.f);
		AddMovementInput(FRotationMatrix(Yaw).GetUnitAxis(EAxis::X), Axis.Y);
		AddMovementInput(FRotationMatrix(Yaw).GetUnitAxis(EAxis::Y), Axis.X);
	}
}

void ACWJediCharacter::Look(const FInputActionValue& Value)
{
	const FVector2D Axis = Value.Get<FVector2D>();
	AddControllerYawInput(Axis.X);
	AddControllerPitchInput(Axis.Y);
}

void ACWJediCharacter::JumpPressed()
{
	if (!bDodging)
	{
		Jump();
	}
}

void ACWJediCharacter::StartSprint()
{
	bSprinting = true;
	if (bIsCrouched)
	{
		UnCrouch();
	}
}

void ACWJediCharacter::StopSprint()
{
	bSprinting = false;
}

void ACWJediCharacter::ToggleCrouch()
{
	if (bIsCrouched)
	{
		UnCrouch();
	}
	else
	{
		Crouch();
	}
}

void ACWJediCharacter::Dodge()
{
	if (bDodging || DodgeCooldown > 0.f)
	{
		return;
	}
	bDodging = true;
	DodgeTimer = 0.38f;
	DodgeCooldown = 0.85f;
	Invuln = 0.32f;
	DodgeDir = GetLastMovementInputVector();
	if (DodgeDir.IsNearlyZero())
	{
		DodgeDir = GetActorForwardVector();
	}
	DodgeDir.Z = 0.f;
	DodgeDir.Normalize();
	LaunchCharacter(DodgeDir * 980.f + FVector(0, 0, 80.f), true, true);
	if (bIsCrouched)
	{
		UnCrouch();
	}
}

void ACWJediCharacter::TickDodge(float DeltaSeconds)
{
	if (!bDodging)
	{
		return;
	}
	DodgeTimer -= DeltaSeconds;
	if (DodgeTimer <= 0.f)
	{
		bDodging = false;
	}
}

void ACWJediCharacter::Landed(const FHitResult& Hit)
{
	Super::Landed(Hit);
	bDodging = false;
}

void ACWJediCharacter::AttackPressed()
{
	if (bCloneKit)
	{
		FireBlaster();
		return;
	}
	if (AttackLock > 0.f || bDodging)
	{
		return;
	}
	ComboIndex = (ComboTimer > 0.f) ? FMath::Min(ComboIndex + 1, 2) : 0;
	ComboTimer = 0.55f;
	AttackLock = 0.28f;
	PerformSaberHit();
	const float Yaw = (ComboIndex == 1) ? -35.f : (ComboIndex == 2 ? 40.f : 0.f);
	SaberBlade->SetRelativeRotation(FRotator(ComboIndex * 18.f, Yaw, 12.f + ComboIndex * 10.f));
}

void ACWJediCharacter::TickCombo(float DeltaSeconds)
{
	if (!bCloneKit && ComboTimer <= 0.f)
	{
		SaberBlade->SetRelativeRotation(FRotator(0.f, 0.f, 12.f));
	}
}

void ACWJediCharacter::PerformSaberHit()
{
	const FVector Start = GetActorLocation() + FVector(0, 0, 40.f);
	const FVector End = Start + GetActorForwardVector() * (ComboIndex == 2 ? 210.f : 170.f);
	TArray<FHitResult> Hits;
	FCollisionQueryParams Params(SCENE_QUERY_STAT(Saber), false, this);
	GetWorld()->SweepMultiByChannel(Hits, Start, End, FQuat::Identity, ECC_Pawn, FCollisionShape::MakeSphere(42.f), Params);
	TSet<AActor*> HitActors;
	for (const FHitResult& Hit : Hits)
	{
		AActor* Other = Hit.GetActor();
		if (!Other || HitActors.Contains(Other))
		{
			continue;
		}
		HitActors.Add(Other);
		if (ICWDamageable* Dmg = Cast<ICWDamageable>(Other))
		{
			if (Dmg->GetCWTeam() != ECWTeam::Republic)
			{
				const float DmgAmt = 28.f + ComboIndex * 10.f;
				Dmg->ApplyCWDamage(DmgAmt, this, GetActorForwardVector(), false);
			}
		}
	}
}

void ACWJediCharacter::DeflectPressed()
{
	if (bCloneKit)
	{
		return;
	}
	bDeflectHeld = true;
	DeflectWindow = 0.28f;
}

void ACWJediCharacter::DeflectReleased()
{
	bDeflectHeld = false;
}

void ACWJediCharacter::TryDeflectBolt(ACWBlasterBolt* Bolt)
{
	if (!Bolt || bCloneKit || Health <= 0.f)
	{
		return;
	}
	if (!bDeflectHeld && DeflectWindow <= 0.f)
	{
		return;
	}
	const FVector ToBolt = Bolt->GetActorLocation() - GetCWAimPoint();
	if (ToBolt.Size() > 220.f)
	{
		return;
	}
	const FVector Incoming = -Bolt->GetVelocity().GetSafeNormal();
	if (FVector::DotProduct(GetActorForwardVector(), Incoming) < 0.05f && !bDeflectHeld)
	{
		return;
	}

	AActor* Best = nullptr;
	float BestDist = 2800.f;
	TArray<AActor*> Droids;
	UGameplayStatics::GetAllActorsOfClass(GetWorld(), ACWDroidCharacter::StaticClass(), Droids);
	for (AActor* D : Droids)
	{
		if (ICWDamageable* Dmg = Cast<ICWDamageable>(D))
		{
			if (!Dmg->IsCWAlive())
			{
				continue;
			}
		}
		const float Dist = FVector::Dist(D->GetActorLocation(), GetActorLocation());
		if (Dist < BestDist)
		{
			BestDist = Dist;
			Best = D;
		}
	}
	FVector Dir = Best ? (Best->GetActorLocation() + FVector(0, 0, 50.f) - Bolt->GetActorLocation()) : GetActorForwardVector();
	Bolt->Deflect(this, Dir);
}

void ACWJediCharacter::ForcePush()
{
	if (bCloneKit || ForceCooldown > 0.f)
	{
		return;
	}
	ForceCooldown = 3.4f;
	const FVector Origin = GetActorLocation();
	TArray<FOverlapResult> Overlaps;
	FCollisionQueryParams Params(SCENE_QUERY_STAT(ForcePush), false, this);
	GetWorld()->OverlapMultiByChannel(Overlaps, Origin, FQuat::Identity, ECC_Pawn, FCollisionShape::MakeSphere(620.f), Params);
	for (const FOverlapResult& Overlap : Overlaps)
	{
		AActor* Other = Overlap.GetActor();
		if (!Other)
		{
			continue;
		}
		const FVector Delta = Other->GetActorLocation() - Origin;
		if (FVector::DotProduct(GetActorForwardVector(), Delta.GetSafeNormal()) < 0.25f)
		{
			continue;
		}
		if (ACharacter* Ch = Cast<ACharacter>(Other))
		{
			if (ICWDamageable* Dmg = Cast<ICWDamageable>(Other))
			{
				if (Dmg->GetCWTeam() == ECWTeam::Republic)
				{
					continue;
				}
				Dmg->ApplyCWDamage(16.f, this, Delta.GetSafeNormal(), false);
			}
			Ch->LaunchCharacter(Delta.GetSafeNormal() * 1400.f + FVector(0, 0, 280.f), true, true);
		}
	}
	if (ACWGameState* GS = GetWorld()->GetGameState<ACWGameState>())
	{
		GS->Caption(TEXT("Force push"));
	}
}

void ACWJediCharacter::FireBlaster()
{
	if (!bCloneKit || FireCooldown > 0.f || Ammo <= 0)
	{
		return;
	}
	FireCooldown = 0.12f;
	Ammo--;
	FVector CamLoc;
	FRotator CamRot;
	if (APlayerController* PC = Cast<APlayerController>(GetController()))
	{
		PC->GetPlayerViewPoint(CamLoc, CamRot);
	}
	else
	{
		CamLoc = GetActorLocation();
		CamRot = GetActorRotation();
	}
	SpawnBolt(CamRot.Vector(), 14.f, FLinearColor(0.2f, 0.45f, 1.f));
}

void ACWJediCharacter::SpawnBolt(const FVector& Dir, float Damage, const FLinearColor& Color)
{
	const FVector Muzzle = GetActorLocation() + FVector(0, 0, 50.f) + Dir * 50.f;
	FActorSpawnParameters Params;
	Params.Owner = this;
	Params.Instigator = this;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	if (ACWBlasterBolt* Bolt = GetWorld()->SpawnActor<ACWBlasterBolt>(Muzzle, Dir.Rotation(), Params))
	{
		Bolt->InitBolt(Dir, ECWTeam::Republic, this, Damage, 4600.f, Color);
	}
}

void ACWJediCharacter::SwapKit()
{
	ApplyKit(bCloneKit ? ECWPlayerKit::Jedi : ECWPlayerKit::CloneTrooper);
	if (ACWGameState* GS = GetWorld()->GetGameState<ACWGameState>())
	{
		GS->Caption(bCloneKit ? TEXT("DC-15 ready") : TEXT("Lightsaber ready"));
	}
}

void ACWJediCharacter::ApplyCWDamage(float Amount, AActor* DamageInstigator, const FVector& HitDirection, bool bDeflectedBolt)
{
	if (Health <= 0.f || Invuln > 0.f)
	{
		return;
	}
	if (!bCloneKit && (bDeflectHeld || DeflectWindow > 0.f) && !bDeflectedBolt)
	{
		return;
	}
	Health = FMath::Max(0.f, Health - Amount);
	LaunchCharacter(HitDirection.GetSafeNormal() * 80.f, false, false);
	if (Health <= 0.f)
	{
		if (ACWGameState* GS = GetWorld()->GetGameState<ACWGameState>())
		{
			GS->Phase = ECWMissionPhase::Failed;
			GS->Caption(TEXT("You are down. Press Enter after loadout to retry from the editor."));
		}
		DisableInput(Cast<APlayerController>(GetController()));
	}
}
