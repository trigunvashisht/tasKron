# 🚀 Productivity Hub

A comprehensive **Node.js** and **Express.js** application that serves as your personal productivity assistant. This project demonstrates modern server-side development concepts including REST APIs, CLI interfaces, real-time data processing, and more.

![Productivity Hub](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express.js](https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)

## ⚡ Quick Start Guide

### **IMPORTANT**: Make sure you're in the correct directory!

1. **Navigate to the project directory:**
   ```bash
   cd "Productivity Hub"
   ```
   
2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the application:**
   ```bash
   npm start
   ```

4. **Open in browser:**
   ```
   http://localhost:3000
   ```

### **Prerequisites:**
- Node.js (v14 or higher)
- MongoDB (running on localhost:27017)

---

## 🎯 Project Overview

**Productivity Hub** is a full-featured application that combines multiple productivity tools into one seamless experience. It showcases advanced Node.js concepts and real-world development practices.

### 🛠 Features Breakdown

#### 1. **Task Manager Module**
- ✅ Create, update, delete, and mark tasks complete
- 📊 Priority levels (High, Medium, Low) with visual indicators
- 📅 Due date management and overdue task tracking
- 💾 JSON-based persistence (easily upgradeable to database)
- 🌐 Accessible from both CLI commands and Web UI
- 📈 Detailed statistics and completion tracking

#### 2. **Blog/Notes Module**
- ✍️ Write and organize personal blog posts/diary entries
- 🏷️ Tag system for content organization
- 🔍 Search functionality across titles, content, and tags
- 📄 Pagination for large content collections
- 📊 Reading time estimation and word count
- 📤 Export functionality (JSON/Markdown)
- 💾 JSON storage with full-text search capabilities

#### 3. **Weather Utility**
- 🌤️ Real-time weather data from OpenWeather API
- 📍 Search by city name with autocomplete
- 📅 5-day weather forecasting
- 💾 Intelligent caching system (10-minute TTL)
- 📱 Responsive weather display
- 🖥️ Available in both browser and CLI interfaces

#### 4. **Admin/Utility Tools**
- 📝 Comprehensive logging middleware for all requests
- 🛡️ Advanced error handling with stack trace analysis
- 📚 Auto-generated API documentation
- 🚀 Production-ready setup with PM2 configuration
- 💨 Performance optimization with compression
- 🔒 Security middleware (Helmet, CORS, Rate Limiting)

## 🏗️ Architecture & Node.js Concepts Demonstrated

### **Core Node.js Concepts**
- **CommonJS Modules**: Organized module system with `require()`/`module.exports`
- **Asynchronous Programming**: Extensive use of `async`/`await` and Promises
- **File System Operations**: JSON file persistence with `fs.promises`
- **Error Handling**: Comprehensive error management with try-catch blocks
- **Event-Driven Architecture**: Express.js middleware pipeline
- **Stream Processing**: File operations and HTTP request/response handling

### **Express.js Features**
- **RESTful API Design**: Full CRUD operations for all modules
- **Middleware Pipeline**: Custom logging, error handling, and security middleware
- **EJS Templating**: Server-side rendering with dynamic content
- **Route Organization**: Modular routing with separate route files
- **Static File Serving**: CSS, JavaScript, and asset management
- **Request/Response Handling**: Body parsing, query parameters, and HTTP methods

### **Advanced Features**
- **CLI Integration**: Command-line interfaces using Commander.js
- **API Integration**: Third-party weather API consumption
- **Caching Strategy**: In-memory caching with TTL for performance
- **Production Deployment**: PM2 ecosystem configuration
- **Security Implementation**: Rate limiting, CORS, and Helmet protection
- **Logging System**: Structured logging with file rotation

## 📁 Project Structure

```
productivity-hub/
├── 📄 app.js                 # Main application entry point
├── 📄 package.json           # Dependencies and scripts
├── 📄 .env                   # Environment configuration
├── 📄 ecosystem.config.js    # PM2 production configuration
├── 📁 src/
│   ├── 📁 modules/           # Core business logic modules
│   │   ├── 📄 TaskManager.js     # Task management logic
│   │   ├── 📄 BlogManager.js     # Blog/notes management
│   │   └── 📄 WeatherService.js  # Weather API integration
│   ├── 📁 routes/            # Express.js route handlers
│   │   ├── 📄 taskRoutes.js      # Task web routes
│   │   ├── 📄 blogRoutes.js      # Blog web routes
│   │   ├── 📄 weatherRoutes.js   # Weather web routes
│   │   └── 📄 apiRoutes.js       # REST API endpoints
│   ├── 📁 middleware/        # Custom middleware functions
│   │   ├── 📄 errorHandler.js    # Global error handling
│   │   └── 📄 notFound.js        # 404 handler
│   ├── 📁 utils/             # Utility functions
│   │   └── 📄 logger.js          # Logging utility
│   └── 📁 cli/               # Command-line interfaces
│       ├── 📄 index.js           # Main CLI entry
│       ├── 📄 task-cli.js        # Task management CLI
│       └── 📄 weather-cli.js     # Weather CLI
├── 📁 views/                 # EJS templates
│   ├── 📁 layouts/           # Template layouts
│   └── 📄 index.ejs          # Home page template
├── 📁 public/                # Static assets
│   ├── 📁 css/               # Stylesheets
│   └── 📁 js/                # Client-side JavaScript
├── 📁 data/                  # JSON data storage
├── 📁 logs/                  # Application logs
└── 📁 config/                # Configuration files
```

## 🚀 Quick Start Guide

### **Prerequisites**
- **Node.js** v16+ 
- **npm** v8+
- **OpenWeather API Key** (free from [openweathermap.org](https://openweathermap.org/api))

### **Installation**

1. **Clone or Download the Project**
   ```bash
   cd "Productivity Hub"
   ```

2. **Install Dependencies**
   ```bash
   npm install
   ```

3. **Configure Environment**
   ```bash
   # Edit .env file and add your OpenWeather API key
   OPENWEATHER_API_KEY=your_actual_api_key_here
   ```

4. **Start the Application**
   ```bash
   # Development mode with auto-restart
   npm run dev

   # Or standard mode
   npm start
   ```

5. **Access the Application**
   - 🌐 **Web Interface**: http://localhost:3000
   - 📚 **API Documentation**: http://localhost:3000/api/docs

## 💻 Usage Examples

### **Web Interface**
Navigate through the intuitive web interface to:
- ✅ **Manage Tasks**: Create, edit, complete, and organize tasks
- ✍️ **Write Blogs**: Compose and organize your thoughts
- 🌤️ **Check Weather**: Get current conditions and forecasts

### **Command Line Interface**

#### **Task Management**
```bash
# List all tasks
npm run task -- list

# Add a new task
npm run task -- add

# Mark task as complete
npm run task -- complete <task-id>

# View task statistics
npm run task -- stats
```

#### **Weather Information**
```bash
# Get current weather
npm run weather -- current "New York"

# Get 5-day forecast
npm run weather -- forecast "London"

# Check cache status
npm run weather -- cache
```

#### **Blog Management**
```bash
# List all blog posts
npm run blog -- list

# Create new blog post
npm run blog -- create

# Export blogs
npm run blog -- export
```

#### **System Status**
```bash
# View overall system status
npm run cli -- status
```

### **REST API Examples**

#### **Tasks API**
```javascript
// Get all tasks
GET /api/tasks

// Create new task
POST /api/tasks
{
  "title": "Learn Node.js",
  "description": "Complete the tutorial",
  "priority": "high",
  "dueDate": "2025-12-31"
}

// Update task
PUT /api/tasks/:id
{
  "completed": true
}

// Delete task
DELETE /api/tasks/:id
```

#### **Weather API**
```javascript
// Get current weather
GET /api/weather/London

// Get forecast
GET /api/weather/London/forecast
```

## 🔧 Configuration Options

### **Environment Variables**
```bash
# Server Configuration
PORT=3000
NODE_ENV=development

# API Keys
OPENWEATHER_API_KEY=your_key_here

# Application Settings
LOG_LEVEL=info
RATE_LIMIT_MAX_REQUESTS=100

# Caching
WEATHER_CACHE_TTL=600000
```

### **NPM Scripts**
```json
{
  "start": "node app.js",                    # Start production server
  "dev": "nodemon app.js",                   # Development with auto-restart
  "cli": "node src/cli/index.js",            # Main CLI interface
  "task": "node src/cli/task-cli.js",        # Task management CLI
  "weather": "node src/cli/weather-cli.js",  # Weather CLI
  "prod": "pm2 start ecosystem.config.js",   # Production with PM2
  "test": "node --test",                     # Run tests
  "lint": "eslint ."                         # Code linting
}
```

## 🚀 Production Deployment

### **Using PM2**
```bash
# Install PM2 globally
npm install -g pm2

# Start in production mode
npm run prod

# View logs
npm run prod:logs

# Restart application
npm run prod:restart

# Stop application
npm run prod:stop
```

### **Environment Setup**
```bash
# Production environment variables
NODE_ENV=production
PORT=3000
OPENWEATHER_API_KEY=your_production_key
LOG_LEVEL=warn
```

## 🧪 Learning Opportunities

This project teaches you:

### **Node.js Core Concepts**
- ✅ **Module System**: CommonJS imports/exports
- ✅ **Asynchronous Programming**: Promises, async/await, error handling
- ✅ **File System**: Reading/writing JSON files
- ✅ **HTTP Modules**: Building web servers
- ✅ **Event Loop**: Understanding Node.js architecture

### **Express.js Framework**
- ✅ **Routing**: Route parameters, query strings, HTTP methods
- ✅ **Middleware**: Custom middleware creation and usage
- ✅ **Templating**: EJS server-side rendering
- ✅ **Static Files**: Serving CSS, JS, images
- ✅ **Error Handling**: Global error middleware

### **Real-World Development**
- ✅ **API Integration**: Consuming third-party APIs
- ✅ **Caching Strategies**: In-memory caching with TTL
- ✅ **Security**: Rate limiting, CORS, input validation
- ✅ **Logging**: Structured logging for debugging
- ✅ **Production Deployment**: PM2, environment configuration

### **Advanced Topics**
- ✅ **CLI Development**: Command-line interfaces
- ✅ **Data Persistence**: JSON file storage
- ✅ **Performance**: Compression, caching
- ✅ **Monitoring**: Application health checks
- ✅ **Documentation**: API documentation generation

## 📝 API Documentation

Visit `/api/docs` when the server is running for interactive API documentation.

### **Available Endpoints**

#### **Tasks**
- `GET /api/tasks` - List all tasks
- `POST /api/tasks` - Create new task
- `GET /api/tasks/:id` - Get specific task
- `PUT /api/tasks/:id` - Update task
- `DELETE /api/tasks/:id` - Delete task

#### **Blog**
- `GET /api/blogs` - List blog posts (with pagination)
- `POST /api/blogs` - Create new blog post
- `GET /api/blogs/:id` - Get specific blog post

#### **Weather**
- `GET /api/weather/:city` - Current weather
- `GET /api/weather/:city/forecast` - 5-day forecast

#### **System**
- `GET /api/health` - Health check endpoint

## 🤝 Contributing

This is a learning project! Feel free to:
- 🐛 Report bugs and issues
- ✨ Suggest new features
- 🔧 Submit improvements
- 📖 Improve documentation

## 📄 License

MIT License - feel free to use this project for learning and development.

## 🙏 Acknowledgments

- **OpenWeather API** for weather data
- **Express.js** for the web framework
- **Bootstrap** for UI components
- **Node.js** community for excellent documentation

---

**Happy Learning! 🚀**

This project demonstrates real-world Node.js development practices and serves as an excellent foundation for building more complex applications. Each module is designed to be educational while providing practical functionality.