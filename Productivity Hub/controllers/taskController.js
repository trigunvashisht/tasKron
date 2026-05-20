const winston = require('winston');
const Task = require('../src/models/Task');
const Redis = require('ioredis');

console.log('🔧 TaskController: Loading Redis connection...');
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
redis.on('connect', () => console.log('✅ TaskController: Redis connected'));
redis.on('ready', () => console.log('✅ TaskController: Redis ready'));
redis.on('error', (err) => console.error('❌ TaskController: Redis error:', err.message));

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'productivity-hub' },
  transports: [
    new winston.transports.Console({
      format: winston.format.simple()
    })
  ]
});

const taskController = {
  
  getTasks: async (req, res) => {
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
  },

  
  getNewTask: (req, res) => {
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
  },

 
  createTask: async (req, res) => {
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
      
      // Publish to Redis for real-time broadcast
      console.log('📤 TaskController: Publishing task creation to Redis...');
      try {
        const subscribers = await redis.publish('tasks:created', JSON.stringify({
          id: task._id.toString(),
          title: task.title,
          description: task.description,
          priority: task.priority,
          category: task.category,
          status: task.status,
          dueDate: task.dueDate,
          tags: task.tags,
          userId: task.userId
        }));
        console.log(`✅ TaskController: Published to ${subscribers} subscriber(s)`);
      } catch (err) {
        console.error('❌ TaskController: Failed to publish task to Redis:', err.message);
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
  },


  getTask: async (req, res) => {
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
  },

 
  getEditTask: async (req, res) => {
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
  },


  updateTask: async (req, res) => {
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
      
     
      const taskTags = tags ? tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0) : [];
      
      
      task.title = title.trim();
      task.description = description?.trim();
      task.status = status;
      task.priority = priority;
      task.category = category?.trim();
      task.dueDate = dueDate ? new Date(dueDate) : null;
      task.tags = taskTags;
      task.updatedAt = new Date();
      
      
      if (status === 'completed' && task.status !== 'completed') {
        task.completedAt = new Date();
      } else if (status !== 'completed') {
        task.completedAt = null;
      }
      
      await task.save();
      logger.info(`Task updated by user ${req.session.email}: ${task.title}`);
      
      // Publish to Redis for real-time broadcast
      try {
        await redis.publish('tasks:updated', JSON.stringify({
          id: task._id.toString(),
          title: task.title,
          description: task.description,
          priority: task.priority,
          category: task.category,
          status: task.status,
          dueDate: task.dueDate,
          tags: task.tags,
          userId: task.userId
        }));
      } catch (err) {
        console.warn('Failed to publish task update to Redis:', err.message);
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
  },


  deleteTask: async (req, res) => {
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
      
      // Publish to Redis for real-time broadcast
      try {
        await redis.publish('tasks:deleted', JSON.stringify({
          id: task._id.toString(),
          title: task.title
        }));
      } catch (err) {
        console.warn('Failed to publish task deletion to Redis:', err.message);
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
  }
};

module.exports = taskController;