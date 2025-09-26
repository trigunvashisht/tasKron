// API routes for REST endpoints
const express = require('express');
const router = express.Router();
const TaskManager = require('../modules/TaskManager');
const BlogManager = require('../modules/BlogManager');
const WeatherService = require('../modules/WeatherService');

const taskManager = new TaskManager();
const blogManager = new BlogManager();
const weatherService = new WeatherService();

// API Documentation endpoint
router.get('/docs', (req, res) => {
  res.render('api/docs', { title: 'API Documentation' });
});

// Task API endpoints
router.get('/tasks', async (req, res, next) => {
  try {
    const tasks = await taskManager.getAllTasks();
    res.json({
      success: true,
      data: tasks,
      count: tasks.length
    });
  } catch (error) {
    next(error);
  }
});

router.post('/tasks', async (req, res, next) => {
  try {
    const task = await taskManager.createTask(req.body);
    res.status(201).json({
      success: true,
      data: task,
      message: 'Task created successfully'
    });
  } catch (error) {
    next(error);
  }
});

router.get('/tasks/:id', async (req, res, next) => {
  try {
    const task = await taskManager.getTaskById(req.params.id);
    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found'
      });
    }
    res.json({
      success: true,
      data: task
    });
  } catch (error) {
    next(error);
  }
});

router.put('/tasks/:id', async (req, res, next) => {
  try {
    const task = await taskManager.updateTask(req.params.id, req.body);
    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found'
      });
    }
    res.json({
      success: true,
      data: task,
      message: 'Task updated successfully'
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/tasks/:id', async (req, res, next) => {
  try {
    const deleted = await taskManager.deleteTask(req.params.id);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Task not found'
      });
    }
    res.json({
      success: true,
      message: 'Task deleted successfully'
    });
  } catch (error) {
    next(error);
  }
});

// Blog API endpoints
router.get('/blogs', async (req, res, next) => {
  try {
    const { page, search } = req.query;
    const blogs = await blogManager.getAllBlogs({ page: parseInt(page) || 1, search });
    res.json({
      success: true,
      data: blogs.data,
      pagination: blogs.pagination
    });
  } catch (error) {
    next(error);
  }
});

router.post('/blogs', async (req, res, next) => {
  try {
    const blog = await blogManager.createBlog(req.body);
    res.status(201).json({
      success: true,
      data: blog,
      message: 'Blog post created successfully'
    });
  } catch (error) {
    next(error);
  }
});

router.get('/blogs/:id', async (req, res, next) => {
  try {
    const blog = await blogManager.getBlogById(req.params.id);
    if (!blog) {
      return res.status(404).json({
        success: false,
        message: 'Blog post not found'
      });
    }
    res.json({
      success: true,
      data: blog
    });
  } catch (error) {
    next(error);
  }
});

// Weather API endpoints
router.get('/weather/:city', async (req, res, next) => {
  try {
    const weather = await weatherService.getWeatherByCity(req.params.city);
    res.json({
      success: true,
      data: weather
    });
  } catch (error) {
    next(error);
  }
});

router.get('/weather/:city/forecast', async (req, res, next) => {
  try {
    const forecast = await weatherService.getForecastByCity(req.params.city);
    res.json({
      success: true,
      data: forecast
    });
  } catch (error) {
    next(error);
  }
});

// Health check endpoint
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Productivity Hub API is running!',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

module.exports = router;