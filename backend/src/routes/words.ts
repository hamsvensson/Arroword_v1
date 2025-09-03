import express from 'express';
import { pool } from '../config/database';

const router = express.Router();

// GET /api/words/suggestions - Get word suggestions based on pattern
router.get('/suggestions', async (req, res) => {
  try {
    const { pattern, language = 'sv', limit = 20, offset = 0 } = req.query;
    
    if (!pattern) {
      return res.status(400).json({ error: 'Pattern parameter is required' });
    }
    
    // Parse the pattern (e.g., "?OR?E" -> length 5, O at pos 2, R at pos 3, E at pos 5)
    const patternInfo = parsePattern(pattern as string);
    
    if (!patternInfo) {
      return res.status(400).json({ error: 'Invalid pattern format' });
    }
    
    // Build the SQL query for pattern matching
    let sql = `
      SELECT word, length, category, difficulty, frequency_score
      FROM words 
      WHERE language = ? AND length = ?
    `;
    
    const params: any[] = [language, patternInfo.length];
    
    // Add constraints for fixed letters
    patternInfo.fixedLetters.forEach((letter, position) => {
      sql += ` AND SUBSTRING(word, ${position + 1}, 1) = ?`;
      params.push(letter);
    });
    
    // Add constraints for wildcard positions (ensure they're valid letters)
    patternInfo.wildcardPositions.forEach(position => {
      sql += ` AND SUBSTRING(word, ${position + 1}, 1) REGEXP '[A-ZÅÄÖ]'`;
    });
    
    // Order by frequency and limit results
    sql += ` ORDER BY frequency_score DESC, word ASC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit as string), parseInt(offset as string));
    
    const [rows] = await pool.execute(sql, params);
    
    res.json({
      suggestions: rows,
      pattern: patternInfo,
      total: rows.length,
      hasMore: rows.length === parseInt(limit as string)
    });
    
  } catch (error) {
    console.error('Error getting word suggestions:', error);
    res.status(500).json({ error: 'Failed to get word suggestions' });
  }
});

// GET /api/words/search - Search words by text
router.get('/search', async (req, res) => {
  try {
    const { q, language = 'sv', limit = 20, offset = 0 } = req.query;
    
    if (!q) {
      return res.status(400).json({ error: 'Search query is required' });
    }
    
    const sql = `
      SELECT word, length, category, difficulty, frequency_score
      FROM words 
      WHERE language = ? AND word LIKE ?
      ORDER BY frequency_score DESC, word ASC 
      LIMIT ? OFFSET ?
    `;
    
    const searchPattern = `%${q}%`;
    const params = [language, searchPattern, parseInt(limit as string), parseInt(offset as string)];
    
    const [rows] = await pool.execute(sql, params);
    
    res.json({
      results: rows,
      query: q,
      total: rows.length,
      hasMore: rows.length === parseInt(limit as string)
    });
    
  } catch (error) {
    console.error('Error searching words:', error);
    res.status(500).json({ error: 'Failed to search words' });
  }
});

// GET /api/words/stats - Get word database statistics
router.get('/stats', async (req, res) => {
  try {
    const [stats] = await pool.execute(`
      SELECT 
        COUNT(*) as total_words,
        MIN(length) as min_length,
        MAX(length) as max_length,
        ROUND(AVG(length), 1) as avg_length,
        COUNT(DISTINCT category) as categories,
        COUNT(DISTINCT difficulty) as difficulties,
        language
      FROM words 
      GROUP BY language
    `);
    
    res.json({ stats });
    
  } catch (error) {
    console.error('Error getting word stats:', error);
    res.status(500).json({ error: 'Failed to get word statistics' });
  }
});

// Helper function to parse word patterns
function parsePattern(pattern: string) {
  if (!pattern || pattern.length === 0) return null;
  
  const length = pattern.length;
  const fixedLetters = new Map<number, string>();
  const wildcardPositions: number[] = [];
  
  for (let i = 0; i < pattern.length; i++) {
    const char = pattern[i];
    if (char === '?') {
      wildcardPositions.push(i);
    } else if (/[A-ZÅÄÖ]/i.test(char)) {
      fixedLetters.set(i, char.toUpperCase());
    } else {
      // Invalid character in pattern
      return null;
    }
  }
  
  return {
    length,
    fixedLetters,
    wildcardPositions,
    pattern: pattern.toUpperCase()
  };
}

export default router;

