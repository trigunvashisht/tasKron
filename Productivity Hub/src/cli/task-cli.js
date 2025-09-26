// Task CLI commands
const { program } = require('commander');
const inquirer = require('inquirer');
const colors = require('colors');
const TaskManager = require('../modules/TaskManager');

const taskManager = new TaskManager();

program
  .name('task-cli')
  .description('Task management CLI')
  .version('1.0.0');

program
  .command('list')
  .description('List all tasks')
  .option('-p, --priority <priority>', 'Filter by priority (low, medium, high)')
  .option('-s, --status <status>', 'Filter by status (pending, completed)')
  .action(async (options) => {
    try {
      let tasks = await taskManager.getAllTasks();
      
      if (options.priority) {
        tasks = tasks.filter(task => task.priority === options.priority);
      }
      
      if (options.status) {
        if (options.status === 'pending') {
          tasks = tasks.filter(task => !task.completed);
        } else if (options.status === 'completed') {
          tasks = tasks.filter(task => task.completed);
        }
      }
      
      if (tasks.length === 0) {
        console.log(colors.yellow('No tasks found'));
        return;
      }
      
      console.log(colors.green(`\n📋 Tasks (${tasks.length} found):`));
      console.log('─'.repeat(80));
      
      tasks.forEach((task, index) => {
        const status = task.completed ? colors.green('✅') : colors.red('❌');
        const priority = task.priority === 'high' ? colors.red('🔴') : 
                        task.priority === 'medium' ? colors.yellow('🟡') : colors.green('🟢');
        const dueDate = task.dueDate ? colors.gray(` (Due: ${new Date(task.dueDate).toLocaleDateString()})`) : '';
        
        console.log(`${index + 1}. ${status} ${priority} ${task.title}${dueDate}`);
        if (task.description) {
          console.log(`   ${colors.gray(task.description)}`);
        }
      });
      console.log('');
    } catch (error) {
      console.error(colors.red('Error listing tasks:'), error.message);
    }
  });

program
  .command('add')
  .description('Add a new task')
  .action(async () => {
    try {
      const answers = await inquirer.prompt([
        {
          type: 'input',
          name: 'title',
          message: 'Task title:',
          validate: input => input.trim() !== '' || 'Title is required'
        },
        {
          type: 'input',
          name: 'description',
          message: 'Description (optional):'
        },
        {
          type: 'list',
          name: 'priority',
          message: 'Priority:',
          choices: ['low', 'medium', 'high'],
          default: 'medium'
        },
        {
          type: 'input',
          name: 'dueDate',
          message: 'Due date (YYYY-MM-DD, optional):',
          validate: input => {
            if (!input) return true;
            const date = new Date(input);
            return !isNaN(date.getTime()) || 'Invalid date format';
          }
        }
      ]);
      
      const task = await taskManager.createTask(answers);
      console.log(colors.green('✅ Task created successfully!'));
      console.log(`ID: ${task.id}`);
      console.log(`Title: ${task.title}`);
    } catch (error) {
      console.error(colors.red('Error creating task:'), error.message);
    }
  });

program
  .command('complete <id>')
  .description('Mark task as complete/incomplete')
  .action(async (id) => {
    try {
      const task = await taskManager.toggleTaskCompletion(id);
      if (!task) {
        console.log(colors.red('Task not found'));
        return;
      }
      
      const status = task.completed ? 'completed' : 'pending';
      console.log(colors.green(`✅ Task marked as ${status}`));
      console.log(`Title: ${task.title}`);
    } catch (error) {
      console.error(colors.red('Error updating task:'), error.message);
    }
  });

program
  .command('delete <id>')
  .description('Delete a task')
  .action(async (id) => {
    try {
      const task = await taskManager.getTaskById(id);
      if (!task) {
        console.log(colors.red('Task not found'));
        return;
      }
      
      const confirm = await inquirer.prompt([
        {
          type: 'confirm',
          name: 'confirm',
          message: `Are you sure you want to delete "${task.title}"?`,
          default: false
        }
      ]);
      
      if (confirm.confirm) {
        await taskManager.deleteTask(id);
        console.log(colors.green('✅ Task deleted successfully'));
      } else {
        console.log(colors.yellow('Operation cancelled'));
      }
    } catch (error) {
      console.error(colors.red('Error deleting task:'), error.message);
    }
  });

program
  .command('stats')
  .description('Show task statistics')
  .action(async () => {
    try {
      const tasks = await taskManager.getAllTasks();
      const stats = taskManager.getStats(tasks);
      
      console.log(colors.yellow('\n📊 Task Statistics:'));
      console.log('─'.repeat(30));
      console.log(`Total Tasks: ${stats.total}`);
      console.log(`Completed: ${colors.green(stats.completed)} (${stats.completionRate}%)`);
      console.log(`Pending: ${colors.yellow(stats.pending)}`);
      console.log(`Overdue: ${colors.red(stats.overdue)}`);
      
      console.log('\nBy Priority:');
      console.log(`  High: ${colors.red(stats.byPriority.high)}`);
      console.log(`  Medium: ${colors.yellow(stats.byPriority.medium)}`);
      console.log(`  Low: ${colors.green(stats.byPriority.low)}`);
      console.log('');
    } catch (error) {
      console.error(colors.red('Error getting statistics:'), error.message);
    }
  });

program.parse();