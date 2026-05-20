# Quick Docker Hub Upload Script
# Usage: .\scripts\upload-to-dockerhub.ps1 -DockerUsername YOUR_USERNAME

param(
    [Parameter(Mandatory=$true)]
    [string]$DockerUsername
)

$ErrorActionPreference = "Stop"

Write-Host "=== Docker Hub Upload Script ===" -ForegroundColor Cyan
Write-Host "Username: $DockerUsername`n" -ForegroundColor Yellow

# Change to project directory
Set-Location "C:\Users\admin\OneDrive\Desktop\Productivity Hub"

# Check Docker is running
Write-Host "Checking Docker..." -ForegroundColor Cyan
docker info | Out-Null
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Docker not running" -ForegroundColor Red
    exit 1
}
Write-Host "Docker is running OK`n" -ForegroundColor Green

# Services to build
$services = @(
    @{Path="api-service"; Name="api"},
    @{Path="auth-service"; Name="auth"},
    @{Path="ws-service"; Name="ws"},
    @{Path="worker"; Name="worker"}
)

foreach ($service in $services) {
    $servicePath = $service.Path
    $serviceName = $service.Name
    $imageName = "$DockerUsername/productivity-hub-$serviceName"
    
    Write-Host "================================" -ForegroundColor Cyan
    Write-Host "Building: $serviceName" -ForegroundColor Yellow
    Write-Host "================================" -ForegroundColor Cyan
    
    # Build with both tags
    docker build -t "${imageName}:latest" -t "${imageName}:1.0.0" ".\microservices\$servicePath"
    
    if ($LASTEXITCODE -ne 0) {
        Write-Host "ERROR: Build failed for $serviceName" -ForegroundColor Red
        exit 1
    }
    
    Write-Host "`nPushing: $serviceName" -ForegroundColor Green
    docker push "${imageName}:latest"
    
    if ($LASTEXITCODE -ne 0) {
        Write-Host "ERROR: Push failed for $serviceName (latest tag)" -ForegroundColor Red
        exit 1
    }
    
    docker push "${imageName}:1.0.0"
    
    if ($LASTEXITCODE -ne 0) {
        Write-Host "ERROR: Push failed for $serviceName (1.0.0 tag)" -ForegroundColor Red
        exit 1
    }
    
    Write-Host "SUCCESS: $serviceName uploaded!`n" -ForegroundColor Green
}

Write-Host "================================" -ForegroundColor Cyan
Write-Host "All images uploaded successfully!" -ForegroundColor Green
Write-Host "================================" -ForegroundColor Cyan

Write-Host "`nYour images are available at:" -ForegroundColor Yellow
foreach ($service in $services) {
    Write-Host "  - $DockerUsername/productivity-hub-$($service.Name):latest" -ForegroundColor White
    Write-Host "  - $DockerUsername/productivity-hub-$($service.Name):1.0.0" -ForegroundColor White
}

Write-Host "`nView on Docker Hub: https://hub.docker.com/u/$DockerUsername" -ForegroundColor Cyan
