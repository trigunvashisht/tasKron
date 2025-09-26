// Task management routes
const express = require('express');
const router = express.Router();
const TaskManager = require('../modules/TaskManager');

const taskManager = new TaskManager();

// Web routes for task management
router.get('/', async (req, res, next) => {
  try {
    const tasks = await taskManager.getAllTasks();
    res.render('tasks/index', {
      title: 'Task Manager',
      tasks,
      stats: taskManager.getStats(tasks)
    });
  } catch (error) {
    next(error);
  }
});

router.get('/new', (req, res) => {
  res.render('tasks/new', { title: 'Add New Task' });
});

router.post('/new', async (req, res, next) => {
  try {
    const { title, description, priority = 'medium', dueDate } = req.body;
    
    if (!title || title.trim() === '') {
      throw new Error('Task title is required');
    }

    const task = await taskManager.createTask({
      title: title.trim(),
      description: description?.trim(),
      priority,
      dueDate: dueDate || null
    });

    res.redirect('/tasks');
  } catch (error) {
    next(error);
  }
});

router.get('/edit/:id', async (req, res, next) => {
  try {
    const task = await taskManager.getTaskById(req.params.id);
    if (!task) {
      return res.status(404).render('404', { title: 'Task Not Found' });
    }
    res.render('tasks/edit', { title: 'Edit Task', task });
  } catch (error) {
    next(error);
  }
});

router.post('/edit/:id', async (req, res, next) => {
  try {
    const { title, description, priority, dueDate, completed } = req.body;
    
    const updatedTask = await taskManager.updateTask(req.params.id, {
      title: title?.trim(),
      description: description?.trim(),
      priority,
      dueDate: dueDate || null,
      completed: completed === 'on'
    });

    if (!updatedTask) {
      return res.status(404).render('404', { title: 'Task Not Found' });
    }

    res.redirect('/tasks');
  } catch (error) {
    next(error);
  }
});

router.post('/toggle/:id', async (req, res, next) => {
  try {
    const task = await taskManager.toggleTaskCompletion(req.params.id);
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }
    res.json({ success: true, task });
  } catch (error) {
    next(error);
  }
});

router.post('/delete/:id', async (req, res, next) => {
  try {
    const deleted = await taskManager.deleteTask(req.params.id);
    if (!deleted) {
      return res.status(404).render('404', { title: 'Task Not Found' });
    }
    res.redirect('/tasks');
  } catch (error) {
    next(error);
  }
});

module.exports = router;