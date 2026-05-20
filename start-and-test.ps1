# Start server and run tests
Write-Host "🚀 Productivity Hub - Start & Test" -ForegroundColor Cyan
Write-Host ""

# Check if server is already running
$serverRunning = $false
try {
    $null = Invoke-WebRequest -Uri "http://localhost:3000/" -Method Get -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
    $serverRunning = $true
    Write-Host "✅ Server is already running on http://localhost:3000" -ForegroundColor Green
} catch {
    Write-Host "⏳ Server not running. Starting in new window..." -ForegroundColor Yellow
}

# Start server if not running
if (-not $serverRunning) {
    # Start server in a new window
    $processInfo = New-Object System.Diagnostics.ProcessStartInfo
    $processInfo.FileName = "powershell.exe"
    $processInfo.Arguments = "-NoExit -Command `"cd '$PWD'; npm start`""
    $processInfo.UseShellExecute = $true
    $processInfo.WindowStyle = [System.Diagnostics.ProcessWindowStyle]::Normal
    $process = [System.Diagnostics.Process]::Start($processInfo)
    
    Write-Host "⏳ Waiting for server to start (10 seconds)..." -ForegroundColor Yellow
    
    # Wait and check if server is ready
    $maxAttempts = 15
    $attempt = 0
    $serverReady = $false
    
    Start-Sleep -Seconds 5  # Initial wait
    
    while ($attempt -lt $maxAttempts -and -not $serverReady) {
        $attempt++
        try {
            $null = Invoke-WebRequest -Uri "http://localhost:3000/" -Method Get -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
            $serverReady = $true
            Write-Host "✅ Server started successfully!" -ForegroundColor Green
        } catch {
            Write-Host "." -NoNewline
            Start-Sleep -Seconds 1
        }
    }
    
    Write-Host ""
    
    if (-not $serverReady) {
        Write-Host "⚠️  Server is starting but not ready yet. Running tests anyway..." -ForegroundColor Yellow
        Start-Sleep -Seconds 3
    }
}

# Run tests
Write-Host ""
Write-Host "🧪 Running tests..." -ForegroundColor Cyan
Write-Host ""
npm test

$testResult = $LASTEXITCODE

Write-Host ""
if ($testResult -eq 0) {
    Write-Host "✅ All tests passed!" -ForegroundColor Green
} else {
    Write-Host "❌ Some tests failed (Exit code: $testResult)" -ForegroundColor Red
}

Write-Host ""
Write-Host "🌐 Server URL: http://localhost:3000" -ForegroundColor Cyan
Write-Host "📋 Tasks: http://localhost:3000/tasks" -ForegroundColor Cyan
Write-Host "🔐 Login: http://localhost:3000/auth/login" -ForegroundColor Cyan
Write-Host ""
Write-Host "⚠️  The server is running in a separate window. Close that window to stop the server." -ForegroundColor Yellow

exit $testResult
