# Dev helper: start a local Redis container for development
# Usage: From repo root in PowerShell: .\scripts\dev-start-redis.ps1

$containerName = 'ph-dev-redis'
$existing = docker ps -a --format "{{.Names}}" | Select-String $containerName -Quiet
if ($existing) {
  Write-Host "Container '$containerName' already exists. Starting container..."
  docker start $containerName | Out-Null
} else {
  Write-Host "Creating and starting Redis container '$containerName'..."
  docker run -d --name $containerName -p 6379:6379 redis:7 | Out-Null
}

Write-Host "Redis should be available at redis://localhost:6379"
Write-Host "You can now start the monolith and ws-service with:"
Write-Host "  `$env:REDIS_URL='redis://localhost:6379'; npm start"
