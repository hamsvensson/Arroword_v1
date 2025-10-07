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

// GET /api/words/validate - Validate if a word exists in the database or can be extended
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
    
    const pool = getPool();
    const upperWord = wordStr.toUpperCase();
    
    // First, check if the complete word exists in database
    const completeWordSql = `
      SELECT word, length, category, difficulty, frequency_score
      FROM words 
      WHERE language = ? AND word = ?
      LIMIT 1
    `;
    
    console.log('🗄️  Checking complete word:', upperWord);
    const [completeRows] = await pool.query(completeWordSql, [language, upperWord]);
    const completeResults = completeRows as any[];
    
    if (completeResults.length > 0) {
      console.log('✅ Complete word found in database');
      return res.json({
        valid: true,
        word: wordStr,
        wordData: completeResults[0],
        reason: 'Word found in database',
        extendable: false
      });
    }
    
    // If not a complete word, check if it can be extended into valid words
    console.log('🔍 Complete word not found, checking if extendable...');
    
    const extendableSql = `
      SELECT COUNT(*) as count
      FROM words 
      WHERE language = ? AND word LIKE ? AND length >= ?
    `;
    
    const likePattern = upperWord + '%';
    const extendableParams = [language, likePattern, upperWord.length];
    
    console.log('🗄️  Extendable SQL query:', extendableSql);
    console.log('🗄️  Extendable parameters:', extendableParams);
    
    const [extendableRows] = await pool.query(extendableSql, extendableParams);
    const extendableResults = extendableRows as any[];
    const extendableCount = extendableResults[0].count;
    
    console.log('📊 Extendable count:', extendableCount);
    
    if (extendableCount > 0) {
      console.log('⚠️  Word can be extended into valid words');
      return res.json({
        valid: 'extendable',
        word: wordStr,
        wordData: null,
        reason: `Can be extended into ${extendableCount} valid word(s)`,
        extendable: true,
        extendableCount: extendableCount
      });
    }
    
    // Word is neither complete nor extendable
    console.log('❌ Word is not complete and cannot be extended');
    return res.json({
      valid: false,
      word: wordStr,
      wordData: null,
      reason: 'Word not found and cannot be extended into valid words',
      extendable: false
    });
    
  } catch (error) {
    console.error('❌ Error validating word:', error);
    console.error('❌ Error stack:', error instanceof Error ? error.stack : 'No stack trace');
    console.log('✅ === END WORD VALIDATION API CALL (ERROR) ===\n');
    return res.status(500).json({ error: 'Failed to validate word' });
  }
});

// GET /api/words/suggestions/contextual - Get bi-directional constraint-aware word suggestions
router.post('/suggestions/contextual', async (req, res) => {
  console.log('\n🔍 === CONTEXTUAL WORD SUGGESTIONS API CALL ===');
  console.log('📥 Request received at:', new Date().toISOString());
  console.log('📥 Request body:', JSON.stringify(req.body, null, 2));
  
  try {
    const { 
      grid, 
      targetPosition, 
      direction, 
      language = 'sv', 
      limit = 20,
      selectedCells 
    } = req.body;
    
    console.log('📋 Parsed parameters:', { 
      targetPosition, 
      direction, 
      language, 
      limit,
      gridSize: grid ? `${grid.length}x${grid[0]?.length}` : 'none'
    });
    
    if (!grid || !targetPosition || !direction) {
      console.log('❌ Missing required parameters');
      return res.status(400).json({ 
        error: 'Missing required parameters: grid, targetPosition, direction' 
      });
    }
    
    // Generate pattern for the target word
    let targetPattern;
    let constraints: Array<{
      position: {row: number, col: number},
      direction: 'horizontal' | 'vertical',
      pattern: string,
      existingLetters: string[],
      canExtend: boolean
    }> = [];
    
    if (selectedCells && selectedCells.length > 0) {
      // Use selected cells to create pattern - skip constraint analysis for manual selection
      console.log('🎯 Using selected cells for pattern generation');
      const sortedCells = [...selectedCells].sort((a, b) => {
        if (a.row !== b.row) return a.row - b.row;
        return a.col - b.col;
      });
      
      const pattern = sortedCells.map(pos => {
        const cell = grid[pos.row][pos.col];
        return cell.value || '?';
      }).join('');
      
      targetPattern = {
        pattern: pattern,
        positions: sortedCells,
        length: pattern.length
      };
      
      console.log('🎯 Generated pattern from selected cells:', targetPattern);
      console.log('🎯 Will perform intersecting word validation for manual cell selection');
    } else {
      // Use automatic pattern detection with constraint analysis
      constraints = analyzeGridConstraints(grid, targetPosition, direction);
      console.log('🔍 Grid constraints analysis:', constraints);
      
      targetPattern = generateTargetPattern(grid, targetPosition, direction);
      console.log('🎯 Target pattern:', targetPattern);
      console.log('🎯 Target pattern details:', {
        pattern: targetPattern.pattern,
        length: targetPattern.length,
        positions: targetPattern.positions
      });
    }
    
    if (!targetPattern) {
      console.log('❌ Could not generate target pattern');
      return res.status(400).json({ error: 'Could not generate target pattern' });
    }
    
  // Find suggestions that satisfy all constraints (or just pattern if manual selection)
  const suggestions = await findConstrainedSuggestions(
    targetPattern, 
    constraints, 
    language, 
    limit,
    grid,
    selectedCells
  );
    
    console.log('📊 Found suggestions:', suggestions.length);
    console.log('🔍 === END CONTEXTUAL WORD SUGGESTIONS API CALL ===\n');
    
    return res.json({
      suggestions,
      targetPattern,
      constraints,
      total: suggestions.length,
      hasMore: suggestions.length === limit
    });
    
  } catch (error) {
    console.error('❌ Error getting contextual suggestions:', error);
    console.error('❌ Error stack:', error instanceof Error ? error.stack : 'No stack trace');
    console.log('🔍 === END CONTEXTUAL WORD SUGGESTIONS API CALL (ERROR) ===\n');
    return res.status(500).json({ error: 'Failed to get contextual suggestions' });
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

// Helper function to analyze grid constraints
function analyzeGridConstraints(grid: any[][], targetPosition: {row: number, col: number}, direction: 'horizontal' | 'vertical') {
  console.log('\n🔍 === ANALYZING GRID CONSTRAINTS ===');
  console.log('📍 Target position:', targetPosition);
  console.log('📐 Direction:', direction);
  
  const constraints: Array<{
    position: {row: number, col: number},
    direction: 'horizontal' | 'vertical',
    pattern: string,
    existingLetters: string[],
    canExtend: boolean
  }> = [];
  
  // Find the target word positions
  const targetPositions = getWordPositions(grid, targetPosition, direction);
  console.log('🎯 Target word positions:', targetPositions);
  
  // For each position in the target word, check crossing constraints
  for (let i = 0; i < targetPositions.length; i++) {
    const pos = targetPositions[i];
    const crossingDirection = direction === 'horizontal' ? 'vertical' : 'horizontal';
    
    // Get the crossing word pattern at this position
    const crossingPattern = getWordPattern(grid, pos, crossingDirection);
    console.log(`🔍 Crossing pattern at position ${i} (${pos.row},${pos.col}):`, crossingPattern);
    
    if (crossingPattern && crossingPattern.length > 1) {
      constraints.push({
        position: pos,
        direction: crossingDirection,
        pattern: crossingPattern.pattern,
        existingLetters: crossingPattern.existingLetters,
        canExtend: crossingPattern.canExtend
      });
    }
  }
  
  console.log('📊 Total constraints found:', constraints.length);
  console.log('🔍 === END ANALYZING GRID CONSTRAINTS ===\n');
  
  return constraints;
}

// Helper function to get word positions for a given direction
function getWordPositions(grid: any[][], startPos: {row: number, col: number}, direction: 'horizontal' | 'vertical') {
  const positions: {row: number, col: number}[] = [];
  
  if (direction === 'horizontal') {
    // Find start of horizontal word
    let col = startPos.col;
    while (col > 0 && grid[startPos.row] && grid[startPos.row][col - 1] && grid[startPos.row][col - 1].type === 'letter') {
      col--;
    }
    
    // Collect all letter cells going right
    while (col < grid[startPos.row].length && grid[startPos.row] && grid[startPos.row][col] && grid[startPos.row][col].type === 'letter') {
      positions.push({ row: startPos.row, col });
      col++;
    }
  } else {
    // Find start of vertical word
    let row = startPos.row;
    while (row > 0 && grid[row - 1] && grid[row - 1][startPos.col] && grid[row - 1][startPos.col].type === 'letter') {
      row--;
    }
    
    // Collect all letter cells going down
    while (row < grid.length && grid[row] && grid[row][startPos.col] && grid[row][startPos.col].type === 'letter') {
      positions.push({ row, col: startPos.col });
      row++;
    }
  }
  
  return positions;
}

// Helper function to get word pattern at a position
function getWordPattern(grid: any[][], pos: {row: number, col: number}, direction: 'horizontal' | 'vertical') {
  const pattern: string[] = [];
  const existingLetters: string[] = [];
  let canExtend = false;
  
  if (direction === 'horizontal') {
    // Find start of horizontal word
    let col = pos.col;
    while (col > 0 && grid[pos.row] && grid[pos.row][col - 1] && grid[pos.row][col - 1].type === 'letter') {
      col--;
    }
    
    // Build pattern going right
    while (col < grid[pos.row].length && grid[pos.row] && grid[pos.row][col] && grid[pos.row][col].type === 'letter') {
      const cell = grid[pos.row][col];
      const letter = cell.value || '?';
      pattern.push(letter);
      if (letter !== '?') {
        existingLetters.push(letter);
      }
      col++;
    }
    
    // Check if we can extend further
    canExtend = col < grid[pos.row].length && grid[pos.row] && grid[pos.row][col] && grid[pos.row][col].type === 'letter';
  } else {
    // Find start of vertical word
    let row = pos.row;
    while (row > 0 && grid[row - 1] && grid[row - 1][pos.col] && grid[row - 1][pos.col].type === 'letter') {
      row--;
    }
    
    // Build pattern going down
    while (row < grid.length && grid[row] && grid[row][pos.col] && grid[row][pos.col].type === 'letter') {
      const cell = grid[row][pos.col];
      const letter = cell.value || '?';
      pattern.push(letter);
      if (letter !== '?') {
        existingLetters.push(letter);
      }
      row++;
    }
    
    // Check if we can extend further
    canExtend = row < grid.length && grid[row] && grid[row][pos.col] && grid[row][pos.col].type === 'letter';
  }
  
  return {
    pattern: pattern.join(''),
    existingLetters,
    canExtend,
    length: pattern.length
  };
}

// Helper function to generate target pattern (similar to frontend detectWordPattern)
function generateTargetPattern(grid: any[][], targetPosition: {row: number, col: number}, direction: 'horizontal' | 'vertical') {
  console.log(`\n🔍 === GENERATING TARGET PATTERN ===`);
  console.log(`📍 Target position:`, targetPosition);
  console.log(`📐 Direction:`, direction);
  
  const pattern: string[] = [];
  const positions: {row: number, col: number}[] = [];
  
  if (direction === 'horizontal') {
    // Find the start of the word (go left until we hit a boundary or non-letter cell)
    let currentCol = targetPosition.col;
    console.log(`🔍 Starting from column ${currentCol}, going left...`);
    
    while (currentCol > 0 && grid[targetPosition.row] && grid[targetPosition.row][currentCol - 1] && grid[targetPosition.row][currentCol - 1].type === 'letter') {
      currentCol--;
      console.log(`  ← Moved to column ${currentCol}`);
    }
    
    console.log(`🎯 Found word start at column ${currentCol}`);
    
    // Build pattern going right, but stop at the first non-letter cell
    while (currentCol < grid[targetPosition.row].length && grid[targetPosition.row] && grid[targetPosition.row][currentCol] && grid[targetPosition.row][currentCol].type === 'letter') {
      const cell = grid[targetPosition.row][currentCol];
      const letter = cell.value || '?';
      pattern.push(letter);
      positions.push({ row: targetPosition.row, col: currentCol });
      console.log(`  → Column ${currentCol}: "${letter}" (type: ${cell.type})`);
      currentCol++;
    }
  } else {
    // Find the start of the word (go up until we hit a boundary or non-letter cell)
    let currentRow = targetPosition.row;
    console.log(`🔍 Starting from row ${currentRow}, going up...`);
    
    while (currentRow > 0 && grid[currentRow - 1] && grid[currentRow - 1][targetPosition.col] && grid[currentRow - 1][targetPosition.col].type === 'letter') {
      currentRow--;
      console.log(`  ↑ Moved to row ${currentRow}`);
    }
    
    console.log(`🎯 Found word start at row ${currentRow}`);
    
    // Build pattern going down
    while (currentRow < grid.length && grid[currentRow] && grid[currentRow][targetPosition.col] && grid[currentRow][targetPosition.col].type === 'letter') {
      const cell = grid[currentRow][targetPosition.col];
      const letter = cell.value || '?';
      pattern.push(letter);
      positions.push({ row: currentRow, col: targetPosition.col });
      console.log(`  ↓ Row ${currentRow}: "${letter}" (type: ${cell.type})`);
      currentRow++;
    }
  }
  
  const result = {
    pattern: pattern.join(''),
    positions,
    length: pattern.length
  };
  
  console.log(`📊 Generated pattern:`, result);
  console.log(`🔍 === END GENERATING TARGET PATTERN ===\n`);
  
  return result;
}

// Helper function to find suggestions that satisfy all constraints
async function findConstrainedSuggestions(
  targetPattern: {pattern: string, positions: any[], length: number},
  constraints: any[],
  language: string,
  limit: number,
  grid: any[][],
  selectedCells?: any[]
) {
  console.log('\n🔍 === FINDING CONSTRAINED SUGGESTIONS ===');
  console.log('🎯 Target pattern:', targetPattern);
  console.log('📊 Constraints:', constraints.length);
  
  const pool = getPool();
  
  // First, get all words matching the target pattern
  const patternInfo = parsePattern(targetPattern.pattern);
  console.log('🔍 Pattern parsing result:', patternInfo);
  if (!patternInfo) {
    console.log('❌ Invalid target pattern');
    return [];
  }
  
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
  }
  
  sql += ` ORDER BY frequency_score DESC LIMIT ?`;
  params.push(limit * 3); // Get more candidates for filtering
  
  console.log('🗄️  Initial SQL query:', sql);
  console.log('🗄️  SQL parameters:', params);
  
  const [rows] = await pool.query(sql, params);
  const candidates = rows as any[];
  console.log('📊 Initial candidates:', candidates.length);
  
  // Filter candidates based on constraints (or return all if no constraints)
  const validSuggestions: any[] = [];
  
  // Always validate intersecting words for manual cell selection, or when there are no constraints
  const shouldValidateIntersecting = constraints.length === 0 || (selectedCells && selectedCells.length > 0);
  
  if (shouldValidateIntersecting) {
    console.log('🎯 Validating intersecting words for manual selection or no constraints');
    
    for (const candidate of candidates) {
      console.log(`🔍 Checking candidate: "${candidate.word}"`);
      
      let isValid = true;
      
      // Check intersecting words for each position
      for (let i = 0; i < targetPattern.positions.length; i++) {
        const pos = targetPattern.positions[i];
        const candidateLetter = candidate.word[i];
        
        console.log(`  - Position ${i}: (${pos.row},${pos.col}) with letter "${candidateLetter}"`);
        
        // Check horizontal intersecting word
        const horizontalWord = await getIntersectingWord(grid, pos, 'horizontal', candidateLetter);
        if (horizontalWord && horizontalWord.length > 1) {
          console.log(`    📏 Horizontal word: "${horizontalWord}"`);
          const isValidHorizontal = await checkWordExists(horizontalWord, language, pool);
          if (!isValidHorizontal) {
            console.log(`    ❌ Invalid horizontal word: "${horizontalWord}"`);
            isValid = false;
            break;
          }
          console.log(`    ✅ Valid horizontal word: "${horizontalWord}"`);
        }
        
        // Check vertical intersecting word
        const verticalWord = await getIntersectingWord(grid, pos, 'vertical', candidateLetter);
        if (verticalWord && verticalWord.length > 1) {
          console.log(`    📏 Vertical word: "${verticalWord}"`);
          const isValidVertical = await checkWordExists(verticalWord, language, pool);
          if (!isValidVertical) {
            console.log(`    ❌ Invalid vertical word: "${verticalWord}"`);
            isValid = false;
            break;
          }
          console.log(`    ✅ Valid vertical word: "${verticalWord}"`);
        }
      }
      
      if (isValid) {
        validSuggestions.push(candidate);
        console.log(`✅ Candidate "${candidate.word}" is valid`);
      } else {
        console.log(`❌ Candidate "${candidate.word}" is invalid`);
      }
      
      if (validSuggestions.length >= limit) {
        break;
      }
    }
  } else {
    // Check constraints for each candidate
    for (const candidate of candidates) {
      console.log(`🔍 Checking candidate: "${candidate.word}"`);
      
      let isValid = true;
      
      // Check each constraint
      for (let i = 0; i < constraints.length; i++) {
        const constraint = constraints[i];
        const candidateLetter = candidate.word[i];
        
        console.log(`  - Constraint ${i}: position ${constraint.position.row},${constraint.position.col}, letter "${candidateLetter}"`);
        
        // Check if this letter creates a valid partial word
        const isValidPartial = await checkPartialWordValidity(
          constraint.pattern,
          candidateLetter,
          constraint.position,
          constraint.direction,
          language,
          pool
        );
        
        if (!isValidPartial) {
          console.log(`    ❌ Invalid partial word for constraint ${i}`);
          isValid = false;
          break;
        } else {
          console.log(`    ✅ Valid partial word for constraint ${i}`);
        }
      }
      
      if (isValid) {
        validSuggestions.push(candidate);
        console.log(`✅ Candidate "${candidate.word}" is valid`);
      } else {
        console.log(`❌ Candidate "${candidate.word}" is invalid`);
      }
      
      if (validSuggestions.length >= limit) {
        break;
      }
    }
  }
  
  console.log(`📊 Final valid suggestions: ${validSuggestions.length}`);
  console.log('🔍 === END FINDING CONSTRAINED SUGGESTIONS ===\n');
  
  return validSuggestions.slice(0, limit);
}

// Helper function to get intersecting word at a position with a candidate letter
async function getIntersectingWord(
  grid: any[][],
  position: {row: number, col: number},
  direction: 'horizontal' | 'vertical',
  candidateLetter: string
): Promise<string> {
  const word: string[] = [];
  
  if (direction === 'horizontal') {
    // Find start of horizontal word
    let col = position.col;
    while (col > 0 && grid[position.row] && grid[position.row][col - 1] && grid[position.row][col - 1].type === 'letter') {
      col--;
    }
    
    // Build word going right
    while (col < grid[position.row].length && grid[position.row] && grid[position.row][col] && grid[position.row][col].type === 'letter') {
      if (col === position.col) {
        word.push(candidateLetter);
      } else {
        const cell = grid[position.row][col];
        word.push(cell.value || '');
      }
      col++;
    }
  } else {
    // Find start of vertical word
    let row = position.row;
    while (row > 0 && grid[row - 1] && grid[row - 1][position.col] && grid[row - 1][position.col].type === 'letter') {
      row--;
    }
    
    // Build word going down
    while (row < grid.length && grid[row] && grid[row][position.col] && grid[row][position.col].type === 'letter') {
      if (row === position.row) {
        word.push(candidateLetter);
      } else {
        const cell = grid[row][position.col];
        word.push(cell.value || '');
      }
      row++;
    }
  }
  
  return word.join('');
}

// Helper function to check if a word exists in the database
async function checkWordExists(word: string, language: string, pool: any): Promise<boolean> {
  if (!word || word.length < 2) return true; // Skip validation for very short words
  
  const sql = `
    SELECT COUNT(*) as count
    FROM words 
    WHERE language = ? AND word = ?
  `;
  
  const [rows] = await pool.query(sql, [language, word]);
  const result = rows as any[];
  const count = result[0].count;
  
  return count > 0;
}

// Helper function to check if a partial word is valid
async function checkPartialWordValidity(
  pattern: string,
  letter: string,
  position: {row: number, col: number},
  direction: 'horizontal' | 'vertical',
  language: string,
  pool: any
): Promise<boolean> {
  // Replace the ? at the target position with the candidate letter
  const testPattern = pattern.replace('?', letter);
  
  console.log(`    🔍 Testing partial word pattern: "${testPattern}"`);
  
  // Check if this pattern can be completed into a valid word
  const sql = `
    SELECT COUNT(*) as count
    FROM words 
    WHERE language = ? AND word LIKE ? AND length >= ?
  `;
  
  const likePattern = testPattern.replace(/\?/g, '_');
  const params = [language, likePattern, testPattern.length];
  
  console.log(`    🗄️  Partial word SQL: ${sql}`);
  console.log(`    🗄️  Parameters: [${params.join(', ')}]`);
  
  const [rows] = await pool.query(sql, params);
  const result = rows as any[];
  const count = result[0].count;
  
  console.log(`    📊 Partial word count: ${count}`);
  
  return count > 0;
}

export default router;

