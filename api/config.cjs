const express = require('express');
const fs = require('fs').promises;
const path = require('path');

const router = express.Router();

// Save configuration to JSON file
router.post('/save-config', async (req, res) => {
  try {
    const config = req.body;
    const configPath = path.join(__dirname, '../ai-engine-config.json');
    
    // Validate configuration
    if (!config.version || !config.aiProviders || !config.globalSettings) {
      return res.status(400).json({ 
        error: 'Invalid configuration format',
        message: 'Missing required fields'
      });
    }
    
    // Update timestamp and user
    config.lastUpdated = new Date().toISOString();
    config.updatedBy = config.updatedBy || 'admin';
    
    // Write to JSON file
    await fs.writeFile(configPath, JSON.stringify(config, null, 2));
    
    console.log('Configuration saved to ai-engine-config.json');
    
    res.json({ 
      success: true, 
      message: 'Configuration saved successfully',
      timestamp: config.lastUpdated
    });
    
  } catch (error) {
    console.error('Error saving configuration:', error);
    res.status(500).json({ 
      error: 'Failed to save configuration',
      message: error.message
    });
  }
});

// Get configuration from JSON file
router.get('/get-config', async (req, res) => {
  try {
    const configPath = path.join(__dirname, '../ai-engine-config.json');
    const configData = await fs.readFile(configPath, 'utf-8');
    const config = JSON.parse(configData);
    
    res.json(config);
    
  } catch (error) {
    console.error('Error loading configuration:', error);
    res.status(500).json({ 
      error: 'Failed to load configuration',
      message: error.message
    });
  }
});

module.exports = router;
