const mongoose = require('mongoose');


const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://safia:safia1234@chatbot.jjhrl.mongodb.net/?retryWrites=true&w=majority&appName=ChatBot';


const connectDB = async () => {
  try {
    await mongoose.connect(MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });
    console.log('MongoDB connected successfully');
  } catch (error) {
    console.error('MongoDB connection error:', error.message);
  
    process.exit(1);
  }
};

module.exports = connectDB;
