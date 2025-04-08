const express = require('express');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const path = require('path');
const connectDB = require('./config/database');

// Create Express app
const app = express();

// Connect to MongoDB
connectDB();

// Define MongoDB store for sessions
const sessionStore = MongoStore.create({
  mongoUrl: process.env.MONGODB_URI || 'mongodb+srv://safia:safia1234@chatbot.jjhrl.mongodb.net/?retryWrites=true&w=majority&appName=ChatBot',
  collectionName: 'sessions'
});

// Session configuration
const sessionMiddleware = session({
  secret: process.env.SESSION_SECRET || 'student-chat-secret-key',
  resave: false,
  saveUninitialized: false,
  store: sessionStore,
  cookie: { 
    secure: process.env.NODE_ENV === 'production',
    maxAge: 1000 * 60 * 60 * 24 // 1 day
  }
});

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(sessionMiddleware);


app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));


app.use('/auth', require('./routes/authRoutes'));
app.use('/api/rooms', require('./routes/roomRoutes'));
app.use('/api/messages', require('./routes/messageRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));

app.get('/', require('./middleware/auth'), require('./controllers/roomController').renderIndex);
app.get('/admin', [require('./middleware/auth'), require('./middleware/admin')], require('./controllers/adminController').renderAdminPanel);

app.get('/', (req, res) => {
  if (!req.session.userId) {
    return res.redirect('/auth/login');
  }
  res.redirect('/chat');
});


app.use((req, res) => {
  res.status(404).render('error', { error: 'Page not found' });
});


app.use((err, req, res, next) => {
  console.error(err.stack);
  

  if (req.path.startsWith('/api/')) {
    return res.status(500).json({ error: 'Internal server error' });
  }
  

  res.status(500).render('error', { error: 'Something went wrong' });
});

module.exports = { app, sessionMiddleware };
