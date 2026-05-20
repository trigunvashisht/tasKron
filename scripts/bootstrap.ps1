<#
Bootstrap script for local development on Windows PowerShell.
Runs `npm install` in each microservice folder. Optionally builds Docker images when `-DockerBuild` is passed.

Usage:
  powershell -ExecutionPolicy Bypass -File .\scripts\bootstrap.ps1
  powershell -ExecutionPolicy Bypass -File .\scripts\bootstrap.ps1 -DockerBuild
#>

param(
  [switch]$DockerBuild
)

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Write-Host "Repository root: $root"

$services = @(
  'microservices\api-service',
  'microservices\ws-service',
  'microservices\worker',
  'microservices\auth-service'
)

foreach ($svc in $services) {
  $path = Join-Path $root $svc
  if (Test-Path $path) {
    Write-Host "--- Installing in $svc ---"
    Push-Location $path
    try {
      npm install
    } catch {
      Write-Host ("npm install failed in {0}: {1}" -f $svc, $_) -ForegroundColor Yellow
    }
    Pop-Location
  } else {
    Write-Host "Skipping missing service path: $path" -ForegroundColor Yellow
  }
}

if ($DockerBuild) {
  Write-Host "Building Docker images (docker compose)..."
  Push-Location $root
  try {
    docker compose -f docker-compose.micro.yml build
  } catch {
    Write-Host ("Docker build failed: {0}" -f $_) -ForegroundColor Yellow
  }
  Pop-Location
}

Write-Host "Bootstrap complete." -ForegroundColor Green
