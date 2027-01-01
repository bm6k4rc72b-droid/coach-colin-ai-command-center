#include "Player/ORJediCharacter.h"
#include "Core/ORVisuals.h"
#include "Core/ORCharacterSlot.h"
#include "Core/ORGameInstance.h"
#include "Combat/ORBlasterBolt.h"
#include "Combat/ORSaberThrow.h"
#include "FX/ORHitShake.h"
#include "FX/ORVFX.h"
#include "AI/ORDroidCharacter.h"
#include "Camera/CameraComponent.h"
#include "GameFramework/SpringArmComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Animation/AnimMontage.h"
#include "Animation/AnimInstance.h"
#include "Components/PointLightComponent.h"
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
#include "GameFramework/PlayerController.h"

AORJediCharacter::AORJediCharacter()
{
	PrimaryActorTick.bCanEverTick = true;
	GetCapsuleComponent()->InitCapsuleSize(38.f, 92.f);
	bUseControllerRotationYaw = false;
	GetCharacterMovement()->bOrientRotationToMovement = true;
	GetCharacterMovement()->RotationRate = FRotator(0.f, 540.f, 0.f);
	GetCharacterMovement()->MaxWalkSpeed = 470.f;
	GetCharacterMovement()->JumpZVelocity = 620.f;
	GetCharacterMovement()->AirControl = 0.35f;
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

	SaberLight = CreateDefaultSubobject<UPointLightComponent>(TEXT("SaberLight"));
	SaberLight->SetupAttachment(RootComponent);
	SaberLight->SetRelativeLocation(FVector(28.f, 22.f, 40.f));
	SaberLight->SetIntensity(0.f);
	SaberLight->SetAttenuationRadius(420.f);
	SaberLight->SetCastShadows(false);
	SaberLight->SetMobility(EComponentMobility::Movable);

	GetMesh()->SetRelativeLocation(FVector(0.f, 0.f, -92.f));
	GetMesh()->SetRelativeRotation(FRotator(0.f, -90.f, 0.f));
	GetMesh()->SetCollisionEnabled(ECollisionEnabled::NoCollision);
}

void AORJediCharacter::BeginPlay()
{
	Super::BeginPlay();
	if (UORGameInstance* GI = Cast<UORGameInstance>(GetGameInstance()))
	{
		JediId = GI->SelectedJedi;
		Bacta = GI->Bacta;
	}
	ApplyJedi(JediId);
	BuildRuntimeInput();
	Health = MaxHealth;
	Force = MaxForce;
}

void AORJediCharacter::ApplyJedi(EORJediId Id)
{
	JediId = Id;
	Form = (Id == EORJediId::ObiWan) ? EORSaberForm::Soresu : EORSaberForm::DjemSo;
	SaberColor = (Id == EORJediId::ObiWan) ? FLinearColor(0.22f, 0.62f, 1.f) : FLinearColor(0.16f, 0.48f, 1.f);
	MaxHealth = (Form == EORSaberForm::Soresu) ? 115.f : 100.f;
	Health = FMath::Min(Health, MaxHealth);
	if (UORGameInstance* GI = Cast<UORGameInstance>(GetGameInstance()))
	{
		GI->SelectedJedi = Id;
	}
	RebuildLook();
}

FString AORJediCharacter::GetJediName() const
{
	return JediId == EORJediId::ObiWan ? TEXT("Obi-Wan Kenobi") : TEXT("Anakin Skywalker");
}

void AORJediCharacter::RebuildLook()
{
	UORVisuals::ClearParts(BodyParts);
	const FName SlotId = JediId == EORJediId::ObiWan ? FName(TEXT("ObiWan")) : FName(TEXT("Anakin"));
	UORCharacterSlot* SlotAsset = UORVisuals::LoadSlot(SlotId);
	const bool bSkel = UORVisuals::TryApplySlot(GetMesh(), SlotAsset, JediId == EORJediId::ObiWan);
	if (!bSkel)
	{
		GetMesh()->SetHiddenInGame(true);
		UORVisuals::BuildJediBody(this, RootComponent, JediId, BodyParts);
	}
	if (SaberHilt) { SaberHilt->DestroyComponent(); SaberHilt = nullptr; }
	if (SaberBlade) { SaberBlade->DestroyComponent(); SaberBlade = nullptr; }
	if (SaberGlow) { SaberGlow->DestroyComponent(); SaberGlow = nullptr; }
	USceneComponent* AttachParent = bSkel ? Cast<USceneComponent>(GetMesh()) : RootComponent.Get();
	UORVisuals::BuildSaber(this, AttachParent, SaberColor, SaberHilt, SaberBlade, SaberGlow);
	if (bSkel && SaberHilt)
	{
		FName HandSocket = TEXT("hand_r");
		if (GetMesh()->DoesSocketExist(TEXT("saber_socket")))
		{
			HandSocket = TEXT("saber_socket");
		}
		else if (!GetMesh()->DoesSocketExist(HandSocket) && GetMesh()->DoesSocketExist(TEXT("RightHand")))
		{
			HandSocket = TEXT("RightHand");
		}
		SaberHilt->AttachToComponent(GetMesh(), FAttachmentTransformRules::SnapToTargetNotIncludingScale, HandSocket);
		// Align hilt and blade forward (+X) and up (+Z) out of the hero's fist in actor space.
		const FQuat SockToActor = GetMesh()->GetSocketTransform(HandSocket, RTS_Actor).GetRotation();
		const FVector DesiredActorDir = FVector(0.62f, 0.16f, 0.77f).GetSafeNormal();
		const FVector DesiredLocalDir = SockToActor.UnrotateVector(DesiredActorDir).GetSafeNormal();
		const FQuat SaberRelQ = FQuat::FindBetweenNormals(FVector::UpVector, DesiredLocalDir);
		const FRotator SaberRelRot = SaberRelQ.Rotator();
		SaberHilt->SetRelativeRotation(SaberRelRot);
		// saber_socket inherits the imported root scale of 100, which would make the saber enormous.
		const float SocketScale = GetMesh()->GetSocketTransform(HandSocket).GetScale3D().GetAbsMax();
		if (SocketScale > 1000.f)
		{
			const float Fix = 1.f / SocketScale;
			SaberHilt->SetRelativeScale3D(SaberHilt->GetRelativeScale3D() * Fix);
			if (SaberBlade) { SaberBlade->SetRelativeScale3D(SaberBlade->GetRelativeScale3D() * Fix); }
			if (SaberGlow) { SaberGlow->SetRelativeScale3D(SaberGlow->GetRelativeScale3D() * Fix); }
			if (SaberBlade) { SaberBlade->SetRelativeLocation(SaberBlade->GetRelativeLocation() * Fix); }
			if (SaberGlow) { SaberGlow->SetRelativeLocation(SaberGlow->GetRelativeLocation() * Fix); }
		}
		// Attach to the hand beside the hilt so the blade does not inherit the hilt's small scale.
		const float BladeSocketScale = GetMesh()->GetSocketTransform(HandSocket).GetScale3D().GetAbsMax();
		const float BladeAlong = (BladeSocketScale > 10.f) ? (62.f / BladeSocketScale) : 62.f;
		for (UStaticMeshComponent* Part : { SaberBlade.Get(), SaberGlow.Get() })
		{
			if (Part)
			{
				Part->AttachToComponent(GetMesh(), FAttachmentTransformRules::SnapToTargetNotIncludingScale, HandSocket);
				Part->SetRelativeLocation(SaberRelQ.RotateVector(FVector(0.f, 0.f, BladeAlong)));
				Part->SetRelativeRotation(SaberRelRot);
			}
		}
	}
	else if (SaberHilt)
	{
		SaberHilt->SetRelativeLocation(FVector(18.f, 22.f, 8.f));
		SaberHilt->SetRelativeRotation(FRotator(0.f, 0.f, 12.f));
		for (UStaticMeshComponent* Part : { SaberBlade.Get(), SaberGlow.Get() })
		{
			if (Part)
			{
				Part->AttachToComponent(RootComponent, FAttachmentTransformRules::KeepRelativeTransform);
				Part->SetRelativeRotation(SaberHilt->GetRelativeRotation());
				Part->SetRelativeLocation(SaberHilt->GetRelativeLocation() + SaberHilt->GetRelativeRotation().RotateVector(FVector(0, 0, 62)));
			}
		}
	}
		const bool bShow = bSaberOn && !bSaberThrown;
	if (SaberBlade) { SaberBlade->SetHiddenInGame(!bShow); }
	if (SaberGlow) { SaberGlow->SetHiddenInGame(!bShow); }
	SaberLight->SetIntensity(bShow ? 500.f : 0.f);
}

void AORJediCharacter::BuildRuntimeInput()
{
	Mapping = NewObject<UInputMappingContext>(this, TEXT("OR_Jedi_IMC"));
	auto Make = [this](const TCHAR* Name, EInputActionValueType Type)
	{
		UInputAction* A = NewObject<UInputAction>(this, Name);
		A->ValueType = Type;
		return A;
	};
	MoveAction = Make(TEXT("IA_Move"), EInputActionValueType::Axis2D);
	LookAction = Make(TEXT("IA_Look"), EInputActionValueType::Axis2D);
	JumpAction = Make(TEXT("IA_Jump"), EInputActionValueType::Boolean);
	SprintAction = Make(TEXT("IA_Sprint"), EInputActionValueType::Boolean);
	AttackAction = Make(TEXT("IA_Attack"), EInputActionValueType::Boolean);
	GuardAction = Make(TEXT("IA_Guard"), EInputActionValueType::Boolean);
	GuardAltAction = Make(TEXT("IA_GuardAlt"), EInputActionValueType::Boolean);
	DodgeAction = Make(TEXT("IA_Dodge"), EInputActionValueType::Boolean);
	LockAction = Make(TEXT("IA_Lock"), EInputActionValueType::Boolean);
	PushAction = Make(TEXT("IA_Push"), EInputActionValueType::Boolean);
	PullAction = Make(TEXT("IA_Pull"), EInputActionValueType::Boolean);
	LightningAction = Make(TEXT("IA_Lightning"), EInputActionValueType::Boolean);
	ThrowAction = Make(TEXT("IA_Throw"), EInputActionValueType::Boolean);
	BarrierAction = Make(TEXT("IA_Barrier"), EInputActionValueType::Boolean);
	FuryAction = Make(TEXT("IA_Fury"), EInputActionValueType::Boolean);
	BactaAction = Make(TEXT("IA_Bacta"), EInputActionValueType::Boolean);
	IgniteAction = Make(TEXT("IA_Ignite"), EInputActionValueType::Boolean);
	ViewAction = Make(TEXT("IA_View"), EInputActionValueType::Boolean);
	WheelAction = Make(TEXT("IA_Wheel"), EInputActionValueType::Boolean);
	RendAction = Make(TEXT("IA_Rend"), EInputActionValueType::Boolean);
	SwitchAction = Make(TEXT("IA_Switch"), EInputActionValueType::Boolean);

	{
		FEnhancedActionKeyMapping& MapW = Mapping->MapKey(MoveAction, EKeys::W);
		UInputModifierSwizzleAxis* SwzW = NewObject<UInputModifierSwizzleAxis>(Mapping);
		SwzW->Order = EInputAxisSwizzle::YXZ;
		MapW.Modifiers.Add(SwzW);
	}
	{
		FEnhancedActionKeyMapping& MapS = Mapping->MapKey(MoveAction, EKeys::S);
		UInputModifierSwizzleAxis* SwzS = NewObject<UInputModifierSwizzleAxis>(Mapping);
		SwzS->Order = EInputAxisSwizzle::YXZ;
		UInputModifierNegate* NegS = NewObject<UInputModifierNegate>(Mapping);
		MapS.Modifiers.Add(SwzS);
		MapS.Modifiers.Add(NegS);
	}
	Mapping->MapKey(MoveAction, EKeys::D);
	{
		FEnhancedActionKeyMapping& MapA = Mapping->MapKey(MoveAction, EKeys::A);
		UInputModifierNegate* NegA = NewObject<UInputModifierNegate>(Mapping);
		MapA.Modifiers.Add(NegA);
	}
	Mapping->MapKey(LookAction, EKeys::MouseX);
	{
		FEnhancedActionKeyMapping& MapMY = Mapping->MapKey(LookAction, EKeys::MouseY);
		UInputModifierSwizzleAxis* SwzY = NewObject<UInputModifierSwizzleAxis>(Mapping);
		SwzY->Order = EInputAxisSwizzle::YXZ;
		UInputModifierNegate* NegY = NewObject<UInputModifierNegate>(Mapping);
		MapMY.Modifiers.Add(SwzY);
		MapMY.Modifiers.Add(NegY);
	}
	Mapping->MapKey(JumpAction, EKeys::SpaceBar);
	Mapping->MapKey(SprintAction, EKeys::LeftShift);
	Mapping->MapKey(AttackAction, EKeys::LeftMouseButton);
	Mapping->MapKey(GuardAction, EKeys::RightMouseButton);
	Mapping->MapKey(GuardAltAction, EKeys::C);
	Mapping->MapKey(DodgeAction, EKeys::LeftAlt);
	Mapping->MapKey(LockAction, EKeys::MiddleMouseButton);
	Mapping->MapKey(LockAction, EKeys::B);
	Mapping->MapKey(PushAction, EKeys::Q);
	Mapping->MapKey(PullAction, EKeys::E);
	Mapping->MapKey(LightningAction, EKeys::F);
	Mapping->MapKey(ThrowAction, EKeys::R);
	Mapping->MapKey(BarrierAction, EKeys::X);
	Mapping->MapKey(FuryAction, EKeys::T);
	Mapping->MapKey(BactaAction, EKeys::H);
	Mapping->MapKey(IgniteAction, EKeys::Z);
	Mapping->MapKey(ViewAction, EKeys::V);
	Mapping->MapKey(WheelAction, EKeys::G);
	Mapping->MapKey(RendAction, EKeys::Y);
	Mapping->MapKey(SwitchAction, EKeys::Tab);

	if (APlayerController* PC = Cast<APlayerController>(GetController()))
	{
		if (UEnhancedInputLocalPlayerSubsystem* Sub = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(PC->GetLocalPlayer()))
		{
			Sub->AddMappingContext(Mapping, 1);
		}
	}
}

void AORJediCharacter::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);
	if (!Mapping)
	{
		BuildRuntimeInput();
	}
	if (UEnhancedInputComponent* In = Cast<UEnhancedInputComponent>(PlayerInputComponent))
	{
		In->BindAction(MoveAction, ETriggerEvent::Triggered, this, &AORJediCharacter::Move);
		In->BindAction(LookAction, ETriggerEvent::Triggered, this, &AORJediCharacter::Look);
		In->BindAction(JumpAction, ETriggerEvent::Started, this, &AORJediCharacter::Jump);
		In->BindAction(SprintAction, ETriggerEvent::Started, this, &AORJediCharacter::StartSprint);
		In->BindAction(SprintAction, ETriggerEvent::Completed, this, &AORJediCharacter::StopSprint);
		In->BindAction(AttackAction, ETriggerEvent::Started, this, &AORJediCharacter::AttackPressed);
		In->BindAction(AttackAction, ETriggerEvent::Completed, this, &AORJediCharacter::AttackReleased);
		In->BindAction(GuardAction, ETriggerEvent::Started, this, &AORJediCharacter::GuardPressed);
		In->BindAction(GuardAction, ETriggerEvent::Completed, this, &AORJediCharacter::GuardReleased);
		In->BindAction(GuardAltAction, ETriggerEvent::Started, this, &AORJediCharacter::GuardPressed);
		In->BindAction(GuardAltAction, ETriggerEvent::Completed, this, &AORJediCharacter::GuardReleased);
		In->BindAction(DodgeAction, ETriggerEvent::Started, this, &AORJediCharacter::Dodge);
		In->BindAction(LockAction, ETriggerEvent::Started, this, &AORJediCharacter::LockOn);
		In->BindAction(PushAction, ETriggerEvent::Started, this, &AORJediCharacter::ForcePush);
		In->BindAction(PullAction, ETriggerEvent::Started, this, &AORJediCharacter::PullPressed);
		In->BindAction(PullAction, ETriggerEvent::Completed, this, &AORJediCharacter::PullReleased);
		In->BindAction(LightningAction, ETriggerEvent::Started, this, &AORJediCharacter::LightningPressed);
		In->BindAction(LightningAction, ETriggerEvent::Completed, this, &AORJediCharacter::LightningReleased);
		In->BindAction(ThrowAction, ETriggerEvent::Started, this, &AORJediCharacter::ThrowSaber);
		In->BindAction(BarrierAction, ETriggerEvent::Started, this, &AORJediCharacter::BarrierPressed);
		In->BindAction(BarrierAction, ETriggerEvent::Completed, this, &AORJediCharacter::BarrierReleased);
		In->BindAction(FuryAction, ETriggerEvent::Started, this, &AORJediCharacter::Fury);
		In->BindAction(BactaAction, ETriggerEvent::Started, this, &AORJediCharacter::BactaHeal);
		In->BindAction(IgniteAction, ETriggerEvent::Started, this, &AORJediCharacter::ToggleSaber);
		In->BindAction(ViewAction, ETriggerEvent::Started, this, &AORJediCharacter::ToggleView);
		In->BindAction(WheelAction, ETriggerEvent::Started, this, &AORJediCharacter::WheelPressed);
		In->BindAction(WheelAction, ETriggerEvent::Completed, this, &AORJediCharacter::WheelReleased);
		In->BindAction(RendAction, ETriggerEvent::Started, this, &AORJediCharacter::Rend);
		In->BindAction(SwitchAction, ETriggerEvent::Started, this, &AORJediCharacter::SwitchJedi);
	}
}

void AORJediCharacter::Move(const FInputActionValue& Value)
{
	if (!bCombatEnabled && Health > 0.f)
	{
		// Loadout still allows walking the command post.
	}
	const FVector2D Axis = Value.Get<FVector2D>();
	if (Controller)
	{
		const FRotator Yaw(0.f, Controller->GetControlRotation().Yaw, 0.f);
		AddMovementInput(FRotationMatrix(Yaw).GetUnitAxis(EAxis::X), Axis.Y);
		AddMovementInput(FRotationMatrix(Yaw).GetUnitAxis(EAxis::Y), Axis.X);
	}
}

void AORJediCharacter::Look(const FInputActionValue& Value)
{
	const FVector2D Axis = Value.Get<FVector2D>();
	AddControllerYawInput(Axis.X);
	AddControllerPitchInput(Axis.Y);
	if (bWheelOpen)
	{
		const int32 Idx = FMath::Clamp(FMath::FloorToInt((Axis.X + 1.f) * 3.f), 0, 5);
		WheelPower = static_cast<EORPower>(Idx);
	}
}

void AORJediCharacter::StartSprint()
{
	bSprinting = true;
	GetCharacterMovement()->MaxWalkSpeed = 720.f;
}

void AORJediCharacter::StopSprint()
{
	bSprinting = false;
	GetCharacterMovement()->MaxWalkSpeed = 470.f;
}

void AORJediCharacter::Jump()
{
	if (Health <= 0.f)
	{
		return;
	}
	if (GetCharacterMovement()->IsMovingOnGround())
	{
		JumpsUsed = 1;
		Super::Jump();
	}
	else if (JumpsUsed < 2 && Force > 8.f)
	{
		JumpsUsed = 2;
		Force -= 8.f;
		LaunchCharacter(FVector(0, 0, 780.f) + GetActorForwardVector() * 180.f, false, true);
		UORVFX::Burst(GetWorld(), GetActorLocation(), SaberColor, 1.1f);
	}
}

void AORJediCharacter::Landed(const FHitResult& Hit)
{
	Super::Landed(Hit);
	JumpsUsed = 0;
}

void AORJediCharacter::AttackPressed()
{
	bAttackHeld = true;
	AttackHold = 0.f;
	if (!bCombatEnabled)
	{
		ConfirmLoadout();
		return;
	}
	if (!bSaberOn)
	{
		ToggleSaber();
		return;
	}
}

void AORJediCharacter::AttackReleased()
{
	if (!bAttackHeld)
	{
		return;
	}
	bAttackHeld = false;
	if (!bCombatEnabled || !bSaberOn || bSaberThrown || AttackLock > 0.f)
	{
		return;
	}
	const bool bHeavy = AttackHold > 0.32f;
	if (!bGuarding)
	{
		static const TCHAR* ComboPaths[3] = {
			TEXT("/Game/Anims/M2M/Anakin/AM_Anakin_Combo1.AM_Anakin_Combo1"),
			TEXT("/Game/Anims/M2M/Anakin/AM_Anakin_Combo2.AM_Anakin_Combo2"),
			TEXT("/Game/Anims/M2M/Anakin/AM_Anakin_Combo3.AM_Anakin_Combo3")
		};
		const int32 Step = bHeavy ? 0 : (ComboTimer > 0.f ? (ComboIndex % 3) : 0);
		static const float LightDelays[3] = { 0.20f, 0.24f, 0.45f };
		static const float LightLocks[3]  = { 0.38f, 0.46f, 0.85f };
		PlayHeroMontage(bHeavy ? TEXT("/Game/Anims/M2M/Anakin/AM_Anakin_Heavy.AM_Anakin_Heavy") : ComboPaths[Step]);
		PendingHitDelay = bHeavy ? 0.72f : LightDelays[Step];
		bPendingHeavy = bHeavy;
		AttackLock = bHeavy ? 1.25f : LightLocks[Step];
		return;
	}
	if (bGuarding)
	{
		PerformSaberHit(false);
		return;
	}
	PerformSaberHit(bHeavy);
}

void AORJediCharacter::PerformSaberHit(bool bHeavy)
{
	if (Stamina < (bHeavy ? 18.f : 5.f))
	{
		return;
	}
	Stamina -= bHeavy ? 18.f : 5.f;
	// Short curved lightsaber swing trail, only for a valid attack.
	if (UWorld* W = GetWorld())
	{
		const FVector Center = GetActorLocation() + GetActorForwardVector() * 70.f + GetActorRightVector() * 10.f + FVector(0.f, 0.f, 15.f);
		const FVector TrailU = (GetActorRightVector() * 0.45f + GetActorUpVector() * (bHeavy ? 0.95f : 0.8f) + GetActorForwardVector() * 0.25f).GetSafeNormal();
		const FVector SwingAxis = (GetActorRightVector() * 0.8f - GetActorUpVector() * 0.45f).GetSafeNormal();
		const float TrailRadius = bHeavy ? 135.f : 115.f;
		UORVFX::SegmentArc(W, Center, TrailU, SwingAxis, TrailRadius, -105.f, 105.f, 20, 8.f, SaberColor, 0.40f, this);
		UORVFX::SegmentArc(W, Center, TrailU, SwingAxis, TrailRadius - 8.f, -95.f, 105.f, 20, 8.f, SaberColor, 0.34f, this);
		UORVFX::SegmentArc(W, Center, TrailU, SwingAxis, TrailRadius - 16.f, -80.f, 105.f, 18, 5.f, FLinearColor(0.15f, 0.45f, 1.f), 0.26f, this);
	}
	const int32 Chain = bHeavy ? 0 : (ComboTimer > 0.f ? (ComboIndex % 5) : 0);
	ComboIndex = bHeavy ? 0 : Chain + 1;
	ComboTimer = 0.85f;
	AttackLock = bHeavy ? 0.72f : (Form == EORSaberForm::DjemSo ? 0.34f : 0.40f);
	const float FormMul = Form == EORSaberForm::DjemSo ? 1.18f : 0.92f;
	const float FuryMul = FuryTime > 0.f ? 1.6f : 1.f;
	const float Damage = (bHeavy ? 34.f : (Chain == 4 ? 26.f : 16.f + Chain * 2.f)) * FormMul * FuryMul;
	const float Reach = bHeavy ? 280.f : 230.f;

	TArray<AActor*> Targets;
	UGameplayStatics::GetAllActorsWithInterface(GetWorld(), UORDamageable::StaticClass(), Targets);
	bool bHit = false;
	for (AActor* Actor : Targets)
	{
		if (!Actor || Actor == this)
		{
			continue;
		}
		IORDamageable* Dmg = Cast<IORDamageable>(Actor);
		if (!Dmg || !Dmg->IsORAlive() || Dmg->GetORTeam() == EORTeam::Republic)
		{
			continue;
		}
		const FVector To = Dmg->GetORAimPoint() - GetActorLocation();
		if (To.Size() > Reach)
		{
			continue;
		}
		if (FVector::DotProduct(GetActorForwardVector(), To.GetSafeNormal()) < 0.25f)
		{
			continue;
		}
		FORHitInfo Info;
		Info.Amount = Damage;
		Info.bSaber = true;
		Info.bHeavy = bHeavy;
		Info.Direction = GetActorForwardVector();
		Dmg->ApplyORDamage(Info, this);
		bHit = true;
		UORVFX::Burst(GetWorld(), Dmg->GetORAimPoint(), SaberColor, bHeavy ? 1.4f : 1.f);
	}
	if (bHit)
	{
		HitStop(bHeavy ? 0.08f : 0.045f);
		ShakeCam();
		FuryMeter = FMath::Min(100.f, FuryMeter + 4.f);
	}
	// Keep the socket-aligned saber rotation; do not twist the blade off the grip.
}

void AORJediCharacter::GuardPressed()
{
	if (!bSaberOn || bSaberThrown)
	{
		return;
	}
	bGuarding = true;
	GuardAge = 0.f;
	bGuardPoseHeld = false;
	PlayHeroMontage(TEXT("/Game/Anims/M2M/Anakin/AM_Anakin_Guard.AM_Anakin_Guard"), 1.f, true);
}

void AORJediCharacter::GuardReleased()
{
	bGuarding = false;
	bGuardPoseHeld = false;
	StopHeroMontage();
}

void AORJediCharacter::TryDeflectBolt(AORBlasterBolt* Bolt)
{
	if (!Bolt || !bGuarding || !bSaberOn || Bolt->bDeflected)
	{
		return;
	}
	const float Dist = FVector::Dist(Bolt->GetActorLocation(), GetActorLocation() + FVector(0, 0, 40));
	if (Dist > 160.f)
	{
		return;
	}
	const float Window = Form == EORSaberForm::Soresu ? 0.32f : 0.20f;
	const bool bPerfect = GuardAge <= Window;
	FVector Dir = GetActorForwardVector();
	if (AActor* Target = FindLockTarget())
	{
		Dir = (Target->GetActorLocation() - Bolt->GetActorLocation()).GetSafeNormal();
	}
	Bolt->Deflect(this, Dir, bPerfect);
	PlayHeroMontage(bPerfect ? TEXT("/Game/Anims/M2M/Anakin/AM_Anakin_Parry.AM_Anakin_Parry") : TEXT("/Game/Anims/M2M/Anakin/AM_Anakin_GuardHit.AM_Anakin_GuardHit"), bPerfect ? 1.2f : 1.1f);
	if (bPerfect)
	{
		HitStop(0.07f);
		FuryMeter = FMath::Min(100.f, FuryMeter + 8.f);
	}
	ShakeCam();
}

void AORJediCharacter::Dodge()
{
	if (DodgeCooldown > 0.f || Stamina < 12.f)
	{
		return;
	}
	Stamina -= 12.f;
	DodgeCooldown = 0.55f;
	DodgeTimer = 0.18f;
	Invuln = 0.2f;
	bDodging = true;
	FVector Dir = GetLastMovementInputVector();
	if (Dir.IsNearlyZero())
	{
		Dir = GetActorForwardVector();
	}
	DodgeDir = Dir.GetSafeNormal();
	LaunchCharacter(DodgeDir * 1400.f, true, false);
	PlayHeroMontage(TEXT("/Game/Anims/M2M/Anakin/AM_Anakin_Dodge.AM_Anakin_Dodge"), 1.35f);
}

void AORJediCharacter::LockOn()
{
	if (LockTarget.IsValid())
	{
		LockTarget = nullptr;
		return;
	}
	LockTarget = FindLockTarget();
}

AActor* AORJediCharacter::FindLockTarget() const
{
	TArray<AActor*> Targets;
	UGameplayStatics::GetAllActorsWithInterface(GetWorld(), UORDamageable::StaticClass(), Targets);
	AActor* Best = nullptr;
	float BestScore = 1.e9f;
	for (AActor* Actor : Targets)
	{
		IORDamageable* Dmg = Cast<IORDamageable>(Actor);
		if (!Dmg || !Dmg->IsORAlive() || Dmg->GetORTeam() == EORTeam::Republic || Actor == this)
		{
			continue;
		}
		const FVector To = Actor->GetActorLocation() - GetActorLocation();
		const float Dist = To.Size();
		if (Dist > 2800.f)
		{
			continue;
		}
		const float Facing = FVector::DotProduct(GetActorForwardVector(), To.GetSafeNormal());
		if (Facing < 0.15f)
		{
			continue;
		}
		const float Score = Dist * (1.4f - Facing);
		if (Score < BestScore)
		{
			BestScore = Score;
			Best = Actor;
		}
	}
	return Best;
}

void AORJediCharacter::ForcePush()
{
	if (Force < 16.f)
	{
		return;
	}
	Force -= 16.f;
	const FVector Origin = GetActorLocation() + FVector(0, 0, 40);
	const FVector Dir = GetActorForwardVector();
	ApplyForceImpulse(Origin, Dir, 1300.f, 1800.f, false);
	UORVFX::ForcePushWave(GetWorld(), Origin, Dir);
	PlayHeroMontage(TEXT("/Game/Anims/M2M/Anakin/AM_Anakin_Force.AM_Anakin_Force"), 1.35f);
	ShakeCam();
}

void AORJediCharacter::PullPressed()
{
	PlayHeroMontage(TEXT("/Game/Anims/M2M/Anakin/AM_Anakin_Force.AM_Anakin_Force"), 1.2f);
	if (HeldActor.IsValid())
	{
		return;
	}
	if (Force < 8.f)
	{
		return;
	}
	if (AActor* Target = FindForceTarget())
	{
		HeldActor = Target;
		Force -= 8.f;
		if (UPrimitiveComponent* Prim = Cast<UPrimitiveComponent>(Target->GetRootComponent()))
		{
			if (Prim->IsSimulatingPhysics())
			{
				Prim->SetEnableGravity(false);
			}
		}
	}
}

void AORJediCharacter::PullReleased()
{
	AActor* Held = HeldActor.Get();
	HeldActor = nullptr;
	if (!Held)
	{
		return;
	}
	const FVector Dir = GetActorForwardVector();
	if (UPrimitiveComponent* Prim = Cast<UPrimitiveComponent>(Held->GetRootComponent()))
	{
		Prim->SetEnableGravity(true);
		if (Prim->IsSimulatingPhysics())
		{
			Prim->AddImpulse(Dir * 3400.f + FVector(0, 0, 200.f), NAME_None, true);
		}
	}
	if (ACharacter* Char = Cast<ACharacter>(Held))
	{
		Char->LaunchCharacter(Dir * 2200.f + FVector(0, 0, 280.f), true, true);
	}
	if (IORDamageable* Dmg = Cast<IORDamageable>(Held))
	{
		FORHitInfo Info;
		Info.Amount = 18.f;
		Info.bForce = true;
		Info.Direction = Dir;
		Dmg->ApplyORDamage(Info, this);
	}
}

AActor* AORJediCharacter::FindForceTarget() const
{
	TArray<AActor*> Targets;
	UGameplayStatics::GetAllActorsWithInterface(GetWorld(), UORDamageable::StaticClass(), Targets);
	AActor* Best = nullptr;
	float BestDist = 1700.f;
	const FVector Origin = GetActorLocation();
	const FVector Aim = GetActorForwardVector();
	for (AActor* Actor : Targets)
	{
		IORDamageable* Dmg = Cast<IORDamageable>(Actor);
		if (!Dmg || !Dmg->IsORAlive() || Actor == this)
		{
			continue;
		}
		const FVector To = Actor->GetActorLocation() - Origin;
		const float Dist = To.Size();
		if (Dist < BestDist && FVector::DotProduct(Aim, To.GetSafeNormal()) > 0.72f)
		{
			BestDist = Dist;
			Best = Actor;
		}
	}
	if (Best)
	{
		return Best;
	}
	TArray<FOverlapResult> Hits;
	FCollisionShape Sphere = FCollisionShape::MakeSphere(900.f);
	GetWorld()->OverlapMultiByChannel(Hits, Origin + Aim * 400.f, FQuat::Identity, ECC_PhysicsBody, Sphere);
	for (const FOverlapResult& Hit : Hits)
	{
		if (Hit.GetActor() && Hit.GetActor() != this)
		{
			return Hit.GetActor();
		}
	}
	return nullptr;
}

void AORJediCharacter::ApplyForceImpulse(const FVector& Origin, const FVector& Dir, float Radius, float Strength, bool bPull)
{
	TArray<AActor*> Targets;
	UGameplayStatics::GetAllActorsWithInterface(GetWorld(), UORDamageable::StaticClass(), Targets);
	for (AActor* Actor : Targets)
	{
		IORDamageable* Dmg = Cast<IORDamageable>(Actor);
		if (!Dmg || Actor == this || !Dmg->IsORAlive())
		{
			continue;
		}
		const FVector To = Actor->GetActorLocation() - Origin;
		if (To.Size() > Radius)
		{
			continue;
		}
		if (!bPull && FVector::DotProduct(Dir, To.GetSafeNormal()) < 0.35f)
		{
			continue;
		}
		const FVector Push = (bPull ? -To.GetSafeNormal() : Dir) * Strength;
		if (ACharacter* Char = Cast<ACharacter>(Actor))
		{
			Char->LaunchCharacter(Push + FVector(0, 0, 280.f), true, true);
		}
		FORHitInfo Info;
		Info.Amount = bPull ? 6.f : 10.f;
		Info.bForce = true;
		Info.Direction = Push.GetSafeNormal();
		Dmg->ApplyORDamage(Info, this);
	}

	TArray<FOverlapResult> Hits;
	GetWorld()->OverlapMultiByChannel(Hits, Origin, FQuat::Identity, ECC_WorldDynamic, FCollisionShape::MakeSphere(Radius));
	for (const FOverlapResult& Hit : Hits)
	{
		if (UPrimitiveComponent* Prim = Hit.GetComponent())
		{
			if (Prim->IsSimulatingPhysics())
			{
				const FVector To = Prim->GetComponentLocation() - Origin;
				Prim->AddImpulse((bPull ? -To.GetSafeNormal() : Dir) * Strength * 40.f, NAME_None, true);
			}
		}
	}
}

void AORJediCharacter::LightningPressed() { bLightning = true; PlayHeroMontage(TEXT("/Game/Anims/M2M/Anakin/AM_Anakin_Force.AM_Anakin_Force"), 1.2f); }
void AORJediCharacter::LightningReleased() { bLightning = false; }

void AORJediCharacter::ThrowSaber()
{
	if (!bSaberOn || bSaberThrown || Force < 10.f)
	{
		return;
	}
	Force -= 10.f;
	bSaberThrown = true;
	if (SaberBlade) { SaberBlade->SetHiddenInGame(true); }
	if (SaberGlow) { SaberGlow->SetHiddenInGame(true); }
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	ThrownSaber = GetWorld()->SpawnActor<AORSaberThrow>(GetActorLocation() + GetActorForwardVector() * 80.f + FVector(0, 0, 40), GetActorRotation(), Params);
	if (ThrownSaber)
	{
		ThrownSaber->Launch(this, GetActorForwardVector(), SaberColor);
	}
}

void AORJediCharacter::NotifySaberReturned()
{
	bSaberThrown = false;
	ThrownSaber = nullptr;
	if (bSaberOn)
	{
		if (SaberBlade) { SaberBlade->SetHiddenInGame(false); }
		if (SaberGlow) { SaberGlow->SetHiddenInGame(false); }
	}
}

void AORJediCharacter::BarrierPressed() { bBarrier = true; }
void AORJediCharacter::BarrierReleased() { bBarrier = false; }

void AORJediCharacter::Fury()
{
	if (FuryMeter < 100.f)
	{
		return;
	}
	FuryMeter = 0.f;
	FuryTime = 11.f;
	UORVFX::ForcePushWave(GetWorld(), GetActorLocation(), GetActorForwardVector());
	ApplyForceImpulse(GetActorLocation(), GetActorForwardVector(), 800.f, 1200.f, false);
}

void AORJediCharacter::BactaHeal()
{
	if (Bacta <= 0 || Health >= MaxHealth)
	{
		return;
	}
	--Bacta;
	Health = FMath::Min(MaxHealth, Health + 45.f);
	if (UORGameInstance* GI = Cast<UORGameInstance>(GetGameInstance()))
	{
		GI->Bacta = Bacta;
	}
}

void AORJediCharacter::ToggleSaber()
{
	bSaberOn = !bSaberOn;
	const bool bShow = bSaberOn && !bSaberThrown;
	if (SaberBlade) { SaberBlade->SetHiddenInGame(!bShow); }
	if (SaberGlow) { SaberGlow->SetHiddenInGame(!bShow); }
	SaberLight->SetIntensity(bShow ? 500.f : 0.f);
}

void AORJediCharacter::ToggleView()
{
	bThirdPerson = !bThirdPerson;
	CameraBoom->TargetArmLength = bThirdPerson ? 340.f : 40.f;
	CameraBoom->SocketOffset = bThirdPerson ? FVector(0.f, 48.f, 62.f) : FVector(0.f, 0.f, 64.f);
}

void AORJediCharacter::WheelPressed() { bWheelOpen = true; }
void AORJediCharacter::WheelReleased()
{
	bWheelOpen = false;
	UseWheelPower();
}

void AORJediCharacter::UseWheelPower()
{
	if (Force < 18.f)
	{
		return;
	}
	Force -= 18.f;
	switch (WheelPower)
	{
	case EORPower::ForceHeal:
		Health = FMath::Min(MaxHealth, Health + 28.f);
		break;
	case EORPower::DroidOverride:
		if (AORDroidCharacter* Droid = Cast<AORDroidCharacter>(FindForceTarget()))
		{
			Droid->OverrideFor(6.f);
		}
		break;
	case EORPower::ForceStasis:
		if (AActor* Target = FindForceTarget())
		{
			if (AORDroidCharacter* Droid = Cast<AORDroidCharacter>(Target))
			{
				Droid->StunFor(3.2f);
			}
		}
		break;
	case EORPower::ForceSlam:
		ApplyForceImpulse(GetActorLocation(), FVector::UpVector, 700.f, 900.f, false);
		UORVFX::ForcePushWave(GetWorld(), GetActorLocation(), GetActorForwardVector());
		break;
	case EORPower::SeekerSparks:
		ApplyForceImpulse(GetActorLocation() + GetActorForwardVector() * 400.f, GetActorForwardVector(), 900.f, 400.f, false);
		UORVFX::Burst(GetWorld(), GetActorLocation() + GetActorForwardVector() * 300.f, SaberColor, 2.f);
		break;
	case EORPower::LAATStrike:
		ApplyForceImpulse(GetActorLocation() + GetActorForwardVector() * 800.f, GetActorForwardVector(), 1100.f, 1600.f, false);
		UORVFX::ForceRendRift(GetWorld(), GetActorLocation(), GetActorForwardVector());
		HitStop(0.1f);
		break;
	}
}

void AORJediCharacter::Rend()
{
	if (!bSaberOn || Force < 28.f || RendCooldown > 0.f)
	{
		return;
	}
	Force -= 28.f;
	RendCooldown = 1.4f;
	const FVector Origin = GetActorLocation() + FVector(0, 0, 40);
	const FVector Dir = GetActorForwardVector();
	UORVFX::ForceRendRift(GetWorld(), Origin, Dir);
	TArray<AActor*> Targets;
	UGameplayStatics::GetAllActorsWithInterface(GetWorld(), UORDamageable::StaticClass(), Targets);
	const FVector Center = Origin + Dir * 220.f;
	for (AActor* Actor : Targets)
	{
		IORDamageable* Dmg = Cast<IORDamageable>(Actor);
		if (!Dmg || !Dmg->IsORAlive() || Dmg->GetORTeam() == EORTeam::Republic)
		{
			continue;
		}
		if (FVector::Dist(Actor->GetActorLocation(), Center) < 550.f)
		{
			FORHitInfo Info;
			Info.Amount = 34.f * (FuryTime > 0.f ? 1.6f : 1.f);
			Info.bSaber = true;
			Info.bHeavy = true;
			Info.bRend = true;
			Info.Direction = Dir;
			Dmg->ApplyORDamage(Info, this);
			if (ACharacter* Char = Cast<ACharacter>(Actor))
			{
				Char->LaunchCharacter(Dir * 900.f + FVector(0, 0, 420.f), true, true);
			}
		}
	}
	PlayHeroMontage(TEXT("/Game/Anims/M2M/Anakin/AM_Anakin_ForceTwoHand.AM_Anakin_ForceTwoHand"), 1.0f);
	ApplyForceImpulse(Center, Dir, 700.f, 1400.f, false);
	HitStop(0.1f);
	ShakeCam();
}

void AORJediCharacter::SwitchJedi()
{
	ApplyJedi(JediId == EORJediId::Anakin ? EORJediId::ObiWan : EORJediId::Anakin);
}

void AORJediCharacter::ConfirmLoadout()
{
	bCombatEnabled = true;
}

void AORJediCharacter::SetCombatEnabled(bool bEnabled)
{
	bCombatEnabled = bEnabled;
}

void AORJediCharacter::NotifyMissionStarted()
{
	bCombatEnabled = true;
	if (!bSaberOn)
	{
		ToggleSaber();
	}
}

void AORJediCharacter::RespawnAt(const FVector& Location)
{
	Health = MaxHealth;
	Force = MaxForce;
	Stamina = MaxStamina;
	SetActorLocation(Location);
	Invuln = 1.6f;
}

FVector AORJediCharacter::GetORAimPoint() const
{
	return GetActorLocation() + FVector(0, 0, 40);
}

void AORJediCharacter::ApplyORDamage(const FORHitInfo& Hit, AActor* DamageInstigator)
{
	if (Health <= 0.f || Invuln > 0.f)
	{
		return;
	}
	if (bBarrier && BarrierAmount > 0.2f && Force > 3.f)
	{
		Force -= Hit.Amount * 0.45f;
		return;
	}
	if (bGuarding && bSaberOn && !bSaberThrown)
	{
		const float Window = Form == EORSaberForm::Soresu ? 0.32f : 0.20f;
		if (GuardAge <= Window)
		{
			PlayHeroMontage(TEXT("/Game/Anims/M2M/Anakin/AM_Anakin_Parry.AM_Anakin_Parry"), 1.2f);
			HitStop(0.07f);
			ShakeCam();
			FuryMeter = FMath::Min(100.f, FuryMeter + 8.f);
			return;
		}
		Stamina -= Hit.bBolt ? 3.f : 8.f;
		if (Stamina > 0.f)
		{
			PlayHeroMontage(TEXT("/Game/Anims/M2M/Anakin/AM_Anakin_GuardHit.AM_Anakin_GuardHit"), 1.1f);
			return;
		}
		bGuarding = false;
	}
	float Amount = Hit.Amount * (FuryTime > 0.f ? 0.5f : 1.f);
	if (Form == EORSaberForm::Soresu)
	{
		Amount *= 0.88f;
	}
	Health -= Amount;
	ShakeCam();
	if (Health <= 0.f)
	{
		Health = 0.f;
		bGuarding = false;
		PlayHeroMontage(TEXT("/Game/Anims/M2M/Anakin/AM_Anakin_Death.AM_Anakin_Death"));
	}
	else
	{
		PlayHeroMontage(TEXT("/Game/Anims/M2M/Anakin/AM_Anakin_HitReact.AM_Anakin_HitReact"));
	}
}

void AORJediCharacter::HitStop(float Seconds)
{
	HitStopLeft = Seconds;
	UGameplayStatics::SetGlobalTimeDilation(GetWorld(), 0.12f);
}

void AORJediCharacter::ShakeCam()
{
	if (APlayerController* PC = Cast<APlayerController>(GetController()))
	{
		PC->ClientStartCameraShake(UORHitShake::StaticClass());
	}
}

void AORJediCharacter::TickCombo(float DeltaSeconds)
{
	AttackLock = FMath::Max(0.f, AttackLock - DeltaSeconds);
	ComboTimer = FMath::Max(0.f, ComboTimer - DeltaSeconds);
	if (ComboTimer <= 0.f)
	{
		ComboIndex = 0;
	}
	if (bAttackHeld)
	{
		AttackHold += DeltaSeconds;
	}
	if (bGuarding)
	{
		GuardAge += DeltaSeconds;
		Stamina = FMath::Max(0.f, Stamina - DeltaSeconds * (Form == EORSaberForm::Soresu ? 4.f : 7.f));
	}
}

void AORJediCharacter::TickHeld(float DeltaSeconds)
{
	AActor* Held = HeldActor.Get();
	if (!Held)
	{
		return;
	}
	Force -= DeltaSeconds * 7.f;
	if (Force <= 0.f)
	{
		PullReleased();
		return;
	}
	const FVector HoldAt = GetActorLocation() + GetActorForwardVector() * 280.f + FVector(0, 0, 80);
	if (UPrimitiveComponent* Prim = Cast<UPrimitiveComponent>(Held->GetRootComponent()))
	{
		if (Prim->IsSimulatingPhysics())
		{
			const FVector Delta = HoldAt - Prim->GetComponentLocation();
			Prim->SetPhysicsLinearVelocity(Delta * 8.f);
			return;
		}
	}
	Held->SetActorLocation(FMath::VInterpTo(Held->GetActorLocation(), HoldAt, DeltaSeconds, 8.f));
}

void AORJediCharacter::TickForce(float DeltaSeconds)
{
	if (bLightning && Force > 2.f)
	{
		Force -= DeltaSeconds * 21.f;
		LightningTick -= DeltaSeconds;
		if (LightningTick <= 0.f)
		{
			LightningTick = 0.08f;
			AActor* Target = LockTarget.Get() ? LockTarget.Get() : FindForceTarget();
			const FVector From = GetActorLocation() + FVector(0, 0, 50) + GetActorForwardVector() * 40.f;
			const FVector To = Target ? Target->GetActorLocation() + FVector(0, 0, 40) : From + GetActorForwardVector() * 1200.f;
			UORVFX::LightningArc(GetWorld(), From, To);
			if (IORDamageable* Dmg = Cast<IORDamageable>(Target))
			{
				FORHitInfo Info;
				Info.Amount = 8.f;
				Info.bLightning = true;
				Info.Direction = GetActorForwardVector();
				Dmg->ApplyORDamage(Info, this);
			}
		}
	}
	if (bBarrier && Force > 3.f)
	{
		Force -= DeltaSeconds * 9.f;
		BarrierAmount = FMath::Min(1.f, BarrierAmount + DeltaSeconds * 5.f);
	}
	else
	{
		BarrierAmount = FMath::Max(0.f, BarrierAmount - DeltaSeconds * 6.f);
	}
	if (!HeldActor.IsValid() && !bLightning && !bBarrier)
	{
		Force = FMath::Min(MaxForce, Force + DeltaSeconds * 9.f);
	}
	Stamina = FMath::Min(MaxStamina, Stamina + DeltaSeconds * (bGuarding ? 4.f : 16.f));
	if (FuryTime > 0.f)
	{
		FuryTime -= DeltaSeconds;
		Force = FMath::Min(MaxForce, Force + DeltaSeconds * 20.f);
	}
}

void AORJediCharacter::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	ResolvePendingSaberHit();
	UpdateSaberVisibility();
	if (bGuarding && GuardMontage)
	{
		if (UAnimInstance* Anim = GetMesh() ? GetMesh()->GetAnimInstance() : nullptr)
		{
			if (!Anim->IsAnyMontagePlaying())
			{
				PlayAnimMontage(GuardMontage, 1.f);
			}
		}
	}
	const bool bSaberSocket = GetMesh() && GetMesh()->DoesSocketExist(TEXT("saber_socket"));
	// RebuildLook runs before the animated pose is available, so align the saber from the current hand pose every tick.
	if (SaberHilt && SaberHilt->GetAttachParent() == GetMesh() && GetMesh() && (bSaberSocket || GetMesh()->DoesSocketExist(TEXT("hand_r"))))
	{
		const FVector Hand = GetMesh()->GetSocketLocation(bSaberSocket ? FName(TEXT("saber_socket")) : FName(TEXT("hand_r")));
		FVector Dir = (GetActorUpVector() * 0.75f + GetActorForwardVector() * 0.60f + GetActorRightVector() * 0.22f).GetSafeNormal();
		if (bSaberSocket && AttackLock > 0.f)
		{
			const float Phase = 1.f - FMath::Clamp(AttackLock / 0.72f, 0.f, 1.f);
			const float Angle = FMath::Lerp(100.f, -110.f, Phase);
			Dir = FQuat(GetActorUpVector(), FMath::DegreesToRadians(Angle)).RotateVector((GetActorForwardVector() + GetActorUpVector() * 0.45f).GetSafeNormal());
		}
		else if (AttackLock > 0.f)
		{
			const float Phase = 1.f - FMath::Clamp(AttackLock / 0.72f, 0.f, 1.f);
			const float Angle = FMath::Lerp(100.f, -110.f, Phase);
			Dir = FQuat(GetActorUpVector(), FMath::DegreesToRadians(Angle)).RotateVector((GetActorForwardVector() + GetActorUpVector() * 0.25f).GetSafeNormal());
		}
		else if (bGuarding)
		{
			Dir = (GetActorRightVector() * -0.8f + GetActorUpVector() * 0.5f + GetActorForwardVector() * 0.2f).GetSafeNormal();
		}
		const FQuat Rot = FQuat::FindBetweenNormals(FVector::UpVector, Dir);
		SaberHilt->SetWorldLocationAndRotation(Hand, Rot);
		if (SaberBlade) { SaberBlade->SetWorldLocationAndRotation(Hand + Dir * 62.f, Rot); }
		if (SaberGlow) { SaberGlow->SetWorldLocationAndRotation(Hand + Dir * 62.f, Rot); }
	}
	Invuln = FMath::Max(0.f, Invuln - DeltaSeconds);
	DodgeCooldown = FMath::Max(0.f, DodgeCooldown - DeltaSeconds);
	RendCooldown = FMath::Max(0.f, RendCooldown - DeltaSeconds);
	if (HitStopLeft > 0.f)
	{
		HitStopLeft -= DeltaSeconds / FMath::Max(0.12f, UGameplayStatics::GetGlobalTimeDilation(GetWorld()));
		if (HitStopLeft <= 0.f)
		{
			UGameplayStatics::SetGlobalTimeDilation(GetWorld(), 1.f);
		}
	}
	if (Health <= 0.f)
	{
		return;
	}
	TickCombo(DeltaSeconds);
	TickForce(DeltaSeconds);
	TickHeld(DeltaSeconds);
	if (LockTarget.IsValid())
	{
		const FVector To = LockTarget->GetActorLocation() - GetActorLocation();
		const FRotator Want = To.Rotation();
		if (Controller)
		{
			const FRotator Now = Controller->GetControlRotation();
			Controller->SetControlRotation(FMath::RInterpTo(Now, FRotator(Now.Pitch, Want.Yaw, 0.f), DeltaSeconds, 6.f));
		}
	}
	if (bSaberOn && SaberLight)
	{
		SaberLight->SetIntensity(450.f + 50.f * FMath::Sin(GetWorld()->GetTimeSeconds() * 18.f));
	}
}


void AORJediCharacter::PlayHeroMontage(const TCHAR* Path, float PlayRate, bool bHoldPose)
{
	UAnimMontage* Montage = LoadObject<UAnimMontage>(nullptr, Path);
	if (!Montage)
	{
		return;
	}
	PlayAnimMontage(Montage, PlayRate);
	if (bHoldPose)
	{
		GuardMontage = Montage;
	}
}

void AORJediCharacter::StopHeroMontage()
{
	if (UAnimInstance* Anim = GetMesh() ? GetMesh()->GetAnimInstance() : nullptr)
	{
		Anim->Montage_Stop(0.15f);
	}
	GuardMontage = nullptr;
}

void AORJediCharacter::ResolvePendingSaberHit()
{
	if (PendingHitDelay < 0.f)
	{
		return;
	}
	PendingHitDelay -= GetWorld()->GetDeltaSeconds();
	if (PendingHitDelay <= 0.f)
	{
		PendingHitDelay = -1.f;
		PerformSaberHit(bPendingHeavy);
	}
}

void AORJediCharacter::UpdateSaberVisibility()
{
	const bool bShow = bSaberOn && !bSaberThrown;
	if (SaberBlade) { SaberBlade->SetHiddenInGame(!bShow); }
	if (SaberGlow) { SaberGlow->SetHiddenInGame(!bShow); }
}
