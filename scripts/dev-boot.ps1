<#
Dev bootstrap script
Usage: from repo root PowerShell: .\scripts\dev-boot.ps1

What it does:
- Installs npm deps for the monolith and microservices
- Starts a local Redis container named 'ph-redis' if Docker is available
- Opens new PowerShell windows to run ws-service, worker, and the monolith

This script is safe to re-run; it will skip starting Redis if already running.
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$scriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Definition
Write-Host "Dev bootstrap starting from: $scriptRoot" -ForegroundColor Cyan

$monolithDir = Join-Path $scriptRoot 'Productivity Hub'
$wsDir = Join-Path $scriptRoot 'microservices\ws-service'
$workerDir = Join-Path $scriptRoot 'microservices\worker'

function Run-Install($path) {
  if (-Not (Test-Path $path)) { Write-Warning "Path not found: $path"; return }
  Write-Host "Installing npm deps in: $path" -ForegroundColor Yellow
  Push-Location $path
  try {
    npm install
  } catch {
    Write-Warning "npm install failed in $path: $_"
  } finally {
    Pop-Location
  }
}

# Install monolith deps
Run-Install -path $monolithDir

# Install microservices deps
Run-Install -path $wsDir
Run-Install -path $workerDir

# Try to start Redis via Docker if available
$dockerAvailable = $false
try {
  & docker info > $null 2>&1
  if ($LASTEXITCODE -eq 0) { $dockerAvailable = $true }
} catch {
  $dockerAvailable = $false
}

if ($dockerAvailable) {
  Write-Host 'Docker is available — ensuring ph-redis container is running' -ForegroundColor Green
  $exists = (& docker ps -a --format "{{.Names}}") -contains 'ph-redis'
  if (-not $exists) {
    Write-Host 'Creating and starting ph-redis container...' -ForegroundColor Yellow
    & docker run -d --name ph-redis -p 6379:6379 redis:7 | Out-Null
    Start-Sleep -Seconds 2
  } else {
    $running = (& docker ps --format "{{.Names}}") -contains 'ph-redis'
    if (-not $running) {
      Write-Host 'Starting existing ph-redis container...' -ForegroundColor Yellow
      & docker start ph-redis | Out-Null
      Start-Sleep -Seconds 1
    } else {
      Write-Host 'ph-redis already running' -ForegroundColor Green
    }
  }
} else {
  Write-Warning 'Docker not available — skipping Redis container start. Ensure Redis is running at localhost:6379'
}

# Open separate PowerShell windows to run services
Write-Host 'Launching services in new PowerShell windows...' -ForegroundColor Cyan

$redisUrl = 'redis://localhost:6379'

Start-Process -FilePath powershell -ArgumentList '-NoExit','-Command',"`$env:REDIS_URL='$redisUrl'; cd '$wsDir'; npm start" -WindowStyle Normal
Start-Process -FilePath powershell -ArgumentList '-NoExit','-Command',"`$env:REDIS_URL='$redisUrl'; cd '$workerDir'; npm start" -WindowStyle Normal
Start-Process -FilePath powershell -ArgumentList '-NoExit','-Command',"cd '$monolithDir'; npm start" -WindowStyle Normal

Write-Host 'Done — three windows opened for ws-service, worker, and monolith.' -ForegroundColor Green
Write-Host 'Open your browser at http://localhost:3000' -ForegroundColor Green
