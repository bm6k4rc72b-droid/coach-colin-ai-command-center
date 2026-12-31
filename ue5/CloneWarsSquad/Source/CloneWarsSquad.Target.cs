using UnrealBuildTool;

public class CloneWarsSquadTarget : TargetRules
{
	public CloneWarsSquadTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Game;
		DefaultBuildSettings = BuildSettingsVersion.V7;
		IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_8;
		ExtraModuleNames.Add("CloneWarsSquad");
	}
}
