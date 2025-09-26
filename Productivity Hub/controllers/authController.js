const bcrypt = require('bcryptjs');
const winston = require('winston');
const User = require('../src/models/user');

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

const authController = {
  
  getRegister: (req, res) => {
    if (req.session && req.session.userId) {
      return res.redirect('/tasks');
    }
    
    try {
      res.render('auth/register', {
        title: 'Register',
        appName: res.locals.appName,
        message: null,
        error: null
      });
    } catch (error) {
      console.error('Register route error:', error);
      res.status(500).send('Error loading registration page');
    }
  },

  
  postRegister: async (req, res) => {
    try {
      const { username, email, password, confirmPassword, firstName, lastName } = req.body;
      
    
      if (!username || !email || !password) {
        return res.render('auth/register', {
          title: 'Register',
          appName: res.locals.appName,
          error: 'Username, email, and password are required',
          message: null
        });
      }
      
      if (password !== confirmPassword) {
        return res.render('auth/register', {
          title: 'Register',
          appName: res.locals.appName,
          error: 'Passwords do not match',
          message: null
        });
      }
      
      if (password.length < 6) {
        return res.render('auth/register', {
          title: 'Register',
          appName: res.locals.appName,
          error: 'Password must be at least 6 characters long',
          message: null
        });
      }
      
      
      const existingUser = await User.findOne({
        $or: [{ email: email.toLowerCase() }, { username: username.toLowerCase() }]
      });
      
      if (existingUser) {
        return res.render('auth/register', {
          title: 'Register',
          appName: res.locals.appName,
          error: 'User with this email or username already exists',
          message: null
        });
      }
      
     
      const hashedPassword = await bcrypt.hash(password, 12);
      
      const user = new User({
        username: username.toLowerCase().trim(),
        email: email.toLowerCase().trim(),
        password: hashedPassword,
        firstName: firstName?.trim(),
        lastName: lastName?.trim()
      });
      
      await user.save();
      
     
      req.session.userId = user._id;
      req.session.username = user.username;
      req.session.email = user.email;
      
      logger.info(`New user registered: ${user.email}`);
      res.redirect('/tasks');
      
    } catch (error) {
      console.error('Registration error:', error);
      logger.error('Registration failed:', error);
      res.render('auth/register', {
        title: 'Register',
        appName: res.locals.appName,
        error: 'Registration failed. Please try again.',
        message: null
      });
    }
  },

  
  getLogin: (req, res) => {
    if (req.session && req.session.userId) {
      return res.redirect('/tasks');
    }
    
    try {
      res.render('auth/login', {
        title: 'Login',
        appName: res.locals.appName,
        message: null,
        error: null
      });
    } catch (error) {
      console.error('Login route error:', error);
      res.status(500).send('Error loading login page');
    }
  },

 
  postLogin: async (req, res) => {
    try {
      const { email, password } = req.body;
      
      if (!email || !password) {
        return res.render('auth/login', {
          title: 'Login',
          appName: res.locals.appName,
          error: 'Email and password are required',
          message: null
        });
      }
      
      
      const user = await User.findOne({
        $or: [
          { email: email.toLowerCase() },
          { username: email.toLowerCase() }
        ]
      });
      
      if (!user || !await bcrypt.compare(password, user.password)) {
        return res.render('auth/login', {
          title: 'Login',
          appName: res.locals.appName,
          error: 'Invalid credentials',
          message: null
        });
      }
      
      
      user.lastLogin = new Date();
      await user.save();
      
      
      req.session.userId = user._id;
      req.session.username = user.username;
      req.session.email = user.email;
      
      logger.info(`User logged in: ${user.email}`);
      res.redirect('/tasks');
      
    } catch (error) {
      console.error('Login error:', error);
      logger.error('Login failed:', error);
      res.render('auth/login', {
        title: 'Login',
        appName: res.locals.appName,
        error: 'Login failed. Please try again.',
        message: null
      });
    }
  },

  
  logout: (req, res) => {
    const userEmail = req.session?.email;
    req.session.destroy((err) => {
      if (err) {
        console.error('Logout error:', err);
        return res.redirect('/');
      }
      logger.info(`User logged out: ${userEmail}`);
      res.redirect('/');
    });
  }
};

module.exports = authController;