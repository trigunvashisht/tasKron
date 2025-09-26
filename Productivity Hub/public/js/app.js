require('dotenv').config();
const express = require('express');
const path = require('path');
const connectDB = require('./config/database');
const { logger } = require('./utils/logger');

// Import existing routes
const taskRoutes = require('./routes/taskRoutes');
const weatherRoutes = require('./routes/weatherRoutes');
const blogRoutes = require('./routes/blogRoutes');
const apiRoutes = require('./routes/apiRoutes');

const app = express();

// Connect to MongoDB
connectDB();

// View engine setup
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '../views'));

// Static files
app.use(express.static(path.join(__dirname, '../public')));

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.originalUrl} - ${req.ip}`);
  next();
});

// Routes
app.use('/api', apiRoutes);
app.use('/tasks', taskRoutes);
app.use('/weather', weatherRoutes);
app.use('/blog', blogRoutes);

// Home route
app.get('/', (req, res) => {
  res.render('index', { 
    title: 'Productivity Hub',
    message: 'Welcome to your productivity dashboard with MongoDB!'
  });
});

// Health check with MongoDB status
app.get('/health', async (req, res) => {
  const User = require('./models/user');
  const Task = require('./models/Task');
  
  try {
    const userCount = await User.countDocuments();
    const taskCount = await Task.countDocuments();
    
    res.json({
      status: 'OK',
      message: 'Productivity Hub is running with MongoDB!',
      timestamp: new Date().toISOString(),
      database: {
        status: 'Connected',
        users: userCount,
        tasks: taskCount
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'ERROR',
      message: 'Database connection issue',
      error: error.message
    });
  }
});

// Error handling middleware
app.use(require('./middleware/notFound'));
app.use(require('./middleware/errorHandler'));

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  logger.info(`🚀 Productivity Hub running on port ${PORT}`);
  logger.info(`🌐 Open: http://localhost:${PORT}`);
  logger.info(`💾 MongoDB: Connected`);
  logger.info(`📊 Health check: http://localhost:${PORT}/health`);
});

module.exports = app;