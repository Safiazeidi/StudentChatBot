const http = require('http');
const { app, sessionMiddleware } = require('./app');
const configureSocketIO = require('./config/socketio');


const server = http.createServer(app);


const io = configureSocketIO(server, sessionMiddleware);


const PORT =  5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Access at http://localhost:${PORT}`);
});


process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  server.close(() => {
    console.log('HTTP server closed');
    process.exit(0);
  });
});
