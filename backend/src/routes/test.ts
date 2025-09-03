import { Router, Request, Response } from 'express';
import { executeQuery } from '../config/database';

const router = Router();

// GET /api/test/db - Test database connection
router.get('/db', async (req: Request, res: Response) => {
  try {
    // Test a simple query
    const result = await executeQuery('SELECT 1 as test, NOW() as timestamp');
    
    res.json({
      success: true,
      message: 'Database connection test successful',
      data: result,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Database connection test failed',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// GET /api/test/tables - List all tables
router.get('/tables', async (req: Request, res: Response) => {
  try {
    const tables = await executeQuery('SHOW TABLES');
    
    res.json({
      success: true,
      message: 'Tables retrieved successfully',
      data: tables,
      count: Array.isArray(tables) ? tables.length : 0
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve tables',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// GET /api/test/categories - Test puzzle categories
router.get('/categories', async (req: Request, res: Response) => {
  try {
    const categories = await executeQuery('SELECT * FROM puzzle_categories');
    
    res.json({
      success: true,
      message: 'Categories retrieved successfully',
      data: categories,
      count: Array.isArray(categories) ? categories.length : 0
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve categories',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;

