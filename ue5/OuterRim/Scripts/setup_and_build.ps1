# Generate project files, build the editor target, run the Christophsis level builder, open the map.
# Usage:
#   powershell -ExecutionPolicy Bypass -File Scripts\setup_and_build.ps1
#   powershell -ExecutionPolicy Bypass -File Scripts\setup_and_build.ps1 -UEPath "C:\Program Files\Epic Games\UE_5.8"

param(
    [string]$UEPath = "C:\Program Files\Epic Games\UE_5.8",
    [switch]$SkipEditor
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$UProject = Join-Path $ProjectRoot "OuterRim.uproject"
$LogDir = Join-Path $ProjectRoot "Saved\Logs"
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

$BuildBat = Join-Path $UEPath "Engine\Build\BatchFiles\Build.bat"
$EditorCmd = Join-Path $UEPath "Engine\Binaries\Win64\UnrealEditor-Cmd.exe"
$Editor = Join-Path $UEPath "Engine\Binaries\Win64\UnrealEditor.exe"

if (-not (Test-Path $UProject)) { throw "Missing $UProject" }
if (-not (Test-Path $BuildBat)) { throw "Unreal Build.bat not found at $BuildBat. Pass -UEPath." }
if (-not (Test-Path $EditorCmd)) { throw "UnrealEditor-Cmd.exe not found at $EditorCmd" }

Write-Host "Outer Rim: copying UE5 mannequin content if the Third Person template is installed"
$MannequinSrc = Join-Path $UEPath "Templates\TP_ThirdPerson\Content\Characters"
if (-not (Test-Path $MannequinSrc)) { $MannequinSrc = Join-Path $UEPath "Templates\TemplateResources\High\Characters\Content" }
$MannequinDst = Join-Path $ProjectRoot "Content\Characters"
if ((Test-Path $MannequinSrc) -and -not (Test-Path (Join-Path $MannequinDst "Mannequins"))) {
    New-Item -ItemType Directory -Force -Path $MannequinDst | Out-Null
    Copy-Item -Recurse -Force $MannequinSrc\* $MannequinDst
}

Write-Host "Outer Rim: generating project files"
$GenLog = Join-Path $LogDir "GenerateProjectFiles.log"
& $BuildBat -projectfiles -project="$UProject" -game -rocket -progress *>&1 | Tee-Object -FilePath $GenLog

Write-Host "Outer Rim: building OuterRimEditor Win64 Development"
$BuildLog = Join-Path $LogDir "BuildEditor.log"
# -NoUba keeps Unreal Build Accelerator from exhausting RAM on a 31 GB PC that often has only a few GB free.
& $BuildBat OuterRimEditor Win64 Development -Project="$UProject" -WaitMutex -FromMsBuild -NoUba *>&1 | Tee-Object -FilePath $BuildLog
if ($LASTEXITCODE -ne 0) { throw "Editor build failed. See $BuildLog" }

$Py = Join-Path $ProjectRoot "Content\Python\build_level.py"
Write-Host "Outer Rim: building L_Christophsis and stub battle maps"
$PyLog = Join-Path $LogDir "BuildLevel.log"
& $EditorCmd "$UProject" -run=pythonscript -script="$Py" -unattended -nopause -nosplash -log *>&1 | Tee-Object -FilePath $PyLog

$ImportPy = Join-Path $ProjectRoot "Scripts\import_assets.py"
Write-Host "Outer Rim: wiring any Fab / MetaHuman assets already in Content"
$ImportLog = Join-Path $LogDir "ImportAssets.log"
& $EditorCmd "$UProject" -run=pythonscript -script="$ImportPy" -unattended -nopause -nosplash -log *>&1 | Tee-Object -FilePath $ImportLog

if (-not $SkipEditor) {
    Write-Host "Opening the editor on /Game/Maps/L_Christophsis"
    Start-Process -FilePath $Editor -ArgumentList "`"$UProject`" /Game/Maps/L_Christophsis"
}

Write-Host "Logs are in $LogDir"
Write-Host "If DefaultEngine.ini gained Android File Server keys after the editor opened, revert those lines before committing."
