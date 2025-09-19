const express = require('express');
const cors = require('cors');

const app = express();
const PORT = 3003;

// Simple CORS configuration
app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:3002', 'http://127.0.0.1:3000', 'http://127.0.0.1:3002'],
  credentials: true
}));

// Simple test endpoint
app.get('/test', (req, res) => {
  console.log('🧪 TEST ENDPOINT HIT!');
  res.json({ message: 'Backend is working!', timestamp: new Date().toISOString() });
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'Test server is running' });
});

// Word suggestions endpoint
app.get('/api/words/suggestions', (req, res) => {
  console.log('🔍 Word suggestions request:', req.query);
  const { pattern } = req.query;
  
  // Mock Swedish word suggestions for testing
  const mockSuggestions = [
    { word: 'TEST', length: 4, category: 'general', difficulty: 'easy', frequency_score: 100 },
    { word: 'TIST', length: 4, category: 'general', difficulty: 'medium', frequency_score: 80 },
    { word: 'TÅST', length: 4, category: 'general', difficulty: 'hard', frequency_score: 60 }
  ];
  
  res.json({
    suggestions: mockSuggestions,
    pattern: pattern,
    total: mockSuggestions.length,
    hasMore: false
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Test server running on port ${PORT}`);
  console.log(`🔗 Test: http://localhost:${PORT}/test`);
});
