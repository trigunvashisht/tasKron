const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const helmet = require('helmet');
const winston = require('winston');
const path = require('path');
require('dotenv').config();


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
      imgSrc: ["'self'", "data:", "https:"],
      fontSrc: ["'self'", "https://cdnjs.cloudflare.com"]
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
app.get('/blog', (req, res) => {
  try {
    res.render('blog', {
      title: 'Blog',
      appName: res.locals.appName,
      currentUser: res.locals.currentUser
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

// Weather Route
app.get('/weather', (req, res) => {
  try {
    res.render('weather', {
      title: 'Weather',
      appName: res.locals.appName,
      currentUser: res.locals.currentUser
    });
  } catch (error) {
    console.error('Weather route error:', error);
    res.status(500).render('error', {
      status: 500,
      message: 'Error loading weather page',
      error: error,
      appName: res.locals.appName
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
    const tasks = await Task.find({ userId: req.session.userId }).sort({ createdAt: -1 });
    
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
    task.title = title.trim();
    task.description = description?.trim();
    task.status = status;
    task.priority = priority;
    task.category = category?.trim();
    task.dueDate = dueDate ? new Date(dueDate) : null;
    task.tags = taskTags;
    task.updatedAt = new Date();
    
    // Set completion date if status changed to completed
    if (status === 'completed' && task.status !== 'completed') {
      task.completedAt = new Date();
    } else if (status !== 'completed') {
      task.completedAt = null;
    }
    
    await task.save();
    logger.info(`Task updated by user ${req.session.email}: ${task.title}`);
    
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

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📱 Local: http://localhost:${PORT}`);
  logger.info(`Server started on port ${PORT}`);
});

module.exports = app;