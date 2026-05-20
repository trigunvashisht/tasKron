<#
view-mongo.ps1

Automates inspecting the project's MongoDB data using Docker on Windows.

What it does:
- Copies `data/db` from the repo to a safe local path (default: `C:\mongo-data`) to avoid OneDrive lock/permission issues.
- Starts a MongoDB container using the copied data directory.
- If mongod fails to start, runs `mongod --repair` and restarts the container.
- Runs a `mongosh` query to show documents from `productivityhub.tasks` and optionally exports them to `tasks.json` in the repo root.

Usage:
  Open PowerShell as a user (Admin not usually required) and run:
    .\scripts\view-mongo.ps1

Optional parameters:
  -SourcePath  Path to the repo `data\db` directory. Defaults to detected repo `data\db`.
  -DestPath    Destination directory to copy DB files to. Default: `C:\mongo-data`.
  -ExportTasks Switch to also export `tasks` collection to `tasks.json` in the repo root.

Notes:
- Requires Docker Desktop to be installed and running.
- If your data files come from a different Mongo major version, change the `$mongoImage` variable.
#>

param(
  [string]$SourcePath,
  [string]$DestPath = 'C:\mongo-data',
  [switch]$ExportTasks
)

function Write-Log($msg) { Write-Host "[view-mongo] $msg" }

$scriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Definition
$repoRoot = Split-Path -Parent $scriptRoot

if (-not $SourcePath) {
  $SourcePath = Join-Path $repoRoot 'data\db'
}

Write-Log "Repo root: $repoRoot"
Write-Log "Source DB path: $SourcePath"
Write-Log "Destination DB path: $DestPath"

if (-not (Test-Path $SourcePath)) {
  Write-Host "Source path not found: $SourcePath" -ForegroundColor Red
  Write-Host "If you want to start with a fresh DB instead, press Enter to continue or Ctrl+C to abort."
  Read-Host | Out-Null
} else {
  Write-Log "Copying DB files to $DestPath (this may take a while)"
  New-Item -ItemType Directory -Path $DestPath -Force | Out-Null

  # Use robocopy for robust copying on Windows
  $robocopyCmd = "robocopy `"$SourcePath`" `"$DestPath`" /MIR /Z /R:3 /W:5"
  Write-Log "Running: $robocopyCmd"
  cmd /c $robocopyCmd | Out-Null
  Write-Log "Copy finished"
}

# Check Docker availability
Write-Log "Checking Docker availability..."
try {
  $dockerInfo = & docker info 2>&1
  if ($LASTEXITCODE -ne 0) {
    Write-Host "Docker doesn't seem to be available or running. Please start Docker Desktop and re-run this script." -ForegroundColor Red
    Write-Host $dockerInfo
    exit 1
  }
} catch {
  Write-Host "Failed to run 'docker info'. Ensure Docker Desktop is installed and running." -ForegroundColor Red
  throw $_
}

$containerName = 'ph-mongo'
$mongoImage = 'mongo:6.0'

function Remove-ContainerIfExists($name) {
  $exists = (& docker ps -a --format "{{.Names}}" 2>$null) -contains $name
  if ($exists) {
    Write-Log "Removing existing container $name"
    docker rm -f $name | Out-Null
  }
}

Remove-ContainerIfExists $containerName

Write-Log "Starting MongoDB container ($mongoImage) with mounted DB ($DestPath)"
$runCmd = "docker run --name $containerName -v `"$DestPath`":/data/db -p 27017:27017 -d $mongoImage"
Write-Log $runCmd
$cid = & docker run --name $containerName -v "$($DestPath):/data/db" -p 27017:27017 -d $mongoImage 2>&1
if ($LASTEXITCODE -ne 0) {
  Write-Host "Failed to start container: $cid" -ForegroundColor Red
  Write-Log "Attempting repair..."

  # Attempt repair
  Write-Log "Running mongod --repair (this may take several minutes)"
  $repairCmd = "docker run --rm -v `"$DestPath`":/data/db $mongoImage mongod --dbpath /data/db --repair"
  Write-Log $repairCmd
  $repairOut = docker run --rm -v "$($DestPath):/data/db" $mongoImage mongod --dbpath /data/db --repair 2>&1
  Write-Host $repairOut

  Write-Log "Retrying to start container"
  Remove-ContainerIfExists $containerName
  $cid2 = docker run --name $containerName -v "$($DestPath):/data/db" -p 27017:27017 -d $mongoImage 2>&1
  if ($LASTEXITCODE -ne 0) {
    Write-Host "Failed to start container after repair: $cid2" -ForegroundColor Red
    Write-Host "Check the container logs for details: docker logs $containerName" -ForegroundColor Yellow
    exit 1
  } else {
    Write-Log "Started container after repair: $cid2"
  }
} else {
  Write-Log "Started container: $cid"
}

Start-Sleep -Seconds 3

Write-Log "Container logs (last 100 lines):"
docker logs --tail 100 $containerName

Write-Log "Querying tasks collection in 'productivityhub' database (first 20 documents):"
try {
  $query = "db.getSiblingDB('productivityhub').tasks.find().limit(20).forEach(printjson)"
  docker exec $containerName mongosh --quiet --eval $query
} catch {
  Write-Host "Failed to run mongosh query. The container may not have mongosh available or the DB may be empty." -ForegroundColor Yellow
}

if ($ExportTasks) {
  Write-Log "Exporting tasks collection to tasks.json in the repo root"
  $exportCmd = "docker exec $containerName mongoexport --db=productivityhub --collection=tasks --out=/data/tasks.json --jsonArray"
  Write-Log $exportCmd
  docker exec $containerName mongoexport --db=productivityhub --collection=tasks --out=/data/tasks.json --jsonArray
  $hostOut = Join-Path $repoRoot 'tasks.json'
  Write-Log "Copying /data/tasks.json from container to $hostOut"
  docker cp "$($containerName):/data/tasks.json" "$hostOut"
  Write-Log "Export complete: $hostOut"
}

Write-Log "Done. To open an interactive shell inside the container run: docker exec -it $containerName mongosh"
