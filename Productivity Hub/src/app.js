const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const helmet = require('helmet');
const winston = require('winston');
const path = require('path');
require('dotenv').config()
const IORedis = require('ioredis');
const amqplib = require('amqplib');
const BlogManager = require('./modules/BlogManager');

const REDIS_URL = process.env.REDIS_URL;
const RABBIT_URL = process.env.RABBIT_URL || process.env.RABBITMQ_URL;

// Redis for Pub/Sub (optional - only if REDIS_URL is set)
let redisPub = null;
if (REDIS_URL) {
  try {
    redisPub = new IORedis(REDIS_URL, {
      maxRetriesPerRequest: 1,
      retryStrategy: () => null,
      enableReadyCheck: false,
      lazyConnect: true
    });
    redisPub.on('error', () => {}); // Silent error handling
    console.log('✅ Redis publisher configured (optional)');
  } catch (err) {
    console.warn('⚠️  Redis publisher disabled:', err.message);
  }
} else {
  console.log('ℹ️  Redis not configured - running without cache');
}

// Redis for Caching (optional)
let redisCache = null;
if (REDIS_URL) {
  try {
    redisCache = new IORedis(REDIS_URL, {
      maxRetriesPerRequest: 1,
      retryStrategy: () => null,
      enableReadyCheck: false,
      lazyConnect: true
    });
    redisCache.on('error', () => {}); // Silent error handling
    console.log('✅ Redis cache configured (optional)');
  } catch (err) {
    console.warn('⚠️  Redis cache disabled:', err.message);
  }
}

// Cache helper functions
const CACHE_TTL = 300; // 5 minutes in seconds

async function getCachedData(key) {
  if (!redisCache) return null;
  try {
    const data = await redisCache.get(key);
    if (data) {
      console.log(`🎯 Cache HIT: ${key}`);
      return JSON.parse(data);
    }
    console.log(`❌ Cache MISS: ${key}`);
    return null;
  } catch (err) {
    console.warn('Cache get error:', err.message);
    return null;
  }
}

async function setCachedData(key, data, ttl = CACHE_TTL) {
  if (!redisCache) return;
  try {
    await redisCache.setex(key, ttl, JSON.stringify(data));
    console.log(`💾 Cache SET: ${key} (TTL: ${ttl}s)`);
  } catch (err) {
    console.warn('Cache set error:', err.message);
  }
}

async function invalidateCache(pattern) {
  if (!redisCache) return;
  try {
    const keys = await redisCache.keys(pattern);
    if (keys.length > 0) {
      await redisCache.del(...keys);
      console.log(`🗑️  Cache INVALIDATED: ${keys.length} keys matching ${pattern}`);
    }
  } catch (err) {
    console.warn('Cache invalidate error:', err.message);
  }
}

async function publishRabbit(queue, payload) {
  if (!RABBIT_URL) {
    console.warn('RABBIT_URL not set — skipping RabbitMQ publishes');
    return;
  }

  try {
    const conn = await amqplib.connect(RABBIT_URL);
    const ch = await conn.createChannel();
    await ch.assertQueue(queue, { durable: true });
    ch.sendToQueue(queue, Buffer.from(JSON.stringify(payload)), { persistent: true });
    await ch.close();
    await conn.close();
  } catch (err) {
    console.error('Rabbit publish error:', err.message || err);
    console.warn('Rabbit publish error:', err);
  }
}


const app = express();


const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'productivity-hub' },
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
    new winston.transports.Console({
      format: winston.format.simple()
    })
  ]
});

// Blog manager (file-backed blog posts)
let blogManager;
try {
  blogManager = new BlogManager();
} catch (err) {
  console.warn('Failed to initialize BlogManager:', err.message || err);
}


const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/productivityhub';

mongoose.connect(MONGODB_URI)
  .then(() => {
    console.log('✅ MongoDB Connected:', mongoose.connection.host);
    logger.info('MongoDB connected successfully');
  })
  .catch(err => {
    console.error('❌ MongoDB Connection Error:', err);
    logger.error('MongoDB connection failed:', err);
    process.exit(1);
  });


const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, minlength: 6 },
  firstName: { type: String, trim: true },
  lastName: { type: String, trim: true },
  createdAt: { type: Date, default: Date.now },
  lastLogin: { type: Date },
  isActive: { type: Boolean, default: true }
});

const User = mongoose.model('User', userSchema);


const taskSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 200 },
  description: { type: String, trim: true, maxlength: 1000 },
  status: { 
    type: String, 
    enum: ['pending', 'in-progress', 'completed', 'cancelled'], 
    default: 'pending' 
  },
  priority: { 
    type: String, 
    enum: ['low', 'medium', 'high'], 
    default: 'medium' 
  },
  category: { type: String, trim: true, maxlength: 50 },
  tags: [{ type: String, trim: true }],
  dueDate: { type: Date },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
  completedAt: { type: Date }
});

const Task = mongoose.model('Task', taskSchema);

// Security Middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net", "https://cdnjs.cloudflare.com"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net"],
      scriptSrcAttr: ["'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      fontSrc: ["'self'", "https://cdnjs.cloudflare.com"],
      connectSrc: ["'self'", "ws://localhost:4001", "wss://localhost:4001", "https://cdn.jsdelivr.net", "https://cdnjs.cloudflare.com"]
    }
  }
}));

// Middleware
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.json({ limit: '10mb' }));
app.use(express.static('public'));

// Session configuration
app.use(session({
  secret: process.env.SESSION_SECRET || 'your-super-secret-key-change-this-in-production',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    mongoUrl: MONGODB_URI,
    touchAfter: 24 * 3600 // lazy session update
  }),
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 1000 * 60 * 60 * 24 * 7 // 7 days
  }
}));

// View engine setup
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '../views'));

// Global middleware for template variables
app.use((req, res, next) => {
  res.locals.appName = process.env.APP_NAME || 'Productivity Hub';
  res.locals.currentUser = req.session?.userId ? {
    id: req.session.userId,
    username: req.session.username,
    email: req.session.email
  } : null;
  res.locals.environment = process.env.NODE_ENV || 'development';
  next();
});

// Authentication middleware
const requireAuth = (req, res, next) => {
  if (req.session && req.session.userId) {
    next();
  } else {
    res.redirect('/auth/login');
  }
};

// Routes

// Home Route
app.get('/', async (req, res) => {
  try {
    const stats = {
      totalUsers: 0,
      totalTasks: 0,
      completedTasks: 0,
      activeTasks: 0
    };

    if (req.session && req.session.userId) {
      try {
        stats.totalUsers = await User.countDocuments();
        const userTasks = await Task.find({ userId: req.session.userId });
        
        stats.totalTasks = userTasks.length;
        stats.completedTasks = userTasks.filter(task => task.status === 'completed').length;
        stats.activeTasks = userTasks.filter(task => task.status !== 'completed').length;
      } catch (error) {
        console.log('Error fetching stats:', error);
      }
    }

    res.render('index', {
      title: 'Home',
      appName: res.locals.appName,
      currentUser: req.session?.userId ? { username: req.session.username } : null,
      stats: stats,
      message: null,
      error: null
    });
  } catch (error) {
    console.error('Home route error:', error);
    res.status(500).render('error', {
      status: 500,
      message: 'Internal Server Error',
      error: error,
      appName: res.locals.appName
    });
  }
});

// Blog Route
app.get('/blog', async (req, res) => {
  try {
    if (!blogManager) {
      return res.render('blog', {
        title: 'Blog',
        appName: res.locals.appName,
        currentUser: res.locals.currentUser,
        posts: [],
        pagination: null,
        stats: null,
        search: '',
        message: 'Blog manager not initialized.'
      });
    }

    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const search = req.query.search || null;

    const result = await blogManager.getAllBlogs({ page, limit, search });
    const allBlogs = await blogManager.loadBlogs();
    const stats = blogManager.getStats(allBlogs);

    res.render('blog', {
      title: 'Blog',
      appName: res.locals.appName,
      currentUser: res.locals.currentUser,
      posts: result.data,
      pagination: result.pagination,
      stats: stats,
      search: search || '',
      message: null
    });
  } catch (error) {
    console.error('Blog route error:', error);
    res.status(500).render('error', {
      status: 500,
      message: 'Error loading blog page',
      error: error,
      appName: res.locals.appName
    });
  }
});

// New blog post form
app.get('/blog/new', (req, res) => {
  res.render('blog_new', {
    title: 'Write New Blog Post',
    appName: res.locals.appName,
    currentUser: res.locals.currentUser,
    error: null
  });
});

// Create new blog post
app.post('/blog/new', async (req, res) => {
  try {
    if (!blogManager) {
      throw new Error('Blog manager not initialized');
    }
    const { title, content, tags } = req.body;
    if (!title || title.trim() === '') {
      throw new Error('Blog title is required');
    }
    if (!content || content.trim() === '') {
      throw new Error('Blog content is required');
    }
    await blogManager.createBlog({
      title: title.trim(),
      content: content.trim(),
      tags: tags ? tags.split(',').map(t => t.trim()).filter(t => t) : []
    });
    res.redirect('/blog');
  } catch (error) {
    console.error('Create blog error:', error);
    res.render('blog_new', {
      title: 'Write New Blog Post',
      appName: res.locals.appName,
      currentUser: res.locals.currentUser,
      error: error.message
    });
  }
});

// View single blog post
app.get('/blog/post/:id', async (req, res) => {
  try {
    if (!blogManager) {
      return res.status(500).send('Blog manager not initialized');
    }

    const post = await blogManager.getBlogById(req.params.id);
    if (!post) {
      return res.status(404).render('error', { status: 404, message: 'Post not found', appName: res.locals.appName });
    }

    res.render('blog_post', {
      title: post.title,
      appName: res.locals.appName,
      post: post,
      currentUser: res.locals.currentUser
    });
  } catch (err) {
    console.error('Error loading post', err);
    res.status(500).render('error', { status: 500, message: 'Error loading post', error: err, appName: res.locals.appName });
  }
});

// Weather Route
const WeatherService = require('./modules/WeatherService');
const weatherService = new WeatherService();

app.get('/weather', async (req, res) => {
  try {
    const defaultCity = 'Chandigarh';
    const weather = await weatherService.getWeatherByCity(defaultCity);
    res.render('weather', {
      title: 'Weather',
      appName: res.locals.appName,
      currentUser: res.locals.currentUser,
      weather,
      error: null,
      searchedCity: defaultCity
    });
  } catch (error) {
    console.error('Weather route error:', error);
    res.render('weather', {
      title: 'Weather',
      appName: res.locals.appName,
      currentUser: res.locals.currentUser,
      weather: null,
      error: error.message,
      searchedCity: null
    });
  }
});

app.post('/weather', async (req, res) => {
  const { city } = req.body;
  try {
    if (!city || city.trim() === '') {
      throw new Error('City name is required');
    }
    const weather = await weatherService.getWeatherByCity(city.trim());
    res.render('weather', {
      title: 'Weather',
      appName: res.locals.appName,
      currentUser: res.locals.currentUser,
      weather,
      error: null,
      searchedCity: city.trim()
    });
  } catch (error) {
    console.error('Weather search error:', error);
    res.render('weather', {
      title: 'Weather',
      appName: res.locals.appName,
      currentUser: res.locals.currentUser,
      weather: null,
      error: error.message,
      searchedCity: city || null
    });
  }
});

// Auth Routes
app.get('/auth/register', (req, res) => {
  if (req.session && req.session.userId) {
    return res.redirect('/tasks');
  }
  
  try {
    res.render('auth/register', {
      title: 'Register',
      appName: res.locals.appName,
      message: null,
      error: null
    });
  } catch (error) {
    console.error('Register route error:', error);
    res.status(500).send('Error loading registration page');
  }
});

app.post('/auth/register', async (req, res) => {
  try {
    const { username, email, password, confirmPassword, firstName, lastName } = req.body;
    
    // Validation
    if (!username || !email || !password) {
      return res.render('auth/register', {
        title: 'Register',
        appName: res.locals.appName,
        error: 'Username, email, and password are required',
        message: null
      });
    }
    
    if (password !== confirmPassword) {
      return res.render('auth/register', {
        title: 'Register',
        appName: res.locals.appName,
        error: 'Passwords do not match',
        message: null
      });
    }
    
    if (password.length < 6) {
      return res.render('auth/register', {
        title: 'Register',
        appName: res.locals.appName,
        error: 'Password must be at least 6 characters long',
        message: null
      });
    }
    
    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [{ email: email.toLowerCase() }, { username: username.toLowerCase() }]
    });
    
    if (existingUser) {
      return res.render('auth/register', {
        title: 'Register',
        appName: res.locals.appName,
        error: 'User with this email or username already exists',
        message: null
      });
    }
    
    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);
    
    // Create user
    const user = new User({
      username: username.toLowerCase().trim(),
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      firstName: firstName?.trim(),
      lastName: lastName?.trim()
    });
    
    await user.save();
    
    // Auto-login after registration
    req.session.userId = user._id;
    req.session.username = user.username;
    req.session.email = user.email;
    
    logger.info(`New user registered: ${user.email}`);
    res.redirect('/tasks');
    
  } catch (error) {
    console.error('Registration error:', error);
    logger.error('Registration failed:', error);
    res.render('auth/register', {
      title: 'Register',
      appName: res.locals.appName,
      error: 'Registration failed. Please try again.',
      message: null
    });
  }
});

app.get('/auth/login', (req, res) => {
  if (req.session && req.session.userId) {
    return res.redirect('/tasks');
  }
  
  try {
    res.render('auth/login', {
      title: 'Login',
      appName: res.locals.appName,
      message: null,
      error: null
    });
  } catch (error) {
    console.error('Login route error:', error);
    res.status(500).send('Error loading login page');
  }
});

app.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.render('auth/login', {
        title: 'Login',
        appName: res.locals.appName,
        error: 'Email and password are required',
        message: null
      });
    }
    
    // Find user by email or username
    const user = await User.findOne({
      $or: [
        { email: email.toLowerCase() },
        { username: email.toLowerCase() }
      ]
    });
    
    if (!user || !await bcrypt.compare(password, user.password)) {
      return res.render('auth/login', {
        title: 'Login',
        appName: res.locals.appName,
        error: 'Invalid credentials',
        message: null
      });
    }
    
    // Update last login
    user.lastLogin = new Date();
    await user.save();
    
    // Create session
    req.session.userId = user._id;
    req.session.username = user.username;
    req.session.email = user.email;
    
    logger.info(`User logged in: ${user.email}`);
    res.redirect('/tasks');
    
  } catch (error) {
    console.error('Login error:', error);
    logger.error('Login failed:', error);
    res.render('auth/login', {
      title: 'Login',
      appName: res.locals.appName,
      error: 'Login failed. Please try again.',
      message: null
    });
  }
});

app.get('/auth/logout', (req, res) => {
  const userEmail = req.session?.email;
  req.session.destroy((err) => {
    if (err) {
      console.error('Logout error:', err);
      return res.redirect('/');
    }
    logger.info(`User logged out: ${userEmail}`);
    res.redirect('/');
  });
});

// Task Routes
app.get('/tasks', requireAuth, async (req, res) => {
  try {
    const cacheKey = `user:${req.session.userId}:tasks`;
    
    // Try to get from cache first
    let tasks = await getCachedData(cacheKey);
    
    if (!tasks) {
      // Cache miss - fetch from database
      tasks = await Task.find({ userId: req.session.userId }).sort({ createdAt: -1 });
      
      // Store in cache for 5 minutes
      await setCachedData(cacheKey, tasks, CACHE_TTL);
    }
    
    const stats = {
      total: tasks.length,
      pending: tasks.filter(task => task.status === 'pending').length,
      inProgress: tasks.filter(task => task.status === 'in-progress').length,
      completed: tasks.filter(task => task.status === 'completed').length
    };
    
    res.render('tasks/index', {
      title: 'My Tasks',
      appName: res.locals.appName,
      currentUser: res.locals.currentUser,
      tasks: tasks,
      stats: stats
    });
  } catch (error) {
    console.error('Tasks route error:', error);
    logger.error('Failed to load tasks:', error);
    res.status(500).render('error', {
      status: 500,
      message: 'Failed to load tasks',
      error: error,
      appName: res.locals.appName
    });
  }
});

// Create new task form
app.get('/tasks/new', requireAuth, (req, res) => {
  try {
    res.render('tasks/new', {
      title: 'New Task',
      appName: res.locals.appName,
      currentUser: res.locals.currentUser,
      message: null,
      error: null
    });
  } catch (error) {
    console.error('New task route error:', error);
    res.status(500).send('Error loading new task page');
  }
});

// Create new task
app.post('/tasks', requireAuth, async (req, res) => {
  try {
    const { title, description, priority, category, dueDate, tags } = req.body;
    
    if (!title || title.trim().length === 0) {
      return res.render('tasks/new', {
        title: 'New Task',
        appName: res.locals.appName,
        currentUser: res.locals.currentUser,
        error: 'Task title is required',
        message: null
      });
    }
    
    // Parse tags
    const taskTags = tags ? tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0) : [];
    
    const task = new Task({
      title: title.trim(),
      description: description?.trim(),
      priority: priority || 'medium',
      category: category?.trim(),
      dueDate: dueDate ? new Date(dueDate) : null,
      tags: taskTags,
      userId: req.session.userId
    });
    
    await task.save();
    logger.info(`New task created by user ${req.session.email}: ${task.title}`);

    // Invalidate user's task cache
    await invalidateCache(`user:${req.session.userId}:tasks`);

    // Broadcast to WebSocket clients for real-time updates
    if (app.locals.broadcast) {
      app.locals.broadcast('tasks:created', { 
        id: task._id.toString(), 
        title: task.title, 
        userId: task.userId, 
        createdAt: task.createdAt 
      });
    }

    // Publish task created event to Redis pub/sub for realtime forwarding (only if configured)
    try {
      if (redisPub) {
        const payload = { id: task._id, title: task.title, userId: task.userId, createdAt: task.createdAt };
        await redisPub.publish('tasks:created', JSON.stringify(payload));
        console.log('📢 Published to Redis:', 'tasks:created', payload);
      } else {
        console.log('ℹ️  Redis not configured, using WebSocket only');
      }
    } catch (err) {
      logger && logger.warn && logger.warn('Failed to publish task created to Redis', err.message || err);
    }

    // Publish to RabbitMQ durable queue for workers (only if configured)
    try {
      await publishRabbit('task-events', { id: task._id, title: task.title, userId: task.userId });
    } catch (err) {
      logger && logger.warn && logger.warn('Failed to publish task created to RabbitMQ', err.message || err);
    }
    
    res.redirect('/tasks');
  } catch (error) {
    console.error('Create task error:', error);
    logger.error('Failed to create task:', error);
    res.render('tasks/new', {
      title: 'New Task',
      appName: res.locals.appName,
      currentUser: res.locals.currentUser,
      error: 'Failed to create task. Please try again.',
      message: null
    });
  }
});

// View single task
app.get('/tasks/:id', requireAuth, async (req, res) => {
  try {
    const task = await Task.findOne({ 
      _id: req.params.id, 
      userId: req.session.userId 
    });
    
    if (!task) {
      return res.status(404).render('error', {
        status: 404,
        message: 'Task not found',
        appName: res.locals.appName
      });
    }
    
    res.render('tasks/view', {
      title: task.title,
      appName: res.locals.appName,
      currentUser: res.locals.currentUser,
      task: task
    });
  } catch (error) {
    console.error('View task error:', error);
    res.status(500).render('error', {
      status: 500,
      message: 'Error loading task',
      error: error,
      appName: res.locals.appName
    });
  }
});

// Edit task form
app.get('/tasks/:id/edit', requireAuth, async (req, res) => {
  try {
    const task = await Task.findOne({ 
      _id: req.params.id, 
      userId: req.session.userId 
    });
    
    if (!task) {
      return res.status(404).render('error', {
        status: 404,
        message: 'Task not found',
        appName: res.locals.appName
      });
    }
    
    res.render('tasks/edit', {
      title: 'Edit Task',
      appName: res.locals.appName,
      currentUser: res.locals.currentUser,
      task: task,
      message: null,
      error: null
    });
  } catch (error) {
    console.error('Edit task route error:', error);
    res.status(500).render('error', {
      status: 500,
      message: 'Error loading task for editing',
      error: error,
      appName: res.locals.appName
    });
  }
});

// Update task
app.post('/tasks/:id', requireAuth, async (req, res) => {
  try {
    const { title, description, status, priority, category, dueDate, tags } = req.body;
    
    const task = await Task.findOne({ 
      _id: req.params.id, 
      userId: req.session.userId 
    });
    
    if (!task) {
      return res.status(404).render('error', {
        status: 404,
        message: 'Task not found',
        appName: res.locals.appName
      });
    }
    
    if (!title || title.trim().length === 0) {
      return res.render('tasks/edit', {
        title: 'Edit Task',
        appName: res.locals.appName,
        currentUser: res.locals.currentUser,
        task: task,
        error: 'Task title is required',
        message: null
      });
    }
    
    // Parse tags
    const taskTags = tags ? tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0) : [];
    
    // Update task fields
    const prevStatus = task.status;
    task.title = title.trim();
    task.description = description?.trim();
    task.status = status;
    task.priority = priority;
    task.category = category?.trim();
    task.dueDate = dueDate ? new Date(dueDate) : null;
    task.tags = taskTags;
    task.updatedAt = new Date();

    // Set completion date if status changed to completed
    if (status === 'completed' && prevStatus !== 'completed') {
      task.completedAt = new Date();
    } else if (status !== 'completed') {
      task.completedAt = null;
    }

    await task.save();
    logger.info(`Task updated by user ${req.session.email}: ${task.title}`);

    // Invalidate user's task cache
    await invalidateCache(`user:${req.session.userId}:tasks`);

    // Broadcast to WebSocket clients for real-time updates
    if (app.locals.broadcast) {
      app.locals.broadcast('tasks:updated', { 
        id: task._id.toString(), 
        title: task.title, 
        status: task.status, 
        userId: task.userId, 
        updatedAt: task.updatedAt 
      });
    }

    // Publish task updated event
    try {
      if (redisPub) {
        const payload = { id: task._id, title: task.title, status: task.status, userId: task.userId, updatedAt: task.updatedAt };
        await redisPub.publish('tasks:updated', JSON.stringify(payload));
      }
    } catch (err) {
      logger && logger.warn && logger.warn('Failed to publish task updated to Redis', err.message || err);
    }

    try {
      await publishRabbit('task-events', { id: task._id, title: task.title, userId: task.userId, action: 'updated' });
    } catch (err) {
      logger && logger.warn && logger.warn('Failed to publish task updated to RabbitMQ', err.message || err);
    }

    res.redirect('/tasks');
  } catch (error) {
    console.error('Update task error:', error);
    logger.error('Failed to update task:', error);
    res.status(500).render('error', {
      status: 500,
      message: 'Failed to update task',
      error: error,
      appName: res.locals.appName
    });
  }
});

// Change task status (AJAX endpoint)
app.post('/tasks/:id/status', requireAuth, async (req, res) => {
  try {
    const { status } = req.body;
    
    if (!['pending', 'in-progress', 'completed', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const task = await Task.findOneAndUpdate(
      { _id: req.params.id, userId: req.session.userId },
      { status },
      { new: true }
    );

    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    logger.info(`Task status updated by user ${req.session.email}: ${task.title} -> ${status}`);

    // Invalidate user's task cache
    await invalidateCache(`user:${req.session.userId}:tasks`);

    // Publish task updated event
    try {
      if (redisPub) {
        const payload = { id: task._id, title: task.title, userId: task.userId, status, updatedAt: new Date() };
        await redisPub.publish('tasks:updated', JSON.stringify(payload));
        console.log('📢 Published to Redis:', 'tasks:updated', payload);
      }
    } catch (err) {
      logger && logger.warn && logger.warn('Failed to publish task updated to Redis', err.message || err);
    }

    res.json({ success: true, task });
  } catch (error) {
    console.error('Change status error:', error);
    logger.error('Failed to change task status:', error);
    res.status(500).json({ error: 'Failed to update task status' });
  }
});

// Delete task
app.post('/tasks/:id/delete', requireAuth, async (req, res) => {
  try {
    const task = await Task.findOneAndDelete({ 
      _id: req.params.id, 
      userId: req.session.userId 
    });
    
    if (!task) {
      return res.status(404).render('error', {
        status: 404,
        message: 'Task not found',
        appName: res.locals.appName
      });
    }
    
    logger.info(`Task deleted by user ${req.session.email}: ${task.title}`);

    // Invalidate user's task cache
    await invalidateCache(`user:${req.session.userId}:tasks`);

    // Broadcast to WebSocket clients for real-time updates
    if (app.locals.broadcast) {
      app.locals.broadcast('tasks:deleted', { 
        id: task._id.toString(), 
        title: task.title, 
        userId: task.userId, 
        deletedAt: new Date() 
      });
    }

    // Publish task deleted event
    try {
      if (redisPub) {
        const payload = { id: task._id, title: task.title, userId: task.userId, deletedAt: new Date() };
        await redisPub.publish('tasks:deleted', JSON.stringify(payload));
      }
    } catch (err) {
      logger && logger.warn && logger.warn('Failed to publish task deleted to Redis', err.message || err);
    }

    try {
      await publishRabbit('task-events', { id: task._id, title: task.title, userId: task.userId, action: 'deleted' });
    } catch (err) {
      logger && logger.warn && logger.warn('Failed to publish task deleted to RabbitMQ', err.message || err);
    }

    res.redirect('/tasks');
  } catch (error) {
    console.error('Delete task error:', error);
    logger.error('Failed to delete task:', error);
    res.status(500).render('error', {
      status: 500,
      message: 'Failed to delete task',
      error: error,
      appName: res.locals.appName
    });
  }
});

// Delete task via AJAX (supports fetch DELETE requests)
app.delete('/tasks/:id', requireAuth, async (req, res) => {
  try {
    const task = await Task.findOneAndDelete({
      _id: req.params.id,
      userId: req.session.userId
    });

    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    logger.info(`Task deleted by user ${req.session.email}: ${task.title}`);

    // Invalidate user's task cache
    await invalidateCache(`user:${req.session.userId}:tasks`);

    // Publish task deleted event to Redis and RabbitMQ if configured
    try {
      if (redisPub) {
        const payload = { id: task._id, title: task.title, userId: task.userId, deletedAt: new Date() };
        await redisPub.publish('tasks:deleted', JSON.stringify(payload));
      }
    } catch (err) {
      logger && logger.warn && logger.warn('Failed to publish task deleted to Redis', err.message || err);
    }

    try {
      await publishRabbit('task-events', { id: task._id, title: task.title, userId: task.userId, action: 'deleted' });
    } catch (err) {
      logger && logger.warn && logger.warn('Failed to publish task deleted to RabbitMQ', err.message || err);
    }

    return res.json({ success: true });
  } catch (error) {
    console.error('Delete task error (DELETE):', error);
    logger.error('Failed to delete task (DELETE):', error);
    return res.status(500).json({ success: false, message: 'Failed to delete task' });
  }
});

// Error handling middleware
app.use((req, res) => {
  res.status(404).render('error', {
    status: 404,
    message: 'Page not found',
    appName: res.locals.appName || 'Productivity Hub'
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  logger.error('Unhandled error:', err);
  
  res.status(500).render('error', {
    status: 500,
    message: 'Something went wrong!',
    error: process.env.NODE_ENV === 'development' ? err : {},
    appName: res.locals.appName || 'Productivity Hub'
  });
});

// Start server with WebSocket support
const PORT = process.env.PORT || 3000;
const WS_PORT = process.env.WS_PORT || 4001; // nodemon restart trigger

// Create HTTP server
const server = http.createServer(app);

// Create WebSocket server on port 4001
let wss;
try {
  wss = new WebSocket.Server({ port: WS_PORT });

  // WebSocket broadcast function
  function broadcastToAll(event, payload) {
    const message = JSON.stringify({ event, payload });
    wss.clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
    console.log(`📡 Broadcast: ${event} to ${wss.clients.size} clients`);
  }

  // Export broadcast function for use in routes
  app.locals.broadcast = broadcastToAll;

  wss.on('connection', (ws) => {
    console.log('✅ New WebSocket client connected');
    ws.send(JSON.stringify({ event: 'connected', payload: { message: 'Welcome to Productivity Hub!' } }));

    ws.on('close', () => {
      console.log('❌ WebSocket client disconnected');
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error.message);
    });
  });

  wss.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.warn(`⚠️  WebSocket port ${WS_PORT} already in use — WebSocket disabled. Kill the process on that port and restart.`);
    } else {
      console.error('WebSocket server error:', error.message);
    }
  });

  console.log(`🔌 WebSocket server on port ${WS_PORT}`);
} catch (err) {
  console.warn(`⚠️  WebSocket server could not start: ${err.message}`);
}

server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📱 Local: http://localhost:${PORT}`);
  console.log(`🔌 WebSocket server on port ${WS_PORT}`);
  logger.info(`Server started on port ${PORT}`);
  logger.info(`WebSocket server started on port ${WS_PORT}`);
});

module.exports = app;