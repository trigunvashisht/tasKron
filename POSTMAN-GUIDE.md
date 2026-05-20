# Postman Testing Guide for Productivity Hub

## 📥 Import Collection

1. Open Postman
2. Click **Import** button (top left)
3. Drag and drop this file: `Productivity-Hub-API.postman_collection.json`
4. Click **Import**

## ✅ Quick Start - Test These First

### 1. Health Checks (No auth needed)
- **API Service Health** → `GET http://localhost:4000/health`
- **Auth Service Health** → `GET http://localhost:4100/health`
- **WebSocket Service Health** → `GET http://localhost:4001/health`

### 2. Test Endpoints (No auth needed)
- **Random Data** → `GET http://localhost:4000/test/random`
- **Echo GET** → `GET http://localhost:4000/test/echo`
- **Test Memory** → `GET http://localhost:4000/test/memory`
- **Test Uptime** → `GET http://localhost:4000/test/uptime`

### 3. Get Tasks (No auth needed)
- **Get All Tasks** → `GET http://localhost:4000/tasks`

## 🔐 For Protected Endpoints

### Step 1: Get Token
1. Open: **Authentication** → **Get Service Token**
2. Click **Send**
3. Copy the `token` from response

### Step 2: Use Token
1. Open any protected endpoint (Create/Update/Delete Task)
2. Go to **Headers** tab
3. Find the `Authorization` header
4. Replace `YOUR_TOKEN_HERE` with your actual token
5. Click **Send**

## 📋 Full Collection Structure

```
📁 Productivity Hub API
├── 📁 Health Checks (3 endpoints)
├── 📁 Authentication (1 endpoint)
├── 📁 Tasks - CRUD (6 endpoints)
├── 📁 Test Endpoints (13 endpoints)
└── 📁 Metrics (1 endpoint)
```

## 🎯 Testing Workflow

1. **Start with Health Checks** - Verify all services are running
2. **Try Test Endpoints** - No auth required, easy to test
3. **Get Service Token** - For protected endpoints
4. **Test CRUD Operations** - Create, Read, Update, Delete tasks
5. **Check Metrics** - View API performance data

## 💡 Tips

- All requests return JSON responses
- Protected endpoints require `Authorization: Bearer <token>` header
- Test endpoints are perfect for learning and debugging
- Token expires in 2 hours

## 🚀 Example Test Flow

1. `GET /health` - Check if API is running ✅
2. `GET /test/random` - Generate random data ✅
3. `GET /tasks` - See all tasks ✅
4. `POST /auth/service-token` - Get auth token 🔐
5. `POST /tasks` (with token) - Create new task ✅
6. `GET /tasks` - See your new task appear! 🎉

Enjoy testing! 🎊
