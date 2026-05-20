
const fs = require('fs').promises;
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { logger } = require('../utils/logger');

class TaskManager {
  constructor() {
    this.dataFile = path.join(__dirname, '../../data/tasks.json');
    this.ensureDataFile();
  }

  async ensureDataFile() {
    try {
      await fs.access(this.dataFile);
    } catch (error) {
      
      await fs.mkdir(path.dirname(this.dataFile), { recursive: true });
      await fs.writeFile(this.dataFile, JSON.stringify([], null, 2));
      logger.info('Created tasks.json data file'); r
    }
  }

  async loadTasks() {
    try {
      const data = await fs.readFile(this.dataFile, 'utf-8');
      return JSON.parse(data);
    } catch (error) {
      logger.error('Error loading tasks:', error);
      return [];
    }
  }

  async saveTasks(tasks) {
    try {
      await fs.writeFile(this.dataFile, JSON.stringify(tasks, null, 2));
      logger.debug(`Saved ${tasks.length} tasks to file`);
    } catch (error) {
      logger.error('Error saving tasks:', error);
      throw new Error('Failed to save tasks');
    }
  }

  async getAllTasks() {
    const tasks = await this.loadTasks();
    return tasks.sort((a, b) => {
     
      if (a.completed !== b.completed) {
        return a.completed ? 1 : -1;
      }
      
      const priorityOrder = { high: 0, medium: 1, low: 2 };
      if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
        return priorityOrder[a.priority] - priorityOrder[b.priority];
      }
      
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
  }

  async getTaskById(id) {
    const tasks = await this.loadTasks();
    return tasks.find(task => task.id === id);
  }

  async createTask(taskData) {
    const { title, description = '', priority = 'medium', dueDate = null } = taskData;
    
    if (!title || title.trim() === '') {
      throw new Error('Task title is required');
    }

    const validPriorities = ['low', 'medium', 'high'];
    if (!validPriorities.includes(priority)) {
      throw new Error('Priority must be low, medium, or high');
    }

    const task = {
      id: uuidv4(),
      title: title.trim(),
      description: description.trim(),
      priority,
      dueDate: dueDate ? new Date(dueDate).toISOString() : null,
      completed: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const tasks = await this.loadTasks();
    tasks.push(task);
    await this.saveTasks(tasks);

    logger.info(`Created task: ${task.title}`);
    return task;
  }

  async updateTask(id, updates) {
    const tasks = await this.loadTasks();
    const taskIndex = tasks.findIndex(task => task.id === id);
    
    if (taskIndex === -1) {
      return null;
    }

    const task = tasks[taskIndex];
    
    // Update only provided fields
    if (updates.title !== undefined) task.title = updates.title.trim();
    if (updates.description !== undefined) task.description = updates.description.trim();
    if (updates.priority !== undefined) {
      const validPriorities = ['low', 'medium', 'high'];
      if (!validPriorities.includes(updates.priority)) {
        throw new Error('Priority must be low, medium, or high');
      }
      task.priority = updates.priority;
    }
    if (updates.dueDate !== undefined) {
      task.dueDate = updates.dueDate ? new Date(updates.dueDate).toISOString() : null;
    }
    if (updates.completed !== undefined) task.completed = Boolean(updates.completed);
    
    task.updatedAt = new Date().toISOString();

    await this.saveTasks(tasks);
    logger.info(`Updated task: ${task.title}`);
    return task;
  }

  async toggleTaskCompletion(id) {
    const tasks = await this.loadTasks();
    const task = tasks.find(task => task.id === id);
    
    if (!task) {
      return null;
    }

    task.completed = !task.completed;
    task.updatedAt = new Date().toISOString();
    
    if (task.completed) {
      task.completedAt = new Date().toISOString();
    } else {
      delete task.completedAt;
    }

    await this.saveTasks(tasks);
    logger.info(`Toggled task completion: ${task.title} - ${task.completed ? 'Completed' : 'Incomplete'}`);
    return task;
  }

  async deleteTask(id) {
    const tasks = await this.loadTasks();
    const taskIndex = tasks.findIndex(task => task.id === id);
    
    if (taskIndex === -1) {
      return false;
    }

    const deletedTask = tasks.splice(taskIndex, 1)[0];
    await this.saveTasks(tasks);
    logger.info(`Deleted task: ${deletedTask.title}`);
    return true;
  }

  async getTasksByPriority(priority) {
    const tasks = await this.getAllTasks();
    return tasks.filter(task => task.priority === priority);
  }

  async getCompletedTasks() {
    const tasks = await this.getAllTasks();
    return tasks.filter(task => task.completed);
  }

  async getPendingTasks() {
    const tasks = await this.getAllTasks();
    return tasks.filter(task => !task.completed);
  }

  async getOverdueTasks() {
    const tasks = await this.getAllTasks();
    const now = new Date();
    
    return tasks.filter(task => {
      if (!task.dueDate || task.completed) return false;
      return new Date(task.dueDate) < now;
    });
  }

  getStats(tasks) {
    const total = tasks.length;
    const completed = tasks.filter(task => task.completed).length;
    const pending = total - completed;
    const overdue = tasks.filter(task => {
      if (!task.dueDate || task.completed) return false;
      return new Date(task.dueDate) < new Date();
    }).length;

    const byPriority = {
      high: tasks.filter(task => task.priority === 'high' && !task.completed).length,
      medium: tasks.filter(task => task.priority === 'medium' && !task.completed).length,
      low: tasks.filter(task => task.priority === 'low' && !task.completed).length
    };

    return {
      total,
      completed,
      pending,
      overdue,
      byPriority,
      completionRate: total > 0 ? Math.round((completed / total) * 100) : 0
    };
  }

  async searchTasks(query) {
    const tasks = await this.getAllTasks();
    const searchTerm = query.toLowerCase();
    
    return tasks.filter(task => 
      task.title.toLowerCase().includes(searchTerm) ||
      task.description.toLowerCase().includes(searchTerm)
    );
  }
}

module.exports = TaskManager;