# Docker Hub Upload Guide for Productivity Hub

## Prerequisites
1. Docker Desktop running
2. Docker Hub account (sign up at https://hub.docker.com)
3. Login to Docker Hub from terminal

## Step 1: Login to Docker Hub

```powershell
docker login
# Enter your Docker Hub username and password
```

## Step 2: Build and Tag Images

Replace `YOUR_DOCKERHUB_USERNAME` with your actual Docker Hub username:

```powershell
# Set your Docker Hub username
$DOCKER_USER = "YOUR_DOCKERHUB_USERNAME"

# Build all microservices
cd "C:\Users\admin\OneDrive\Desktop\Productivity Hub"

# Build API Service
docker build -t ${DOCKER_USER}/productivity-hub-api:latest ./microservices/api-service
docker build -t ${DOCKER_USER}/productivity-hub-api:1.0.0 ./microservices/api-service

# Build Auth Service
docker build -t ${DOCKER_USER}/productivity-hub-auth:latest ./microservices/auth-service
docker build -t ${DOCKER_USER}/productivity-hub-auth:1.0.0 ./microservices/auth-service

# Build WebSocket Service
docker build -t ${DOCKER_USER}/productivity-hub-ws:latest ./microservices/ws-service
docker build -t ${DOCKER_USER}/productivity-hub-ws:1.0.0 ./microservices/ws-service

# Build Worker Service
docker build -t ${DOCKER_USER}/productivity-hub-worker:latest ./microservices/worker
docker build -t ${DOCKER_USER}/productivity-hub-worker:1.0.0 ./microservices/worker
```

## Step 3: Push Images to Docker Hub

```powershell
# Push API Service
docker push ${DOCKER_USER}/productivity-hub-api:latest
docker push ${DOCKER_USER}/productivity-hub-api:1.0.0

# Push Auth Service
docker push ${DOCKER_USER}/productivity-hub-auth:latest
docker push ${DOCKER_USER}/productivity-hub-auth:1.0.0

# Push WebSocket Service
docker push ${DOCKER_USER}/productivity-hub-ws:latest
docker push ${DOCKER_USER}/productivity-hub-ws:1.0.0

# Push Worker Service
docker push ${DOCKER_USER}/productivity-hub-worker:latest
docker push ${DOCKER_USER}/productivity-hub-worker:1.0.0
```

## Step 4: Verify Upload

1. Go to https://hub.docker.com
2. Login to your account
3. You should see 4 repositories:
   - productivity-hub-api
   - productivity-hub-auth
   - productivity-hub-ws
   - productivity-hub-worker

## Quick Script (All in One)

```powershell
# Set your Docker Hub username here
$DOCKER_USER = "YOUR_DOCKERHUB_USERNAME"

cd "C:\Users\admin\OneDrive\Desktop\Productivity Hub"

# Login
docker login

# Build and push all services
$services = @("api-service", "auth-service", "ws-service", "worker")
$names = @("api", "auth", "ws", "worker")

for ($i=0; $i -lt $services.Length; $i++) {
    $service = $services[$i]
    $name = $names[$i]
    
    Write-Host "`n🔨 Building $name..." -ForegroundColor Cyan
    docker build -t "${DOCKER_USER}/productivity-hub-${name}:latest" "./microservices/$service"
    docker build -t "${DOCKER_USER}/productivity-hub-${name}:1.0.0" "./microservices/$service"
    
    Write-Host "📤 Pushing $name..." -ForegroundColor Green
    docker push "${DOCKER_USER}/productivity-hub-${name}:latest"
    docker push "${DOCKER_USER}/productivity-hub-${name}:1.0.0"
}

Write-Host "`n✅ All images uploaded to Docker Hub!" -ForegroundColor Green
```

## Using Your Images

Once uploaded, anyone can pull and run your images:

```powershell
docker pull YOUR_DOCKERHUB_USERNAME/productivity-hub-api:latest
docker pull YOUR_DOCKERHUB_USERNAME/productivity-hub-auth:latest
docker pull YOUR_DOCKERHUB_USERNAME/productivity-hub-ws:latest
docker pull YOUR_DOCKERHUB_USERNAME/productivity-hub-worker:latest
```

## Notes
- Each service has 2 tags: `latest` and `1.0.0`
- Total size: ~500MB-1GB (all 4 services)
- Images are publicly accessible by default
- You can make them private in Docker Hub settings
