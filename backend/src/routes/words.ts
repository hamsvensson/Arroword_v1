import express from 'express';
import { getPool } from '../config/database';

const router = express.Router();

// Test endpoint to verify database connection
router.get('/test', async (req, res) => {
  try {
    const pool = getPool();
    const [rows] = await pool.query('SELECT COUNT(*) as count FROM words');
    return res.json({ success: true, wordCount: (rows as any)[0].count });
  } catch (error) {
    console.error('Test error:', error);
    return res.status(500).json({ error: 'Database test failed' });
  }
});

// GET /api/words/suggestions - Get word suggestions based on pattern
router.get('/suggestions', async (req, res) => {
  console.log('\n🔍 === WORD SUGGESTIONS API CALL ===');
  console.log('📥 Request received at:', new Date().toISOString());
  console.log('📥 Query params:', req.query);
  
  try {
    const { pattern, language = 'sv', limit = 20, offset = 0 } = req.query;
    
    console.log('📋 Parsed parameters:', { pattern, language, limit, offset });
    
    if (!pattern) {
      console.log('❌ Missing pattern parameter');
      return res.status(400).json({ error: 'Pattern parameter is required' });
    }
    
    const patternStr = pattern as string;
    console.log('🔤 Pattern string:', patternStr);
    console.log('📏 Pattern length:', patternStr.length);
    
    // Parse the pattern to understand what we're looking for
    const patternInfo = parsePattern(patternStr);
    console.log('🔍 Parsed pattern info:', patternInfo);
    
    if (!patternInfo) {
      console.log('❌ Invalid pattern format');
      return res.status(400).json({ error: 'Invalid pattern format' });
    }
    
    console.log('🔍 Pattern analysis:');
    console.log('  - Length:', patternInfo.length);
    console.log('  - Fixed letters:', Object.fromEntries(patternInfo.fixedLetters));
    console.log('  - Wildcard positions:', patternInfo.wildcardPositions);
    
    // Build the SQL query with pattern matching
    let sql = `
      SELECT word, length, category, difficulty, frequency_score
      FROM words 
      WHERE language = ? AND length = ?
    `;
    
    const params: any[] = [language, patternInfo.length];
    
    // Add constraints for fixed letters
    for (const [position, letter] of patternInfo.fixedLetters) {
      sql += ` AND SUBSTRING(word, ${position + 1}, 1) = ?`;
      params.push(letter);
      console.log(`  - Adding constraint: position ${position + 1} = '${letter}'`);
    }
    
    sql += ` ORDER BY frequency_score DESC, word ASC LIMIT ? OFFSET ?`;
    params.push(Number(limit), Number(offset));
    
    console.log('🗄️  Final SQL query:', sql);
    console.log('🗄️  SQL parameters:', params);
    
    const pool = getPool();
    console.log('🔌 Database pool obtained, executing query...');
    
    const [rows] = await pool.query(sql, params);
    console.log('✅ Database query executed successfully');
    console.log('📊 Raw database result:', rows);
    
    const suggestions = rows as any[];
    console.log('📝 Processed suggestions:', suggestions);
    console.log('📊 Number of suggestions found:', suggestions.length);
    
    const response = {
      suggestions: suggestions,
      pattern: pattern,
      total: suggestions.length,
      hasMore: suggestions.length === parseInt(limit as string)
    };
    
    console.log('📤 Sending response:', response);
    console.log('🔍 === END WORD SUGGESTIONS API CALL ===\n');
    
    return res.json(response);
    
  } catch (error) {
    console.error('❌ Error getting word suggestions:', error);
    console.error('❌ Error stack:', error instanceof Error ? error.stack : 'No stack trace');
    console.log('🔍 === END WORD SUGGESTIONS API CALL (ERROR) ===\n');
    return res.status(500).json({ error: 'Failed to get word suggestions' });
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
    
    const pool = getPool();
    const [rows] = await pool.query(sql, params);
    
    const results = rows as any[];
    
    return res.json({
      results: results,
      query: q,
      total: results.length,
      hasMore: results.length === parseInt(limit as string)
    });
    
  } catch (error) {
    console.error('Error searching words:', error);
    return res.status(500).json({ error: 'Failed to search words' });
  }
});

// GET /api/words/stats - Get word database statistics
router.get('/stats', async (req, res) => {
  try {
    const pool = getPool();
    const [stats] = await pool.query(`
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

// GET /api/words/validate - Validate if a word exists in the database
router.get('/validate', async (req, res) => {
  console.log('\n✅ === WORD VALIDATION API CALL ===');
  console.log('📥 Request received at:', new Date().toISOString());
  console.log('📥 Query params:', req.query);
  
  try {
    const { word, language = 'sv' } = req.query;
    
    console.log('📋 Parsed parameters:', { word, language });
    
    if (!word) {
      console.log('❌ Missing word parameter');
      return res.status(400).json({ error: 'Word parameter is required' });
    }
    
    const wordStr = word as string;
    console.log('🔤 Word to validate:', wordStr);
    console.log('📏 Word length:', wordStr.length);
    
    if (wordStr.length < 2) {
      console.log('❌ Word too short for validation');
      return res.json({ 
        valid: false, 
        word: wordStr, 
        reason: 'Word too short (minimum 2 characters)' 
      });
    }
    
    // Check if word exists in database
    const sql = `
      SELECT word, length, category, difficulty, frequency_score
      FROM words 
      WHERE language = ? AND word = ?
      LIMIT 1
    `;
    
    const params = [language, wordStr.toUpperCase()];
    
    console.log('🗄️  SQL query:', sql);
    console.log('🗄️  SQL parameters:', params);
    
    const pool = getPool();
    console.log('🔌 Database pool obtained, executing query...');
    
    const [rows] = await pool.query(sql, params);
    console.log('✅ Database query executed successfully');
    console.log('📊 Raw database result:', rows);
    
    const results = rows as any[];
    const isValid = results.length > 0;
    
    console.log('📝 Validation result:', { valid: isValid, word: wordStr });
    console.log('✅ === END WORD VALIDATION API CALL ===\n');
    
    return res.json({
      valid: isValid,
      word: wordStr,
      wordData: isValid ? results[0] : null,
      reason: isValid ? 'Word found in database' : 'Word not found in database'
    });
    
  } catch (error) {
    console.error('❌ Error validating word:', error);
    console.error('❌ Error stack:', error instanceof Error ? error.stack : 'No stack trace');
    console.log('✅ === END WORD VALIDATION API CALL (ERROR) ===\n');
    return res.status(500).json({ error: 'Failed to validate word' });
  }
});

// GET /api/words/test - Test endpoint for debugging
router.get('/test', async (req, res) => {
  try {
    const pool = getPool();
    const [rows] = await pool.query('SELECT word FROM words WHERE length = 4 LIMIT 5');
    return res.json({ test: 'success', words: rows });
  } catch (error) {
    console.error('Test error:', error);
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
  }
});

export default router;

