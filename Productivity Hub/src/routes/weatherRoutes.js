// Weather utility routes
const express = require('express');
const router = express.Router();
const WeatherService = require('../modules/WeatherService');

const weatherService = new WeatherService();

// Web routes for weather
router.get('/', (req, res) => {
  res.render('weather/index', { 
    title: 'Weather Information',
    weather: null,
    error: null,
    searchedCity: null
  });
});

router.post('/search', async (req, res, next) => {
  try {
    const { city } = req.body;
    
    if (!city || city.trim() === '') {
      throw new Error('City name is required');
    }

    const weather = await weatherService.getWeatherByCity(city.trim());
    
    res.render('weather/index', {
      title: 'Weather Information',
      weather,
      error: null,
      searchedCity: city.trim()
    });
  } catch (error) {
    res.render('weather/index', {
      title: 'Weather Information',
      weather: null,
      error: error.message,
      searchedCity: req.body.city
    });
  }
});

router.get('/forecast/:city', async (req, res, next) => {
  try {
    const forecast = await weatherService.getForecastByCity(req.params.city);
    
    res.render('weather/forecast', {
      title: `5-Day Forecast for ${req.params.city}`,
      forecast,
      city: req.params.city
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;