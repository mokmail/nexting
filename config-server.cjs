const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Configuration API routes
app.use('/api/config', require('./api/config.cjs'));

// Combined search and index API routes
app.use('/api', require('./api/search.cjs'));

// Serve static files (for serving the JSON config)
app.use(express.static('.'));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Configuration server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});
