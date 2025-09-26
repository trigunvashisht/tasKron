// Weather Service Module - handles weather API integration
const axios = require('axios');
const { logger } = require('../utils/logger');

class WeatherService {
  constructor() {
    this.apiKey = process.env.OPENWEATHER_API_KEY;
    this.baseUrl = process.env.WEATHER_API_BASE_URL || 'https://api.openweathermap.org/data/2.5';
    this.cache = new Map();
    this.cacheTimeout = parseInt(process.env.WEATHER_CACHE_TTL) || 600000; // 10 minutes default
  }

  validateApiKey() {
    if (!this.apiKey || this.apiKey === 'your_openweather_api_key_here') {
      throw new Error('OpenWeather API key is not configured. Please add OPENWEATHER_API_KEY to your .env file');
    }
  }

  getCacheKey(city, type = 'current') {
    return `${type}_${city.toLowerCase()}`;
  }

  isValidCache(cacheEntry) {
    return cacheEntry && (Date.now() - cacheEntry.timestamp) < this.cacheTimeout;
  }

  async makeApiRequest(url) {
    try {
      logger.debug(`Making weather API request: ${url}`);
      const response = await axios.get(url, {
        timeout: 10000,
        headers: {
          'User-Agent': 'Productivity-Hub/1.0'
        }
      });
      return response.data;
    } catch (error) {
      if (error.response) {
        const { status, data } = error.response;
        
        switch (status) {
          case 401:
            throw new Error('Invalid API key. Please check your OpenWeather API key configuration.');
          case 404:
            throw new Error(`City not found. Please check the spelling and try again.`);
          case 429:
            throw new Error('API rate limit exceeded. Please try again later.');
          default:
            throw new Error(`Weather service error: ${data.message || 'Unknown error'}`);
        }
      } else if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
        throw new Error('Unable to connect to weather service. Please check your internet connection.');
      } else if (error.code === 'ECONNABORTED') {
        throw new Error('Weather service request timed out. Please try again.');
      } else {
        throw new Error(`Network error: ${error.message}`);
      }
    }
  }

  formatWeatherData(data) {
    const {
      name,
      sys: { country },
      main: { temp, feels_like, humidity, pressure },
      weather: [{ main, description, icon }],
      wind: { speed, deg = 0 },
      visibility = 0,
      dt
    } = data;

    return {
      location: {
        city: name,
        country: country
      },
      current: {
        temperature: Math.round(temp),
        feelsLike: Math.round(feels_like),
        condition: main,
        description: description.charAt(0).toUpperCase() + description.slice(1),
        icon: icon,
        humidity: humidity,
        pressure: pressure,
        windSpeed: Math.round(speed * 3.6), // Convert m/s to km/h
        windDirection: this.getWindDirection(deg),
        visibility: Math.round(visibility / 1000), // Convert to km
        timestamp: new Date(dt * 1000).toISOString()
      }
    };
  }

  formatForecastData(data) {
    const { city, list } = data;

    const dailyForecast = list.reduce((acc, item) => {
      const date = new Date(item.dt * 1000).toDateString();
      
      if (!acc[date]) {
        acc[date] = {
          date: date,
          temps: [],
          conditions: [],
          humidity: [],
          pressure: [],
          windSpeed: []
        };
      }

      acc[date].temps.push(item.main.temp);
      acc[date].conditions.push({
        main: item.weather[0].main,
        description: item.weather[0].description,
        icon: item.weather[0].icon
      });
      acc[date].humidity.push(item.main.humidity);
      acc[date].pressure.push(item.main.pressure);
      acc[date].windSpeed.push(item.wind.speed);

      return acc;
    }, {});

    const forecast = Object.values(dailyForecast).slice(0, 5).map(day => {
      const temps = day.temps;
      const conditions = day.conditions;
      
      // Get most common condition for the day
      const conditionCounts = conditions.reduce((acc, condition) => {
        acc[condition.main] = (acc[condition.main] || 0) + 1;
        return acc;
      }, {});
      
      const dominantCondition = Object.keys(conditionCounts).reduce((a, b) => 
        conditionCounts[a] > conditionCounts[b] ? a : b
      );

      const dominantConditionData = conditions.find(c => c.main === dominantCondition);

      return {
        date: day.date,
        tempMin: Math.round(Math.min(...temps)),
        tempMax: Math.round(Math.max(...temps)),
        condition: dominantCondition,
        description: dominantConditionData.description.charAt(0).toUpperCase() + dominantConditionData.description.slice(1),
        icon: dominantConditionData.icon,
        humidity: Math.round(day.humidity.reduce((a, b) => a + b) / day.humidity.length),
        pressure: Math.round(day.pressure.reduce((a, b) => a + b) / day.pressure.length),
        windSpeed: Math.round((day.windSpeed.reduce((a, b) => a + b) / day.windSpeed.length) * 3.6)
      };
    });

    return {
      location: {
        city: city.name,
        country: city.country
      },
      forecast
    };
  }

  getWindDirection(degrees) {
    const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    const index = Math.round(degrees / 22.5) % 16;
    return directions[index];
  }

  async getWeatherByCity(city) {
    this.validateApiKey();
    
    if (!city || city.trim() === '') {
      throw new Error('City name is required');
    }

    const cacheKey = this.getCacheKey(city, 'current');
    const cachedData = this.cache.get(cacheKey);

    if (this.isValidCache(cachedData)) {
      logger.debug(`Returning cached weather data for ${city}`);
      return cachedData.data;
    }

    const url = `${this.baseUrl}/weather?q=${encodeURIComponent(city)}&appid=${this.apiKey}&units=metric`;
    const data = await this.makeApiRequest(url);
    const formattedData = this.formatWeatherData(data);

    // Cache the result
    this.cache.set(cacheKey, {
      data: formattedData,
      timestamp: Date.now()
    });

    logger.info(`Retrieved weather data for ${city}`);
    return formattedData;
  }

  async getForecastByCity(city) {
    this.validateApiKey();
    
    if (!city || city.trim() === '') {
      throw new Error('City name is required');
    }

    const cacheKey = this.getCacheKey(city, 'forecast');
    const cachedData = this.cache.get(cacheKey);

    if (this.isValidCache(cachedData)) {
      logger.debug(`Returning cached forecast data for ${city}`);
      return cachedData.data;
    }

    const url = `${this.baseUrl}/forecast?q=${encodeURIComponent(city)}&appid=${this.apiKey}&units=metric`;
    const data = await this.makeApiRequest(url);
    const formattedData = this.formatForecastData(data);

    // Cache the result
    this.cache.set(cacheKey, {
      data: formattedData,
      timestamp: Date.now()
    });

    logger.info(`Retrieved forecast data for ${city}`);
    return formattedData;
  }

  async getWeatherByCoordinates(lat, lon) {
    this.validateApiKey();
    
    if (!lat || !lon) {
      throw new Error('Latitude and longitude are required');
    }

    const cacheKey = this.getCacheKey(`${lat},${lon}`, 'current');
    const cachedData = this.cache.get(cacheKey);

    if (this.isValidCache(cachedData)) {
      logger.debug(`Returning cached weather data for coordinates ${lat},${lon}`);
      return cachedData.data;
    }

    const url = `${this.baseUrl}/weather?lat=${lat}&lon=${lon}&appid=${this.apiKey}&units=metric`;
    const data = await this.makeApiRequest(url);
    const formattedData = this.formatWeatherData(data);

    // Cache the result
    this.cache.set(cacheKey, {
      data: formattedData,
      timestamp: Date.now()
    });

    logger.info(`Retrieved weather data for coordinates ${lat},${lon}`);
    return formattedData;
  }

  clearCache() {
    this.cache.clear();
    logger.info('Weather cache cleared');
  }

  getCacheStats() {
    return {
      size: this.cache.size,
      timeout: this.cacheTimeout,
      entries: Array.from(this.cache.keys())
    };
  }
}

module.exports = WeatherService;