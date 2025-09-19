import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';

// Import database configuration
import { initializeDatabase } from './config/database';

// Import routes
import puzzleRoutes from './routes/puzzles';
import userRoutes from './routes/users';
import authRoutes from './routes/auth';
import testRoutes from './routes/test';
import wordRoutes from './routes/words';

// Import middleware
import { errorHandler } from './middleware/errorHandler';
import { notFound } from './middleware/notFound';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(helmet());
app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:3002', 'http://127.0.0.1:3000', 'http://127.0.0.1:3002'],
  credentials: true
}));
app.use(morgan('combined'));

// Custom request logger for debugging
app.use((req, res, next) => {
  console.log(`\n🌐 === INCOMING REQUEST ===`);
  console.log(`📥 Method: ${req.method}`);
  console.log(`📥 URL: ${req.url}`);
  console.log(`📥 Headers:`, req.headers);
  console.log(`📥 Query:`, req.query);
  console.log(`🌐 === END REQUEST ===\n`);
  next();
});

// Add a simple test endpoint
app.get('/test', (req, res) => {
  console.log('🧪 TEST ENDPOINT HIT!');
  res.json({ message: 'Backend is working!', timestamp: new Date().toISOString() });
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api/puzzles', puzzleRoutes);
app.use('/api/users', userRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/test', testRoutes);
app.use('/api/words', wordRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'OK', 
    message: 'Arroword API is running',
    timestamp: new Date().toISOString()
  });
});

// Error handling middleware
app.use(notFound);
app.use(errorHandler);

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Arroword API server running on port ${PORT}`);
  console.log(`📱 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔗 Health check: http://localhost:${PORT}/health`);
  
  // Initialize database connection asynchronously (non-blocking)
  initializeDatabase().catch((error) => {
    console.error('Failed to initialize database:', error);
    console.log('Server will continue running but database features may not work');
  });
});

export default app;
