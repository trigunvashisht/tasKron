# Start Redis, API Service, and WebSocket Service for real-time sync

Write-Host "🚀 Starting Real-Time Services..." -ForegroundColor Cyan

# Start Redis
Write-Host "`n📦 Starting Redis..." -ForegroundColor Yellow
& "$PSScriptRoot\dev-start-redis.ps1"

Start-Sleep -Seconds 2

# Start API Service in background
Write-Host "`n🔧 Starting API Service (port 4000)..." -ForegroundColor Yellow
$apiJob = Start-Job -ScriptBlock {
    Set-Location "c:\Users\admin\OneDrive\Desktop\Productivity Hub\microservices\api-service"
    $env:REDIS_URL = 'redis://localhost:6379'
    $env:JWT_SECRET = 'dev-secret-key'
    $env:SERVICE_SECRET = 'dev-service-secret'
    $env:SERVICE_NAME = 'api-service'
    npm start
}

Start-Sleep -Seconds 2

# Start WebSocket Service in background
Write-Host "🌐 Starting WebSocket Service (port 4001)..." -ForegroundColor Yellow
$wsJob = Start-Job -ScriptBlock {
    Set-Location "c:\Users\admin\OneDrive\Desktop\Productivity Hub\microservices\ws-service"
    $env:REDIS_URL = 'redis://localhost:6379'
    $env:JWT_SECRET = 'dev-secret-key'
    $env:SERVICE_SECRET = 'dev-service-secret'
    $env:SERVICE_NAME = 'ws-service'
    npm start
}

Write-Host "`n✅ Services starting..." -ForegroundColor Green
Write-Host "   - Redis: redis://localhost:6379" -ForegroundColor White
Write-Host "   - API Service: http://localhost:4000" -ForegroundColor White
Write-Host "   - WebSocket Service: ws://localhost:4001" -ForegroundColor White

Write-Host "`n📝 Job IDs:" -ForegroundColor Cyan
Write-Host "   API Service Job: $($apiJob.Id)" -ForegroundColor White
Write-Host "   WebSocket Service Job: $($wsJob.Id)" -ForegroundColor White

Write-Host "`n💡 To stop services, run:" -ForegroundColor Yellow
Write-Host "   Get-Job | Stop-Job; Get-Job | Remove-Job" -ForegroundColor White

Write-Host "`n👀 To view logs, run:" -ForegroundColor Yellow
Write-Host "   Receive-Job -Id $($apiJob.Id) -Keep" -ForegroundColor White
Write-Host "   Receive-Job -Id $($wsJob.Id) -Keep" -ForegroundColor White

Write-Host "`n✨ Real-time sync is now active!" -ForegroundColor Green
Write-Host "Open multiple browsers and create tasks - they will sync instantly!" -ForegroundColor Cyan

