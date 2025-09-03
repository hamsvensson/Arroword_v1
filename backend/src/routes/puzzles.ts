import { Router, Request, Response } from 'express';
import { executeQuery } from '../config/database';

const router = Router();

// GET /api/puzzles - Get all puzzles
router.get('/', async (req: Request, res: Response) => {
  try {
    const puzzles = await executeQuery<any>(
      'SELECT id, title, description, grid_width, grid_height, difficulty, created_at, is_published FROM puzzles ORDER BY created_at DESC'
    );

    return res.json({
      success: true,
      data: puzzles,
      message: 'Puzzles retrieved successfully'
    });
  } catch (error) {
    console.error('Error fetching puzzles:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch puzzles'
    });
  }
});

// GET /api/puzzles/:id - Get puzzle by ID
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    console.log(`Fetching puzzle with ID: ${id}`);
    
    const puzzles = await executeQuery<any>(
      'SELECT * FROM puzzles WHERE id = ?',
      [id]
    );
    
    console.log(`Query result:`, puzzles);

    if (puzzles.length === 0) {
      console.log(`No puzzle found with ID: ${id}`);
      return res.status(404).json({
        success: false,
        error: 'Puzzle not found'
      });
    }

    // Parse the JSON data back to objects
    const puzzle = puzzles[0];
    console.log(`Parsing puzzle data for ID: ${id}`);
    console.log(`Raw grid_data type:`, typeof puzzle.grid_data);
    console.log(`Raw grid_data value:`, puzzle.grid_data);
    console.log(`Raw clues_data type:`, typeof puzzle.clues_data);
    console.log(`Raw clues_data value:`, puzzle.clues_data);
    
    try {
      // Check if the data is already parsed
      if (typeof puzzle.grid_data === 'string') {
        puzzle.grid_data = JSON.parse(puzzle.grid_data);
      }
      if (typeof puzzle.clues_data === 'string') {
        puzzle.clues_data = JSON.parse(puzzle.clues_data);
      }
      console.log(`Successfully parsed puzzle data for ID: ${id}`);
    } catch (parseError) {
      console.error(`Error parsing JSON for puzzle ${id}:`, parseError);
      return res.status(500).json({
        success: false,
        error: 'Failed to parse puzzle data'
      });
    }

    return res.json({
      success: true,
      data: puzzle,
      message: 'Puzzle retrieved successfully'
    });
  } catch (error) {
    console.error('Error fetching puzzle:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch puzzle'
    });
  }
});

// POST /api/puzzles - Create new puzzle
router.post('/', async (req: Request, res: Response) => {
  try {
    const puzzleData = req.body;
    
    // Validate required fields
    if (!puzzleData.title || !puzzleData.grid || !puzzleData.clues) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: title, grid, and clues are required'
      });
    }

    // For now, we'll create puzzles without user authentication
    // In a real app, you'd get the user ID from the authenticated session
    const createdBy = 1; // Default user ID for now

    // Prepare the puzzle data for database insertion
    const insertData = {
      title: puzzleData.title,
      description: puzzleData.description || '',
      grid_width: puzzleData.gridSize.rows,
      grid_height: puzzleData.gridSize.cols,
      grid_data: JSON.stringify(puzzleData.grid),
      clues_data: JSON.stringify(puzzleData.clues),
      difficulty: puzzleData.difficulty || 'medium',
      created_by: createdBy,
      is_published: false
    };

    // Insert the puzzle into the database
    const result = await executeQuery<any>(
      `INSERT INTO puzzles (
        title, description, grid_width, grid_height, 
        grid_data, clues_data, difficulty, created_by, is_published
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        insertData.title,
        insertData.description,
        insertData.grid_width,
        insertData.grid_height,
        insertData.grid_data,
        insertData.clues_data,
        insertData.difficulty,
        insertData.created_by,
        insertData.is_published
      ]
    );

    // Get the inserted puzzle ID
    const puzzleId = (result as any).insertId;

    // Fetch the complete saved puzzle
    const savedPuzzle = await executeQuery<any>(
      'SELECT * FROM puzzles WHERE id = ?',
      [puzzleId]
    );

    return res.status(201).json({
      success: true,
      data: savedPuzzle[0],
      message: 'Puzzle created successfully'
    });
  } catch (error) {
    console.error('Error creating puzzle:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to create puzzle'
    });
  }
});

// PUT /api/puzzles/:id - Update puzzle
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updateData = req.body;
    // TODO: Implement puzzle update logic
    return res.json({
      success: true,
      data: { id, ...updateData },
      message: `Puzzle ${id} update endpoint - to be implemented`
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: 'Failed to update puzzle'
    });
  }
});

// DELETE /api/puzzles/:id - Delete puzzle
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    // Check if puzzle exists
    const existingPuzzle = await executeQuery<any>(
      'SELECT id FROM puzzles WHERE id = ?',
      [id]
    );

    if (existingPuzzle.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Puzzle not found'
      });
    }

    // Delete the puzzle
    await executeQuery<any>(
      'DELETE FROM puzzles WHERE id = ?',
      [id]
    );

    return res.json({
      success: true,
      message: `Puzzle ${id} deleted successfully`
    });
  } catch (error) {
    console.error('Error deleting puzzle:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to delete puzzle'
    });
  }
});

export default router;
