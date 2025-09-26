// Weather CLI commands
require('dotenv').config();
const { program } = require('commander');
const colors = require('colors');
const WeatherService = require('../modules/WeatherService');

const weatherService = new WeatherService();

program
  .name('weather-cli')
  .description('Weather information CLI')
  .version('1.0.0');

program
  .command('current <city>')
  .description('Get current weather for a city')
  .action(async (city) => {
    try {
      console.log(colors.cyan(`🌤️  Getting weather for ${city}...`));
      
      const weather = await weatherService.getWeatherByCity(city);
      
      console.log(colors.green('\n📍 Current Weather:'));
      console.log('─'.repeat(40));
      console.log(`Location: ${weather.location.city}, ${weather.location.country}`);
      console.log(`Temperature: ${colors.yellow(weather.current.temperature + '°C')} (feels like ${weather.current.feelsLike}°C)`);
      console.log(`Condition: ${weather.current.description}`);
      console.log(`Humidity: ${weather.current.humidity}%`);
      console.log(`Pressure: ${weather.current.pressure} hPa`);
      console.log(`Wind: ${weather.current.windSpeed} km/h ${weather.current.windDirection}`);
      console.log(`Visibility: ${weather.current.visibility} km`);
      console.log(`Updated: ${new Date(weather.current.timestamp).toLocaleString()}`);
      console.log('');
      
    } catch (error) {
      console.error(colors.red('Error getting weather:'), error.message);
      
      if (error.message.includes('API key')) {
        console.log(colors.yellow('\n💡 To fix this:'));
        console.log('1. Sign up at https://openweathermap.org/api');
        console.log('2. Get your free API key');
        console.log('3. Add it to your .env file as OPENWEATHER_API_KEY=your_key_here');
      }
    }
  });

program
  .command('forecast <city>')
  .description('Get 5-day forecast for a city')
  .action(async (city) => {
    try {
      console.log(colors.cyan(`🌤️  Getting 5-day forecast for ${city}...`));
      
      const forecast = await weatherService.getForecastByCity(city);
      
      console.log(colors.green('\n📅 5-Day Forecast:'));
      console.log('─'.repeat(60));
      console.log(`Location: ${forecast.location.city}, ${forecast.location.country}`);
      console.log('');
      
      forecast.forecast.forEach((day, index) => {
        const date = new Date(day.date);
        const dayName = date.toLocaleDateString('en-US', { weekday: 'long' });
        const dateStr = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        
        console.log(`${dayName}, ${dateStr}:`);
        console.log(`  🌡️  ${colors.blue(day.tempMin + '°C')} - ${colors.red(day.tempMax + '°C')}`);
        console.log(`  🌤️  ${day.description}`);
        console.log(`  💨 Wind: ${day.windSpeed} km/h`);
        console.log(`  💧 Humidity: ${day.humidity}%`);
        console.log('');
      });
      
    } catch (error) {
      console.error(colors.red('Error getting forecast:'), error.message);
      
      if (error.message.includes('API key')) {
        console.log(colors.yellow('\n💡 To fix this:'));
        console.log('1. Sign up at https://openweathermap.org/api');
        console.log('2. Get your free API key');
        console.log('3. Add it to your .env file as OPENWEATHER_API_KEY=your_key_here');
      }
    }
  });

program
  .command('cache')
  .description('Show weather cache statistics')
  .action(() => {
    try {
      const stats = weatherService.getCacheStats();
      
      console.log(colors.yellow('\n🗄️  Weather Cache Statistics:'));
      console.log('─'.repeat(30));
      console.log(`Cached entries: ${stats.size}`);
      console.log(`Cache timeout: ${Math.round(stats.timeout / 60000)} minutes`);
      
      if (stats.entries.length > 0) {
        console.log('\nCached locations:');
        stats.entries.forEach(entry => {
          console.log(`  • ${entry}`);
        });
      }
      console.log('');
      
    } catch (error) {
      console.error(colors.red('Error getting cache stats:'), error.message);
    }
  });

program
  .command('clear-cache')
  .description('Clear weather cache')
  .action(() => {
    try {
      weatherService.clearCache();
      console.log(colors.green('✅ Weather cache cleared'));
    } catch (error) {
      console.error(colors.red('Error clearing cache:'), error.message);
    }
  });

program.parse();