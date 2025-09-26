require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./src/models/user');

const testMongoDB = async () => {
  try {
    console.log('🧪 Testing MongoDB connection...');
    
    // Direct MongoDB connection (since database.js was deleted)
    const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/productivityhub';
    await mongoose.connect(MONGODB_URI);
    console.log('✅ MongoDB Connected');
    
    // Test creating a user
    const testUser = new User({
      username: 'testuser123',
      email: 'test@example.com',
      password: 'password123',
      profile: {
        firstName: 'Test',
        lastName: 'User'
      }
    });
    
    await testUser.save();
    console.log('✅ User created successfully:', testUser.username);
    
    // Test finding the user
    const foundUser = await User.findOne({ username: 'testuser123' });
    console.log('✅ User found:', foundUser.email);
    
    // Clean up - delete test user
    await User.deleteOne({ username: 'testuser123' });
    console.log('✅ Test user cleaned up');
    
    console.log('🎉 MongoDB setup is working perfectly!');
    process.exit(0);
    
  } catch (error) {
    console.error('❌ MongoDB test failed:', error.message);
    process.exit(1);
  }
};

testMongoDB();