using UnrealBuildTool;

public class CloneWarsSquadEditorTarget : TargetRules
{
	public CloneWarsSquadEditorTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Editor;
		DefaultBuildSettings = BuildSettingsVersion.V7;
		IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_8;
		ExtraModuleNames.Add("CloneWarsSquad");
	}
}
