# Generate project files, build the editor target, run the Geonosis level builder, open the map.
# Usage:
#   powershell -ExecutionPolicy Bypass -File Scripts\setup_and_build.ps1
#   powershell -ExecutionPolicy Bypass -File Scripts\setup_and_build.ps1 -UEPath "C:\Program Files\Epic Games\UE_5.8"

param(
    [string]$UEPath = "C:\Program Files\Epic Games\UE_5.8",
    [switch]$SkipEditor
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$UProject = Join-Path $ProjectRoot "CloneWarsSquad.uproject"
$LogDir = Join-Path $ProjectRoot "Saved\Logs"
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

$BuildBat = Join-Path $UEPath "Engine\Build\BatchFiles\Build.bat"
$EditorCmd = Join-Path $UEPath "Engine\Binaries\Win64\UnrealEditor-Cmd.exe"
$Editor = Join-Path $UEPath "Engine\Binaries\Win64\UnrealEditor.exe"
$UBT = Join-Path $UEPath "Engine\Build\BatchFiles\Build.bat"

if (-not (Test-Path $UProject)) { throw "Missing $UProject" }
if (-not (Test-Path $BuildBat)) { throw "Unreal Build.bat not found at $BuildBat. Pass -UEPath." }
if (-not (Test-Path $EditorCmd)) { throw "UnrealEditor-Cmd.exe not found at $EditorCmd" }

Write-Host "Clone Wars Squad: generating project files"
$GenLog = Join-Path $LogDir "GenerateProjectFiles.log"
& $BuildBat -projectfiles -project="$UProject" -game -rocket -progress *>&1 | Tee-Object -FilePath $GenLog

Write-Host "Clone Wars Squad: building CloneWarsSquadEditor Win64 Development"
$BuildLog = Join-Path $LogDir "BuildEditor.log"
& $BuildBat CloneWarsSquadEditor Win64 Development -Project="$UProject" -WaitMutex -FromMsBuild *>&1 | Tee-Object -FilePath $BuildLog
if ($LASTEXITCODE -ne 0) { throw "Editor build failed. See $BuildLog" }

$Py = Join-Path $ProjectRoot "Content\Python\build_level.py"
Write-Host "Clone Wars Squad: building L_Geonosis"
$PyLog = Join-Path $LogDir "BuildLevel.log"
& $EditorCmd "$UProject" -run=pythonscript -script="$Py" -unattended -nopause -nosplash -log *>&1 | Tee-Object -FilePath $PyLog

if (-not $SkipEditor) {
    Write-Host "Opening the editor on /Game/Maps/L_Geonosis"
    Start-Process -FilePath $Editor -ArgumentList "`"$UProject`" /Game/Maps/L_Geonosis"
}

Write-Host "Logs are in $LogDir"
