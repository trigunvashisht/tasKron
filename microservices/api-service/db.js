const mongoose = require('mongoose');
const logger = console;

const MONGODB_URI = process.env.MONGODB_URI;

async function connectIfConfigured() {
  if (!MONGODB_URI) {
    logger.info('MONGODB_URI not provided; skipping DB connection');
    return null;
  }
  try {
    await mongoose.connect(MONGODB_URI);
    logger.info('api-service connected to MongoDB');
    // Ensure indexes for models are created
    // Require models so their indexes are registered
    require('./models/Task');
    await mongoose.connection.db.command({ ping: 1 });
    logger.info('Indexes registered (if defined in models)');
    return mongoose;
  } catch (err) {
    logger.error('Mongo connection error', err);
    throw err;
  }
}

module.exports = { connectIfConfigured };
