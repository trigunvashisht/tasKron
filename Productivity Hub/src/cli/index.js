// Main CLI entry point
const { program } = require('commander');
const colors = require('colors');
const figlet = require('figlet');
const TaskManager = require('../modules/TaskManager');
const BlogManager = require('../modules/BlogManager');
const WeatherService = require('../modules/WeatherService');

// Display welcome banner
console.log(colors.cyan(figlet.textSync('Productivity Hub', { horizontalLayout: 'full' })));
console.log(colors.yellow('🚀 Your Personal Productivity Assistant'));
console.log('');

program
  .name('productivity-hub')
  .description('CLI interface for Productivity Hub')
  .version('1.0.0');

// Task commands
program
  .command('task')
  .description('Task management commands')
  .action(() => {
    console.log(colors.green('📋 Task Management'));
    console.log('Usage: npm run task -- [command]');
    console.log('');
    console.log('Commands:');
    console.log('  list         List all tasks');
    console.log('  add          Add a new task');
    console.log('  complete     Mark task as complete');
    console.log('  delete       Delete a task');
    console.log('  stats        Show task statistics');
    console.log('');
    console.log('Example: npm run task -- list');
  });

// Blog commands
program
  .command('blog')
  .description('Blog management commands')
  .action(() => {
    console.log(colors.blue('📝 Blog Management'));
    console.log('Usage: npm run blog -- [command]');
    console.log('');
    console.log('Commands:');
    console.log('  list         List all blog posts');
    console.log('  create       Create a new blog post');
    console.log('  view         View a blog post');
    console.log('  export       Export blogs to file');
    console.log('');
    console.log('Example: npm run blog -- list');
  });

// Weather commands
program
  .command('weather')
  .description('Weather information commands')
  .action(() => {
    console.log(colors.cyan('🌤️  Weather Information'));
    console.log('Usage: npm run weather -- [command]');
    console.log('');
    console.log('Commands:');
    console.log('  current      Get current weather for a city');
    console.log('  forecast     Get 5-day forecast for a city');
    console.log('');
    console.log('Example: npm run weather -- current "New York"');
  });

program
  .command('server')
  .description('Start the web server')
  .action(() => {
    console.log(colors.green('🌐 Starting Productivity Hub server...'));
    require('../../app.js');
  });

program
  .command('status')
  .description('Show system status and statistics')
  .action(async () => {
    try {
      const taskManager = new TaskManager();
      const blogManager = new BlogManager();
      
      console.log(colors.yellow('📊 Productivity Hub Status'));
      console.log('═'.repeat(50));
      
      // Task statistics
      const tasks = await taskManager.getAllTasks();
      const taskStats = taskManager.getStats(tasks);
      
      console.log(colors.green('\n📋 Tasks:'));
      console.log(`  Total: ${taskStats.total}`);
      console.log(`  Completed: ${taskStats.completed} (${taskStats.completionRate}%)`);
      console.log(`  Pending: ${taskStats.pending}`);
      console.log(`  Overdue: ${taskStats.overdue}`);
      
      // Blog statistics
      const blogResult = await blogManager.getAllBlogs({ limit: 1000 });
      const blogs = blogResult.data;
      const blogStats = blogManager.getStats(blogs);
      
      console.log(colors.blue('\n📝 Blog Posts:'));
      console.log(`  Total: ${blogStats.total}`);
      console.log(`  Total Words: ${blogStats.totalWords.toLocaleString()}`);
      console.log(`  Average Words: ${blogStats.averageWords}`);
      console.log(`  Unique Tags: ${blogStats.uniqueTags}`);
      
      // System info
      console.log(colors.cyan('\n🖥️  System:'));
      console.log(`  Node.js Version: ${process.version}`);
      console.log(`  Platform: ${process.platform}`);
      console.log(`  Memory Usage: ${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)}MB`);
      console.log(`  Uptime: ${Math.round(process.uptime())}s`);
      
      console.log('');
    } catch (error) {
      console.error(colors.red('Error getting status:'), error.message);
    }
  });

program.parse();

// If no command provided, show help
if (!process.argv.slice(2).length) {
  program.outputHelp();
}