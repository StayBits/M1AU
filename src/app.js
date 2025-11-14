const express = require('express');
const chatRoutes = require('./routes/chat');
const config = require('./config');

const app = express();

// Middleware
app.use(express.json());

// Routes
app.use('/chat', chatRoutes);

// Start server
app.listen(config.port, () => {
  console.log(`Microservicio corriendo en puerto ${config.port}`);
});

module.exports = app;
