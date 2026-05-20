require('dotenv').config();
const mongoose = require('mongoose');
const path = require('path');
const logger = require('../logger');

const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) {
  console.error('MONGODB_URI is not set. Aborting.');
  process.exit(1);
}

async function run() {
  try {
    await mongoose.connect(MONGODB_URI);
    logger.info('Connected to MongoDB for index sync');
    // Ensure models are loaded so indexes are registered
    const Task = require('../models/Task');
    await Task.syncIndexes();
    logger.info('Task indexes synced');
    process.exit(0);
  } catch (err) {
    logger.error({ err: err.message }, 'Index sync failed');
    process.exit(1);
  }
}

run();
