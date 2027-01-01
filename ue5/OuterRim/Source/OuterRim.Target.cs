using UnrealBuildTool;

public class OuterRimTarget : TargetRules
{
	public OuterRimTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Game;
		DefaultBuildSettings = BuildSettingsVersion.V7;
		IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_8;
		ExtraModuleNames.Add("OuterRim");
	}
}
