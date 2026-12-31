using UnrealBuildTool;

public class Gridiron90EditorTarget : TargetRules
{
	public Gridiron90EditorTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Editor;
		DefaultBuildSettings = BuildSettingsVersion.V7;
		IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_8;
		ExtraModuleNames.Add("Gridiron90");
	}
}
