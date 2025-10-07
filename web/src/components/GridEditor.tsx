import React, { useState, useEffect } from 'react';
import './GridEditor.css';

interface GridCell {
  type: 'letter' | 'clue' | 'clue-extension';
  value: string;
  clueId?: string;
  arrowDirection?: 'up' | 'down' | 'left' | 'right'; // Only for clue-extension cells
  extendedFrom?: { row: number; col: number }; // Reference to the main clue cell
  directionChange?: 'horizontal-to-vertical' | 'vertical-to-horizontal'; // For letter cells with direction changers
}

interface GridEditorProps {
  grid: GridCell[][];
  onGridChange: (grid: GridCell[][]) => void;
  onCluesUpdate?: (clues: Array<{
    id: string;
    text: string;
    answer: string;
    direction: 'across' | 'down';
    startRow: number;
    startCol: number;
    length: number;
    clueCellRow: number;
    clueCellCol: number;
    answerCells: Array<{ row: number; col: number }>;
  }>) => void;
}

const GridEditor: React.FC<GridEditorProps> = ({ grid, onGridChange, onCluesUpdate }) => {
  const [selectedCell, setSelectedCell] = useState<{ row: number; col: number } | null>(null);
  const [cellType, setCellType] = useState<'letter' | 'clue' | 'clue-extension'>('letter');
  const [typingDirection, setTypingDirection] = useState<'horizontal' | 'vertical'>('horizontal');
  const [arrowDirection, setArrowDirection] = useState<'up' | 'down' | 'left' | 'right' | 'up-right' | 'down-right' | 'right-down' | 'left-down'>('right');
  const [isDirectionChangerMode, setIsDirectionChangerMode] = useState<boolean>(false);
  const [directionChangerType, setDirectionChangerType] = useState<'horizontal-to-vertical' | 'vertical-to-horizontal'>('horizontal-to-vertical');
  const [contextMenu, setContextMenu] = useState<{ row: number; col: number; x: number; y: number } | null>(null);
  const [editingClueId, setEditingClueId] = useState<string | null>(null);
  const [editingClueText, setEditingClueText] = useState<string>('');
  const [showSaveModal, setShowSaveModal] = useState<boolean>(false);
  const [puzzleTitle, setPuzzleTitle] = useState<string>('');
  const [puzzleDescription, setPuzzleDescription] = useState<string>('');
  const [puzzleDifficulty, setPuzzleDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [showSavedPuzzlesModal, setShowSavedPuzzlesModal] = useState<boolean>(false);
  const [savedPuzzles, setSavedPuzzles] = useState<Array<{
    id: number;
    title: string;
    description: string;
    difficulty: string;
    grid_width: number;
    grid_height: number;
    created_at: string;
  }>>([]);
  
  // Multi-selection state for clue merging
  const [selectedClueCells, setSelectedClueCells] = useState<Array<{ row: number; col: number }>>([]);
  const [isMultiSelectMode, setIsMultiSelectMode] = useState<boolean>(false);

  // Word suggestion state
  const [showSuggestions, setShowSuggestions] = useState<boolean>(false);
  const [suggestions, setSuggestions] = useState<Array<{
    word: string;
    length: number;
    category: string;
    difficulty: string;
    frequency_score: number;
  }>>([]);
  const [suggestionPosition, setSuggestionPosition] = useState<{ row: number; col: number } | null>(null);
  const [currentPattern, setCurrentPattern] = useState<string>('');
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState<boolean>(false);
  
  // Cell selection state for word suggestions
  const [selectedCellsForSuggestions, setSelectedCellsForSuggestions] = useState<Array<{row: number, col: number}>>([]);
  const [isSelectionMode, setIsSelectionMode] = useState<boolean>(false);

  // Word validation state - now supports dual validation (horizontal + vertical) with extendable state
  const [wordValidation, setWordValidation] = useState<Map<string, {
    horizontal: {
      valid: boolean | 'extendable' | null;
      word: string;
      wordData?: any;
      reason: string;
      extendable?: boolean;
      extendableCount?: number;
    };
    vertical: {
      valid: boolean | 'extendable' | null;
      word: string;
      wordData?: any;
      reason: string;
      extendable?: boolean;
      extendableCount?: number;
    };
  }>>(new Map());
  const [isValidating, setIsValidating] = useState<boolean>(false);
  const [forceUpdate, setForceUpdate] = useState<number>(0);
  const [wordList, setWordList] = useState<Array<{
    word: string;
    direction: 'horizontal' | 'vertical';
    startRow: number;
    startCol: number;
    valid: boolean | null;
  }>>([]);

  // Word-to-clue linking state
  const [wordClueConnections, setWordClueConnections] = useState<Map<string, {
    clueRow: number;
    clueCol: number;
    wordStartRow: number;
    wordStartCol: number;
    direction: 'horizontal' | 'vertical';
    clueText: string;
  }>>(new Map());
  
  const [isLinkingMode, setIsLinkingMode] = useState<boolean>(false);
  const [selectedWordForLinking, setSelectedWordForLinking] = useState<{
    word: string;
    direction: 'horizontal' | 'vertical';
    startRow: number;
    startCol: number;
  } | null>(null);

  // Trigger validation when grid changes
  useEffect(() => {
    console.log('🔄 Grid changed, triggering validation...');
    
    // Debug grid structure for KRYOLAN
    console.log('🔍 Grid structure debug:');
    for (let row = 0; row < grid.length; row++) {
      for (let col = 0; col < grid[row].length; col++) {
        const cell = grid[row][col];
        if (cell.type === 'letter' && cell.value) {
          console.log(`Cell (${row}, ${col}): "${cell.value}"`);
        }
      }
    }
    
    // Add a small delay to prevent rapid successive calls
    const timeoutId = setTimeout(() => {
    validateAllWords(grid);
    }, 100);
    
    return () => clearTimeout(timeoutId);
  }, [grid]);

  // Detect word pattern for suggestions - proper horizontal/vertical detection
  const detectWordPattern = (startRow: number, startCol: number, direction: 'horizontal' | 'vertical', currentGrid: GridCell[][]) => {
    console.log(`🔍 detectWordPattern called: (${startRow}, ${startCol}) direction: ${direction}`);
    
    // Add safety checks
    if (!currentGrid || !Array.isArray(currentGrid) || currentGrid.length === 0) {
      console.warn('Invalid grid provided to detectWordPattern');
      return {
        pattern: '',
        positions: [],
        hasEmptyCells: false,
        isComplete: false
      };
    }
    
    if (startRow < 0 || startRow >= currentGrid.length || startCol < 0 || startCol >= currentGrid[0].length) {
      console.warn('Invalid position provided to detectWordPattern', { startRow, startCol, gridSize: { rows: currentGrid.length, cols: currentGrid[0].length } });
      return {
        pattern: '',
        positions: [],
        hasEmptyCells: false,
        isComplete: false
      };
    }
    
    const pattern: string[] = [];
    const positions: Array<{ row: number; col: number }> = [];
    let hasEmptyCells = false;
    
    if (direction === 'horizontal') {
      // Find the start of the horizontal word
      let col = startCol;
      while (col > 0 && currentGrid[startRow] && currentGrid[startRow][col - 1] && currentGrid[startRow][col - 1].type === 'letter') {
        col--;
      }
      
      // Build the word going right
      while (col < currentGrid[startRow].length && currentGrid[startRow] && currentGrid[startRow][col] && currentGrid[startRow][col].type === 'letter') {
        const cell = currentGrid[startRow][col];
        if (cell.value && cell.value.trim()) {
          pattern.push(cell.value);
          positions.push({ row: startRow, col });
        } else {
          hasEmptyCells = true;
        }
        col++;
      }
    } else {
      // Find the start of the vertical word
      let row = startRow;
      while (row > 0 && currentGrid[row - 1] && currentGrid[row - 1][startCol] && currentGrid[row - 1][startCol].type === 'letter') {
        row--;
      }
      
      // Build the word going down
      while (row < currentGrid.length && currentGrid[row] && currentGrid[row][startCol] && currentGrid[row][startCol].type === 'letter') {
        const cell = currentGrid[row][startCol];
        if (cell.value && cell.value.trim()) {
          pattern.push(cell.value);
          positions.push({ row, col: startCol });
        } else {
          hasEmptyCells = true;
        }
        row++;
      }
    }
    
    const result = {
      pattern: pattern.join(''),
      positions,
      hasEmptyCells,
      isComplete: pattern.length >= 2 && !hasEmptyCells
    };
    
    console.log(`🔍 detectWordPattern result: (${startRow}, ${startCol}) direction: ${direction}`, result);
    return result;
  };

  // New function to detect complete words including direction changers
  const detectCompleteWordWithDirectionChanges = (startRow: number, startCol: number, currentGrid: GridCell[][]) => {
    const pattern: string[] = [];
    const positions: Array<{ row: number; col: number }> = [];
    const visited = new Set<string>();
    
    const explore = (row: number, col: number, currentDirection: 'horizontal' | 'vertical') => {
      const key = `${row}-${col}`;
      if (visited.has(key)) return;
      
      const cell = currentGrid[row]?.[col];
      if (!cell || cell.type !== 'letter' || !cell.value || !cell.value.trim()) return;
      
      visited.add(key);
      pattern.push(cell.value);
      positions.push({ row, col });
      
      // Check if this cell has a direction changer
      if (cell.directionChange) {
        if (cell.directionChange === 'horizontal-to-vertical' && currentDirection === 'horizontal') {
          // Change direction to vertical and continue
          explore(row + 1, col, 'vertical');
        } else if (cell.directionChange === 'vertical-to-horizontal' && currentDirection === 'vertical') {
          // Change direction to horizontal and continue
          explore(row, col + 1, 'horizontal');
        }
      } else {
        // Continue in the same direction
        if (currentDirection === 'horizontal') {
          explore(row, col + 1, 'horizontal');
        } else {
          explore(row + 1, col, 'vertical');
        }
      }
    };
    
    // Start exploring from the initial cell
    explore(startRow, startCol, 'horizontal');
    
    // If we didn't find much horizontally, try vertically
    if (pattern.length < 2) {
      pattern.length = 0;
      positions.length = 0;
      visited.clear();
      explore(startRow, startCol, 'vertical');
    }
    
    return {
      pattern: pattern.join(''),
      positions,
      hasEmptyCells: false,
      isComplete: pattern.length >= 2
    };
  };

  // Validate a single word
  const validateWord = async (word: string): Promise<{
    valid: boolean | 'extendable' | null;
    word: string;
    wordData?: any;
    reason: string;
    extendable?: boolean;
    extendableCount?: number;
  }> => {
    console.log('\n✅ === VALIDATING WORD ===');
    console.log('🔤 Word to validate:', word);
    
    if (!word || word.length < 2) {
      console.log('❌ Word too short or empty');
      return {
        valid: null,
        word: word,
        reason: 'Word too short (minimum 2 characters)'
      };
    }
    
    const url = `http://localhost:3001/api/words/validate?word=${encodeURIComponent(word)}&t=${Date.now()}`;
    console.log('🌐 API URL:', url);
    
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        console.log('✅ Validation response for "' + word + '":', data);
        return data;
      } else {
        console.error('❌ Validation response not OK for "' + word + '":', response.status);
        return {
          valid: false,
          word: word,
          reason: 'Validation failed'
        };
      }
    } catch (error) {
      console.error('❌ Validation error for "' + word + '":', error);
      return {
        valid: false,
        word: word,
        reason: 'Validation error'
      };
    }
  };

  // Extract all words from the grid
  const extractAllWords = (currentGrid: GridCell[][], validationMap: Map<string, any>) => {
    const words: Array<{
      word: string;
      direction: 'horizontal' | 'vertical';
      startRow: number;
      startCol: number;
      valid: boolean | null;
    }> = [];
    
    const processedCells = new Set<string>();
    
    // Find horizontal words
    for (let row = 0; row < currentGrid.length; row++) {
      for (let col = 0; col < currentGrid[row].length; col++) {
        const cell = currentGrid[row][col];
        const cellKey = `${row}-${col}`;
        
        if (cell.type === 'letter' && cell.value && cell.value.trim() && !processedCells.has(cellKey)) {
          const pattern = detectWordPattern(row, col, 'horizontal', currentGrid);
          
          if (pattern.pattern.length >= 2) {
            // Mark all cells in this word as processed
            pattern.positions.forEach(pos => {
              processedCells.add(`${pos.row}-${pos.col}`);
            });
            
            // Get validation status for this word from the validation map
            const key = `${row}-${col}`;
            const validation = validationMap.get(key);
            const isValid = validation?.horizontal?.valid || null;
            
            words.push({
              word: pattern.pattern,
              direction: 'horizontal',
              startRow: row,
              startCol: pattern.positions[0].col,
              valid: isValid
            });
          }
        }
      }
    }
    
    // Reset processed cells for vertical words
    processedCells.clear();
    
    // Find vertical words
    for (let row = 0; row < currentGrid.length; row++) {
      for (let col = 0; col < currentGrid[row].length; col++) {
        const cell = currentGrid[row][col];
        const cellKey = `${row}-${col}`;
        
        if (cell.type === 'letter' && cell.value && cell.value.trim() && !processedCells.has(cellKey)) {
          const pattern = detectWordPattern(row, col, 'vertical', currentGrid);
          
          if (pattern.pattern.length >= 2) {
            // Mark all cells in this word as processed
            pattern.positions.forEach(pos => {
              processedCells.add(`${pos.row}-${pos.col}`);
            });
            
            // Get validation status for this word from the validation map
            const key = `${row}-${col}`;
            const validation = validationMap.get(key);
            const isValid = validation?.vertical?.valid || null;
            
            words.push({
              word: pattern.pattern,
              direction: 'vertical',
              startRow: pattern.positions[0].row,
              startCol: col,
              valid: isValid
            });
          }
        }
      }
    }
    
    return words;
  };

  // Find all continuous letter sequences in the grid
  const findAllWordSequences = (currentGrid: GridCell[][]) => {
    console.log('\n🔍 === FINDING ALL WORD SEQUENCES ===');
    const sequences: Array<{
      word: string;
      positions: Array<{ row: number; col: number }>;
      direction: 'horizontal' | 'vertical';
    }> = [];
    
    // Find horizontal sequences
    for (let row = 0; row < currentGrid.length; row++) {
      let currentSequence: Array<{ row: number; col: number }> = [];
      let currentWord = '';
      
      for (let col = 0; col < currentGrid[row].length; col++) {
        const cell = currentGrid[row][col];
        
        if (cell.type === 'letter' && cell.value) {
          currentSequence.push({ row, col });
          currentWord += cell.value;
        } else {
          // End of sequence
          if (currentSequence.length >= 2) {
            sequences.push({
              word: currentWord,
              positions: [...currentSequence],
              direction: 'horizontal'
            });
          }
          currentSequence = [];
          currentWord = '';
        }
      }
      
      // Check if we ended with a sequence
      if (currentSequence.length >= 2) {
        sequences.push({
          word: currentWord,
          positions: [...currentSequence],
          direction: 'horizontal'
        });
      }
    }
    
    // Find vertical sequences
    for (let col = 0; col < currentGrid[0].length; col++) {
      let currentSequence: Array<{ row: number; col: number }> = [];
      let currentWord = '';
      
      for (let row = 0; row < currentGrid.length; row++) {
        const cell = currentGrid[row][col];
        
        if (cell.type === 'letter' && cell.value) {
          currentSequence.push({ row, col });
          currentWord += cell.value;
        } else {
          // End of sequence
          if (currentSequence.length >= 2) {
            sequences.push({
              word: currentWord,
              positions: [...currentSequence],
              direction: 'vertical'
            });
          }
          currentSequence = [];
          currentWord = '';
        }
      }
      
      // Check if we ended with a sequence
      if (currentSequence.length >= 2) {
        sequences.push({
          word: currentWord,
          positions: [...currentSequence],
          direction: 'vertical'
        });
      }
    }
    
    console.log('📝 Found sequences:', sequences);
    console.log('🔍 === END FINDING ALL WORD SEQUENCES ===\n');
    return sequences;
  };

  // Validate both horizontal and vertical words at each cell position
  const validateAllWords = async (currentGrid: GridCell[][]) => {
    const timestamp = new Date().toISOString();
    console.log(`\n✅ === VALIDATING ALL WORDS (DUAL VALIDATION) - ${timestamp} ===`);
    setIsValidating(true);
    
    try {
      const validationMap = new Map<string, {
        horizontal: {
          valid: boolean | 'extendable' | null;
          word: string;
          wordData?: any;
          reason: string;
          extendable?: boolean;
          extendableCount?: number;
        };
        vertical: {
          valid: boolean | 'extendable' | null;
          word: string;
          wordData?: any;
          reason: string;
          extendable?: boolean;
          extendableCount?: number;
        };
      }>();
      
      // Check every letter cell for both horizontal and vertical words
      for (let row = 0; row < currentGrid.length; row++) {
        for (let col = 0; col < currentGrid[row].length; col++) {
          const cell = currentGrid[row][col];
          if (cell.type === 'letter' && cell.value) {
            const key = `${row}-${col}`;
            
            
            // Validate horizontal and vertical words separately
            let horizontalValidation: {
              valid: boolean | 'extendable' | null;
              word: string;
              wordData?: any;
              reason: string;
              extendable?: boolean;
              extendableCount?: number;
            } = { valid: null, word: '', wordData: undefined, reason: 'No word detected', extendable: false, extendableCount: 0 };
            
            let verticalValidation: {
              valid: boolean | 'extendable' | null;
              word: string;
              wordData?: any;
              reason: string;
              extendable?: boolean;
              extendableCount?: number;
            } = { valid: null, word: '', wordData: undefined, reason: 'No word detected', extendable: false, extendableCount: 0 };
            
            // Detect horizontal word at this position
            const horizontalPattern = detectWordPattern(row, col, 'horizontal', currentGrid);
            if (horizontalPattern.pattern.length >= 2) {
              horizontalValidation = await validateWord(horizontalPattern.pattern);
              horizontalValidation.word = horizontalPattern.pattern;
              console.log(`🔍 Horizontal word validation at (${row}, ${col}):`, {
                word: horizontalPattern.pattern,
                valid: horizontalValidation.valid,
                reason: horizontalValidation.reason
              });
            }
            
            // Detect vertical word at this position
            const verticalPattern = detectWordPattern(row, col, 'vertical', currentGrid);
            if (verticalPattern.pattern.length >= 2) {
              verticalValidation = await validateWord(verticalPattern.pattern);
              verticalValidation.word = verticalPattern.pattern;
              console.log(`🔍 Vertical word validation at (${row}, ${col}):`, {
                word: verticalPattern.pattern,
                valid: verticalValidation.valid,
                reason: verticalValidation.reason
              });
            }
            
            validationMap.set(key, {
              horizontal: {
                valid: horizontalValidation.valid,
                word: horizontalValidation.word,
                wordData: horizontalValidation.wordData,
                reason: horizontalValidation.reason,
                extendable: horizontalValidation.extendable || false,
                extendableCount: horizontalValidation.extendableCount || 0
              },
              vertical: {
                valid: verticalValidation.valid,
                word: verticalValidation.word,
                wordData: verticalValidation.wordData,
                reason: verticalValidation.reason,
                extendable: verticalValidation.extendable || false,
                extendableCount: verticalValidation.extendableCount || 0
              }
            });
            
            console.log(`📊 Cell (${row}, ${col}) validation:`, {
              horizontal: horizontalValidation,
              vertical: verticalValidation
            });
          }
        }
      }
      
      console.log('📝 Dual validation results:', validationMap);
      setWordValidation(new Map(validationMap)); // Force new Map instance to trigger re-render
      
      // Update word list
      const words = extractAllWords(currentGrid, validationMap);
      setWordList(words);
      
      // Force a re-render by updating a dummy state
      setForceUpdate(prev => prev + 1);
      
    } catch (error) {
      console.error('❌ Error validating words:', error);
    } finally {
      setIsValidating(false);
      console.log('✅ === END VALIDATING ALL WORDS (DUAL VALIDATION) ===\n');
    }
  };

  // Get validation status for a specific cell (returns both horizontal and vertical validation)
  const getCellValidationStatus = (row: number, col: number) => {
    const key = `${row}-${col}`;
    return wordValidation.get(key);
  };

  // Check if a suggestion would create invalid word combinations
  const wouldCreateInvalidWords = async (suggestedWord: string, pattern: { pattern: string; positions: Array<{ row: number; col: number }> }): Promise<boolean> => {
    console.log('\n🔍 === CHECKING SUGGESTION VALIDITY ===');
    console.log('🔤 Suggested word:', suggestedWord);
    console.log('📍 Pattern positions:', pattern.positions);
    
    // Create a temporary grid with the suggestion applied
    const tempGrid = grid.map(row => row.map(cell => ({ ...cell })));
    
    // Apply the suggestion to the temporary grid
    suggestedWord.split('').forEach((letter, index) => {
      const pos = pattern.positions[index];
      if (pos && tempGrid[pos.row] && tempGrid[pos.row][pos.col] && tempGrid[pos.row][pos.col].type === 'letter') {
        tempGrid[pos.row][pos.col] = {
          ...tempGrid[pos.row][pos.col],
          value: letter.toUpperCase()
        };
      }
    });
    
    console.log('🔍 Temporary grid created, finding all word sequences...');
    
    // Find all word sequences in the temporary grid
    const sequences = findAllWordSequences(tempGrid);
    console.log('📝 Found sequences in temp grid:', sequences);
    
    // Validate each sequence
    for (const sequence of sequences) {
      if (sequence.word.length >= 2) {
        console.log(`🔍 Validating sequence: "${sequence.word}"`);
        const validation = await validateWord(sequence.word);
        console.log(`📊 Validation result for "${sequence.word}":`, validation);
        
        if (validation.valid === false) {
          console.log(`❌ Invalid word found: "${sequence.word}"`);
          console.log('🔍 === END CHECKING SUGGESTION VALIDITY (INVALID) ===\n');
          return true; // Would create invalid words
        }
      }
    }
    
    console.log('✅ All sequences are valid');
    console.log('🔍 === END CHECKING SUGGESTION VALIDITY (VALID) ===\n');
    return false; // Would not create invalid words
  };

  // Fetch contextual word suggestions from API
  const fetchWordSuggestions = async (pattern: string) => {
    console.log('\n🌐 === FRONTEND: FETCHING CONTEXTUAL WORD SUGGESTIONS ===');
    console.log('🔤 Pattern to fetch:', pattern);
    console.log('📏 Pattern length:', pattern.length);
    
    if (!pattern || pattern.length < 2) {
      console.log('❌ Pattern too short or empty, aborting');
      return;
    }
    
    if (!suggestionPosition) {
      console.log('❌ No suggestion position available, aborting');
      return;
    }
    
    console.log('⏳ Setting loading state to true');
    setIsLoadingSuggestions(true);
    
    const { row, col } = suggestionPosition;
    
    // Use the pattern that was passed to this function instead of regenerating it
    const direction = typingDirection;
    
    // We still need to detect patterns for the API call, but we'll use the passed pattern for display
    const horizontalPattern = detectWordPattern(row, col, 'horizontal', grid);
    const verticalPattern = detectWordPattern(row, col, 'vertical', grid);
    const bestPattern = typingDirection === 'horizontal' ? horizontalPattern : verticalPattern;
    
    console.log('📍 Suggestion position:', { row, col });
    console.log('📐 Direction:', direction);
    console.log('🎯 Best pattern:', bestPattern);
    console.log('🔍 Horizontal pattern:', horizontalPattern);
    console.log('🔍 Vertical pattern:', verticalPattern);
    
    const url = `http://localhost:3001/api/words/suggestions/contextual`;
    console.log('🌐 API URL:', url);
    
    const requestBody = {
      grid: grid,
      targetPosition: { row, col },
      direction: direction,
      language: 'sv',
      limit: 20
    };
    
    console.log('📤 Request body:', JSON.stringify(requestBody, null, 2));
    console.log('🔍 Grid around target position:');
    for (let r = Math.max(0, row - 1); r <= Math.min(grid.length - 1, row + 1); r++) {
      const rowData = [];
      for (let c = Math.max(0, col - 2); c <= Math.min(grid[r].length - 1, col + 5); c++) {
        const cell = grid[r][c];
        rowData.push(`${cell.type}:${cell.value || '?'}`);
      }
      console.log(`  Row ${r}: [${rowData.join(', ')}]`);
    }
    
    try {
      console.log('📡 Making POST request...');
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody)
      });
      
      console.log('📡 Response received:');
      console.log('  - Status:', response.status);
      console.log('  - Status Text:', response.statusText);
      console.log('  - OK:', response.ok);
      console.log('  - Headers:', Object.fromEntries(response.headers.entries()));
      
      if (response.ok) {
        console.log('✅ Response OK, parsing JSON...');
        const data = await response.json();
            console.log('📊 Parsed response data:', data);
            console.log('📝 Suggestions array:', data.suggestions);
            console.log('📊 Number of suggestions:', data.suggestions?.length || 0);
            console.log('🎯 Target pattern:', data.targetPattern);
            console.log('📊 Constraints:', data.constraints);
            
            // Debug: Check each suggestion's length
            if (data.suggestions && data.suggestions.length > 0) {
              console.log('🔍 First few suggestions details:');
              data.suggestions.slice(0, 3).forEach((suggestion, index) => {
                console.log(`  ${index + 1}. "${suggestion.word}" - ${suggestion.length} letters`);
              });
            }
        
        const suggestions = data.suggestions || [];
        console.log('✅ Setting suggestions directly (no additional validation needed)');
        setSuggestions(suggestions);
        console.log('✅ Suggestions state updated');
      } else {
        console.error('❌ Response not OK:', response.status, response.statusText);
        const errorText = await response.text();
        console.error('❌ Error response body:', errorText);
        setSuggestions([]);
      }
    } catch (error) {
      console.error('❌ Fetch error:', error);
      console.error('❌ Error details:', {
        name: error instanceof Error ? error.name : 'Unknown',
        message: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : 'No stack trace'
      });
      setSuggestions([]);
    } finally {
      console.log('⏳ Setting loading state to false');
      setIsLoadingSuggestions(false);
      console.log('🌐 === END FRONTEND: FETCHING CONTEXTUAL WORD SUGGESTIONS ===\n');
    }
  };

  // Find suggestions for a specific clue
  const findSuggestionsForClue = (clue: any, currentGrid: GridCell[][]) => {
    console.log('\n🎯 === FINDING SUGGESTIONS FOR CLUE ===');
    console.log('📋 Clue details:', clue);
    console.log('📋 Clue answerCells:', clue.answerCells);
    console.log('📋 Clue answerCells length:', clue.answerCells?.length);
    
    if (!clue || !clue.answerCells || !Array.isArray(clue.answerCells)) {
      console.log('❌ Invalid clue object or no answer cells');
      return;
    }
    
    // Build pattern from answer cells
    const pattern = clue.answerCells.map((cell: any, index: number) => {
      if (!cell || typeof cell.row !== 'number' || typeof cell.col !== 'number') {
        console.log(`❌ Invalid cell at index ${index}:`, cell);
        return '?';
      }
      const gridCell = currentGrid[cell.row][cell.col];
      const value = gridCell ? (gridCell.value || '?') : '?';
      console.log(`🔤 Cell ${index}: row=${cell.row}, col=${cell.col}, value="${value}"`);
      return value;
    }).join('');
    
    console.log('🔤 Final pattern from answer cells:', pattern);
    console.log('📏 Pattern length:', pattern.length);
    
    if (pattern.length >= 2) {
      console.log('✅ Valid pattern found, fetching suggestions...');
      setCurrentPattern(pattern);
      setSuggestionPosition({
        row: clue.clueCell ? clue.clueCell.row : 0,
        col: clue.clueCell ? clue.clueCell.col : 0
      });
      setShowSuggestions(true);
      fetchWordSuggestions(pattern);
    } else {
      console.log('❌ Pattern too short, no suggestions');
      setSuggestions([]);
      setShowSuggestions(false);
    }
    
    console.log('🎯 === END FINDING SUGGESTIONS FOR CLUE ===\n');
  };

  // Update suggestions for a cell (used for auto-suggestions)
  const updateSuggestionsForCell = (row: number, col: number, currentGrid: GridCell[][]) => {
    const cell = currentGrid[row][col];
    if (cell.type !== 'letter') return;
    
    console.log('updateSuggestionsForCell called for:', row, col, 'cell type:', cell.type, 'value:', cell.value);
    
    // Check both horizontal and vertical patterns
    const horizontalPattern = detectWordPattern(row, col, 'horizontal', currentGrid);
    const verticalPattern = detectWordPattern(row, col, 'vertical', currentGrid);
    
    // Choose the best pattern based on typing direction and pattern quality
    const bestPattern = (() => {
      const horizontalDirection = typingDirection === 'horizontal';
      const targetPattern = horizontalDirection ? horizontalPattern : verticalPattern;
      const otherPattern = horizontalDirection ? verticalPattern : horizontalPattern;
      
      console.log('Typing direction:', typingDirection);
      console.log('Target pattern (typing direction):', targetPattern);
      console.log('Other pattern:', otherPattern);
      
      // Prioritize the pattern that matches the typing direction
      if (targetPattern.pattern.length >= 2) {
        console.log('Using pattern matching typing direction');
        return targetPattern;
      } else if (otherPattern.pattern.length >= 2) {
        console.log('Using alternative pattern (typing direction not available)');
        return otherPattern;
      } else {
        console.log('No valid pattern found');
        return null;
      }
    })();
    
    console.log('Pattern detection results:', {
      horizontal: horizontalPattern,
      vertical: verticalPattern,
      best: bestPattern
    });
    
    if (bestPattern && bestPattern.pattern.length >= 2) {
      console.log('Fetching suggestions for pattern:', bestPattern.pattern);
      setCurrentPattern(bestPattern.pattern);
      setSuggestionPosition({
        row,
        col
      });
      setShowSuggestions(true);
      fetchWordSuggestions(bestPattern.pattern);
    } else {
      console.log('No valid pattern found, clearing suggestions');
      // Clear suggestions if no valid pattern
      setSuggestions([]);
      setShowSuggestions(false);
      setSuggestionPosition(null);
    }
  };

  // Show suggestions for a cell (used for manual right-click)
  const showSuggestionsForCell = (row: number, col: number, event: React.MouseEvent) => {
    updateSuggestionsForCell(row, col, grid);
  };

  // Handle suggestion cell selection
  const toggleSuggestionCellSelection = (row: number, col: number) => {
    const cell = grid[row][col];
    if (cell.type === 'letter') {
      const cellPos = { row, col };
      const isSelected = selectedCellsForSuggestions.some(pos => pos.row === row && pos.col === col);
      
      if (isSelected) {
        setSelectedCellsForSuggestions(prev => prev.filter(pos => !(pos.row === row && pos.col === col)));
      } else {
        setSelectedCellsForSuggestions(prev => [...prev, cellPos]);
      }
    }
  };

  // Clear suggestion cell selection
  const clearSuggestionCellSelection = () => {
    setSelectedCellsForSuggestions([]);
  };

  // Get suggestions for selected cells
  const getSuggestionsForSelectedCells = async () => {
    console.log('🎯 getSuggestionsForSelectedCells called');
    console.log('🎯 selectedCellsForSuggestions:', selectedCellsForSuggestions);
    console.log('🎯 selectedCellsForSuggestions.length:', selectedCellsForSuggestions.length);
    
    if (selectedCellsForSuggestions.length === 0) {
      console.log('❌ No cells selected for suggestions');
      return;
    }

    console.log('✅ Getting suggestions for selected cells:', selectedCellsForSuggestions);
    
    // Sort cells by position to create a pattern
    const sortedCells = [...selectedCellsForSuggestions].sort((a, b) => {
      if (a.row !== b.row) return a.row - b.row;
      return a.col - b.col;
    });

    // Create pattern from selected cells
    const pattern = sortedCells.map(pos => {
      const cell = grid[pos.row][pos.col];
      return cell.value || '?';
    }).join('');

    console.log('Generated pattern from selected cells:', pattern);

    if (pattern.length < 2) {
      console.log('Pattern too short for suggestions');
      return;
    }

    // Determine direction based on cell arrangement
    const isHorizontal = sortedCells.every((cell, index) => 
      index === 0 || cell.row === sortedCells[0].row
    );
    const direction = isHorizontal ? 'horizontal' : 'vertical';

    console.log('Direction:', direction);

    // Set up suggestion state
    setCurrentPattern(pattern);
    setSuggestionPosition(sortedCells[0]);
    setShowSuggestions(true);
    setIsLoadingSuggestions(true);

    // Call the API with selected cells
    try {
      // Use the contextual suggestions endpoint with intersecting word validation
      const url = `http://localhost:3001/api/words/suggestions/contextual`;
      
      console.log('📤 Request URL:', url);
      console.log('📤 Pattern:', pattern);

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          grid: grid,
          targetPosition: sortedCells[0],
          direction: direction,
          selectedCells: selectedCellsForSuggestions,
          language: 'sv',
          limit: 20
        })
      });

      if (response.ok) {
        const data = await response.json();
        console.log('📊 Response data:', data);
        console.log('📊 Suggestions received:', data.suggestions?.length || 0);
        setSuggestions(data.suggestions || []);
        console.log('📊 Suggestions state updated');
      } else {
        console.error('❌ Response not OK:', response.status, response.statusText);
        setSuggestions([]);
      }
    } catch (error) {
      console.error('❌ Fetch error:', error);
      setSuggestions([]);
    } finally {
      setIsLoadingSuggestions(false);
      console.log('📊 Final state - isLoadingSuggestions:', false);
      console.log('📊 Final state - suggestions.length:', suggestions.length);
      console.log('📊 Final state - showSuggestions:', showSuggestions);
    }
  };

  // Word-to-clue linking functions
  const startWordLinking = (word: {
    word: string;
    direction: 'horizontal' | 'vertical';
    startRow: number;
    startCol: number;
  }) => {
    console.log('🔗 Starting word linking for:', word);
    setSelectedWordForLinking(word);
    setIsLinkingMode(true);
  };

  const handleClueCellClickForLinking = (row: number, col: number) => {
    if (!isLinkingMode || !selectedWordForLinking) return;
    
    const cell = grid[row][col];
    if (cell.type !== 'clue') {
      console.log('❌ Clicked cell is not a regular clue cell (clue-extension cells cannot be linked)');
      return;
    }

    console.log('🔗 Linking word to clue:', {
      word: selectedWordForLinking,
      cluePosition: { row, col }
    });

    // Create connection
    const connectionKey = `${selectedWordForLinking.startRow}-${selectedWordForLinking.startCol}-${selectedWordForLinking.direction}`;
    const newConnection = {
      clueRow: row,
      clueCol: col,
      wordStartRow: selectedWordForLinking.startRow,
      wordStartCol: selectedWordForLinking.startCol,
      direction: selectedWordForLinking.direction,
      clueText: '' // Initialize with empty clue text
    };

    setWordClueConnections(prev => {
      const newMap = new Map(prev);
      newMap.set(connectionKey, newConnection);
      
      // Debug: Log all connections after adding new one
      console.log('🔗 All connections after linking:', Array.from(newMap.entries()));
      
      return newMap;
    });

    // Reset linking mode
    setIsLinkingMode(false);
    setSelectedWordForLinking(null);
  };

  const removeWordClueConnection = (wordKey: string) => {
    setWordClueConnections(prev => {
      const newMap = new Map(prev);
      newMap.delete(wordKey);
      return newMap;
    });
  };

  const getWordClueConnection = (word: {
    startRow: number;
    startCol: number;
    direction: 'horizontal' | 'vertical';
  }) => {
    const key = `${word.startRow}-${word.startCol}-${word.direction}`;
    return wordClueConnections.get(key);
  };

  const updateClueText = (wordKey: string, clueText: string) => {
    console.log(`📝 Updating clue text for ${wordKey}: "${clueText}"`);
    
    setWordClueConnections(prev => {
      const newMap = new Map(prev);
      const connection = newMap.get(wordKey);
      if (connection) {
        newMap.set(wordKey, { ...connection, clueText });
        console.log(`✅ Updated connection for ${wordKey}:`, newMap.get(wordKey));
      } else {
        console.log(`❌ Connection not found for ${wordKey}`);
      }
      return newMap;
    });
  };

  // Calculate arrow path from clue cell to word start with directional indication
  const calculateArrowPath = (clueRow: number, clueCol: number, wordStartRow: number, wordStartCol: number, direction: 'horizontal' | 'vertical') => {
    const cellSize = 40; // Same as CSS grid-cell width/height
    const cellSpacing = 1; // Border width
    
    // Calculate center positions
    const clueCenterX = clueCol * (cellSize + cellSpacing) + cellSize / 2;
    const clueCenterY = clueRow * (cellSize + cellSpacing) + cellSize / 2;
    const wordCenterX = wordStartCol * (cellSize + cellSpacing) + cellSize / 2;
    const wordCenterY = wordStartRow * (cellSize + cellSpacing) + cellSize / 2;
    
    // Calculate relative position (South-East, North-West, etc.)
    const deltaRow = wordStartRow - clueRow;
    const deltaCol = wordStartCol - clueCol;
    
    // Calculate arrow path based on direction
    let startX, startY, endX, endY, dirX, dirY;
    
    if (direction === 'vertical') {
      // For vertical words: diagonal South-East, then straight South
      if (deltaRow > 0 && deltaCol > 0) {
        // Word is South-East of clue
        startX = clueCenterX + cellSize * 0.3; // Start from South-East edge
        startY = clueCenterY + cellSize * 0.3;
        endX = wordCenterX; // End at word center
        endY = wordCenterY - cellSize * 0.3; // End above word center
        dirX = 0; // Final direction is straight South
        dirY = 1;
      } else if (deltaRow > 0 && deltaCol < 0) {
        // Word is South-West of clue
        startX = clueCenterX - cellSize * 0.3;
        startY = clueCenterY + cellSize * 0.3;
        endX = wordCenterX;
        endY = wordCenterY - cellSize * 0.3;
        dirX = 0;
        dirY = 1;
      } else {
        // Fallback to direct line
        startX = clueCenterX;
        startY = clueCenterY + cellSize * 0.3;
        endX = wordCenterX;
        endY = wordCenterY - cellSize * 0.3;
        dirX = 0;
        dirY = 1;
      }
    } else {
      // For horizontal words: diagonal South-East, then straight East
      if (deltaRow > 0 && deltaCol > 0) {
        // Word is South-East of clue
        startX = clueCenterX + cellSize * 0.3;
        startY = clueCenterY + cellSize * 0.3;
        endX = wordCenterX - cellSize * 0.3; // End left of word center
        endY = wordCenterY;
        dirX = 1; // Final direction is straight East
        dirY = 0;
      } else if (deltaRow < 0 && deltaCol > 0) {
        // Word is North-East of clue
        startX = clueCenterX + cellSize * 0.3;
        startY = clueCenterY - cellSize * 0.3;
        endX = wordCenterX - cellSize * 0.3;
        endY = wordCenterY;
        dirX = 1;
        dirY = 0;
      } else {
        // Fallback to direct line
        startX = clueCenterX + cellSize * 0.3;
        startY = clueCenterY;
        endX = wordCenterX - cellSize * 0.3;
        endY = wordCenterY;
        dirX = 1;
        dirY = 0;
      }
    }
    
    // Calculate L-shaped arrow with sharp 90-degree turn
    let midX, midY;
    
    if (direction === 'vertical' && deltaRow > 0 && deltaCol > 0) {
      // South-East-V rule: word is South-East of clue and running vertically
      // Create L-shape with equal-length segments
      const segmentLength = cellSize * 0.25; // Increased by 25% for better visibility
      
      // First segment: 45-degree diagonal South-East
      midX = startX + segmentLength * Math.cos(Math.PI / 4); // 45 degrees
      midY = startY + segmentLength * Math.sin(Math.PI / 4); // 45 degrees
      
      // Second segment: straight South from diagonal end to word
      endX = midX; // Same X as mid point (straight down)
      endY = midY + segmentLength; // Same length straight down
      
      // Update direction vectors for arrow head (pointing South)
      dirX = 0; // No horizontal movement
      dirY = 1; // Pointing South (down)
    } else if (direction === 'horizontal' && deltaRow > 0 && deltaCol > 0) {
      // South-East-H rule: word is South-East of clue and running horizontally
      // Create L-shape with equal-length segments
      const segmentLength = cellSize * 0.25; // Increased by 25% for better visibility
      
      // First segment: 45-degree diagonal South-East
      midX = startX + segmentLength * Math.cos(Math.PI / 4); // 45 degrees
      midY = startY + segmentLength * Math.sin(Math.PI / 4); // 45 degrees
      
      // Second segment: straight East from diagonal end to word
      endX = midX + segmentLength; // Same length straight right
      endY = midY; // Same Y as mid point (straight right)
      
      // Update direction vectors for arrow head (pointing East)
      dirX = 1; // Pointing East (right)
      dirY = 0; // No vertical movement
    } else {
      // All other cases: use simple direct line (no L-shape)
      // Keep the original end points and direction vectors
      // No mid-point calculation needed
      midX = endX;
      midY = endY;
    }
    
    return {
      startX,
      startY,
      midX,
      midY,
      endX,
      endY,
      dirX,
      dirY
    };
  };

  // Apply a suggested word to the grid
  const applySuggestedWord = (suggestedWord: string) => {
    console.log('\n🎯 === APPLYING SUGGESTED WORD ===');
    console.log('📝 Suggested word:', suggestedWord);
    console.log('📍 Selected cells:', selectedCellsForSuggestions);
    
    if (selectedCellsForSuggestions.length === 0) {
      console.log('❌ No selected cells available');
      return;
    }
    
    // Sort cells by position to ensure correct order
    const sortedCells = [...selectedCellsForSuggestions].sort((a, b) => {
      if (a.row !== b.row) return a.row - b.row;
      return a.col - b.col;
    });
    
    console.log('📋 Sorted cells:', sortedCells);
    console.log('✅ Word already validated by backend, applying suggestion...');
    
    const newGrid = [...grid];
    
    // Apply the word to the selected cells
    for (let i = 0; i < suggestedWord.length && i < sortedCells.length; i++) {
      const letter = suggestedWord[i];
      const cellPos = sortedCells[i];
      
      if (cellPos.row < newGrid.length && cellPos.col < newGrid[cellPos.row].length) {
        if (newGrid[cellPos.row][cellPos.col].type === 'letter') {
          newGrid[cellPos.row][cellPos.col] = {
            type: 'letter',
            value: letter.toUpperCase()
          };
          console.log(`✅ Applied "${letter}" to cell (${cellPos.row}, ${cellPos.col})`);
        }
      }
    }
    
    onGridChange(newGrid);
    
    // Recalculate clues
    const updatedClues = calculateAnswerSequences(newGrid);
    if (onCluesUpdate) {
      onCluesUpdate(updatedClues);
    }
    
    // Clear suggestions and selection
    setSuggestions([]);
    setShowSuggestions(false);
    setSuggestionPosition(null);
    setSelectedCellsForSuggestions([]);
    setIsSelectionMode(false);
    
    console.log('✅ Word applied successfully to selected cells');
    console.log('🎯 === END APPLYING SUGGESTED WORD ===\n');
  };

  const handleCellClick = (row: number, col: number, event?: React.MouseEvent) => {
    // Handle word-to-clue linking mode
    if (isLinkingMode) {
      handleClueCellClickForLinking(row, col);
      return;
    }

    // Handle suggestion cell selection mode
    if (isSelectionMode) {
      console.log('🎯 Cell clicked in selection mode:', row, col);
      const cell = grid[row][col];
      console.log('🎯 Cell type:', cell.type, 'Cell value:', cell.value);
      if (cell.type === 'letter') {
        const cellPos = { row, col };
        const isSelected = selectedCellsForSuggestions.some(pos => pos.row === row && pos.col === col);
        console.log('🎯 Cell already selected:', isSelected);
        
        if (isSelected) {
          // Remove from selection
          console.log('🎯 Removing cell from selection');
          setSelectedCellsForSuggestions(prev => prev.filter(pos => !(pos.row === row && pos.col === col)));
        } else {
          // Add to selection
          console.log('🎯 Adding cell to selection');
          setSelectedCellsForSuggestions(prev => [...prev, cellPos]);
        }
      }
      return; // Don't do normal cell selection in suggestion mode
    }
    
    // Handle multi-select mode
    if (isMultiSelectMode) {
      handleCellSelection(row, col);
      return;
    }
    
    setSelectedCell({ row, col });
    
    // Show suggestions on right-click or Ctrl+click
    if (event && (event.button === 2 || event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      showSuggestionsForCell(row, col, event);
      return;
    }
    
    // Auto-update suggestions when clicking on letter cells
    if (grid[row][col].type === 'letter') {
      updateSuggestionsForCell(row, col, grid);
    }
    
    // If clicking in clue mode, convert the cell to a clue cell
    if (cellType === 'clue' && grid[row][col].type !== 'clue') {
      const newGrid = [...grid];
      newGrid[row][col] = {
        type: 'clue',
        value: ''
      };
      onGridChange(newGrid);
      
      // Calculate and update clues (will be empty until manually linked)
      const updatedClues = calculateAnswerSequences(newGrid);
      if (onCluesUpdate) {
        onCluesUpdate(updatedClues);
      }
      
      // Trigger word validation
      validateAllWords(newGrid);
      
      // Automatically switch back to letter mode after placing clue cell
      setCellType('letter');
    }
    
    // If clicking in clue cell mode, convert the cell to a clue cell for linking
    if (cellType === 'clue-extension' && grid[row][col].type !== 'clue-extension') {
      const newGrid = [...grid];
      newGrid[row][col] = {
        type: 'clue-extension',
        value: '',
        extendedFrom: null // Will be set when merged
      };
      onGridChange(newGrid);
      
      // Automatically switch back to letter mode after placing clue cell
      setCellType('letter');
    }
    
    // If clicking in direction changer mode, toggle direction changer on letter cells
    if (isDirectionChangerMode && grid[row][col].type === 'letter') {
      const newGrid = [...grid];
      const currentCell = newGrid[row][col];
      
      if (currentCell.directionChange) {
        // Remove direction changer
        delete currentCell.directionChange;
      } else {
        // Add direction changer with the selected type
        currentCell.directionChange = directionChangerType;
      }
      
      onGridChange(newGrid);
      
      // Trigger word validation to update with new direction changes
      validateAllWords(newGrid);
    }
  };

  const handleCellInput = (row: number, col: number, value: string) => {
    const newGrid = [...grid];
    if (cellType === 'letter') {
      // Only allow single letters, no spaces or empty strings
      const trimmedValue = value.trim().toUpperCase();
      if (trimmedValue.length > 1) {
        // If more than one character, take only the first one
        const singleChar = trimmedValue.charAt(0);
      newGrid[row][col] = {
        type: 'letter',
          value: singleChar
        };
      } else if (trimmedValue.length === 1) {
        // Single character - allow it
        newGrid[row][col] = {
          type: 'letter',
          value: trimmedValue
        };
      } else {
        // Empty string or just spaces - clear the cell
        newGrid[row][col] = {
          type: 'letter',
          value: ''
        };
      }
      
      // Trigger word validation
      validateAllWords(newGrid);
      
      // Auto-advance to next cell based on typing direction
      if (value.length > 0) {
        let nextRow = row;
        let nextCol = col;
        
        if (typingDirection === 'horizontal') {
          // Move right
          nextCol = col + 1;
        } else {
          // Move down
          nextRow = row + 1;
        }
        
        // Check if the next cell is within grid bounds and is a letter cell
        if (nextRow < grid.length && nextCol < grid[0].length && 
            grid[nextRow] && grid[nextRow][nextCol] && 
            grid[nextRow][nextCol].type === 'letter') {
          
          setTimeout(() => {
            const nextInput = document.querySelector(`[data-row="${nextRow}"][data-col="${nextCol}"] .cell-input`) as HTMLInputElement;
            if (nextInput) {
              nextInput.focus();
            }
          }, 50); // Small delay to ensure the current input is processed
        }
      }
    } else {
      // For clue cells, no arrow direction needed - they're independent
      newGrid[row][col] = {
        type: 'clue',
        value: value
      };
    }
    onGridChange(newGrid);
    
    // Recalculate clues when letter values change
    const updatedClues = calculateAnswerSequences(newGrid);
    if (onCluesUpdate) {
      onCluesUpdate(updatedClues);
    }
    
    // Auto-update suggestions when typing in letter cells
    if (cellType === 'letter') {
      updateSuggestionsForCell(row, col, newGrid);
    }
  };

  const handleCellKeyDown = (row: number, col: number, e: React.KeyboardEvent) => {
    console.log('Key pressed:', e.key, 'on cell:', row, col, 'type:', grid[row][col].type);
    
    // Prevent spaces from being entered
    if (e.key === ' ' || e.key === 'Space') {
      e.preventDefault();
      return;
    }
    
    if (e.key === 'Backspace' || e.key === 'Delete') {
      const cell = grid[row][col];
      console.log('Handling backspace/delete for cell:', cell);
      
      if (cell.type === 'clue') {
        // Show warning for clue cells
        e.preventDefault();
        console.log('Showing confirmation for clue cell removal');
        if (window.confirm('Are you sure you want to remove this clue cell? This will also remove the associated answer sequence.')) {
          console.log('User confirmed clue cell removal');
          removeClueCell(row, col);
          
          // Move to previous cell on backspace
          if (col > 0) {
            const prevCell = document.querySelector(`[data-row="${row}"][data-col="${col - 1}"] .cell-input, [data-row="${row}"][data-col="${col - 1}"] .clue-input`) as HTMLInputElement;
            if (prevCell) prevCell.focus();
          }
        }
      } else if (cell.type === 'letter') {
        // Handle letter cells normally
        console.log('Handling letter cell backspace');
        const newGrid = [...grid];
        newGrid[row][col] = { type: 'letter', value: '' };
        onGridChange(newGrid);
        
        // Move to previous cell on backspace based on typing direction
        if (e.key === 'Backspace') {
          let prevRow = row;
          let prevCol = col;
          
          if (typingDirection === 'horizontal' && col > 0) {
            // Move left
            prevCol = col - 1;
          } else if (typingDirection === 'vertical' && row > 0) {
            // Move up
            prevRow = row - 1;
          }
          
          if (prevRow !== row || prevCol !== col) {
            const prevCell = document.querySelector(`[data-row="${prevRow}"][data-col="${prevCol}"] .cell-input, [data-row="${prevRow}"][data-col="${prevCol}"] .clue-input`) as HTMLInputElement;
            if (prevCell) prevCell.focus();
          }
        }
      }
    } else if (e.key === 'Tab' || e.key === 'Enter') {
      // Move in typing direction
      e.preventDefault();
      let nextRow = row;
      let nextCol = col;
      
      if (typingDirection === 'horizontal') {
        // Move right
        nextCol = col + 1;
      } else {
        // Move down
        nextRow = row + 1;
      }
      
      // Check if the next cell is within grid bounds
      if (nextRow < grid.length && nextCol < grid[0].length) {
        const nextCell = document.querySelector(`[data-row="${nextRow}"][data-col="${nextCol}"] .cell-input, [data-row="${nextRow}"][data-col="${nextCol}"] .clue-input`) as HTMLInputElement;
        if (nextCell) nextCell.focus();
      }
    } else if (e.key === 'ArrowRight' && col < grid[0].length - 1) {
      const nextCell = document.querySelector(`[data-row="${row}"][data-col="${col + 1}"] .cell-input, [data-row="${row}"][data-col="${col + 1}"] .clue-input`) as HTMLInputElement;
      if (nextCell) nextCell.focus();
    } else if (e.key === 'ArrowLeft' && col > 0) {
      const prevCell = document.querySelector(`[data-row="${row}"][data-col="${col - 1}"] .cell-input, [data-row="${row}"][data-col="${col - 1}"] .clue-input`) as HTMLInputElement;
      if (prevCell) prevCell.focus();
    } else if (e.key === 'ArrowDown' && row < grid.length - 1) {
      const nextCell = document.querySelector(`[data-row="${row + 1}"][data-col="${col}"] .cell-input, [data-row="${row + 1}"][data-col="${col}"] .clue-input`) as HTMLInputElement;
      if (nextCell) nextCell.focus();
    } else if (e.key === 'ArrowUp' && row > 0) {
      const prevCell = document.querySelector(`[data-row="${row - 1}"][data-col="${col}"] .clue-input, [data-row="${row - 1}"][data-col="${col}"] .cell-input`) as HTMLInputElement;
      if (prevCell) prevCell.focus();
    }
  };

  const clearGrid = () => {
    const newGrid = grid.map(row => row.map(() => ({ type: 'letter', value: '' })));
    onGridChange(newGrid);
  };

  const fillGridRandomly = () => {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const newGrid = grid.map(row => 
      row.map(() => ({ 
        type: 'letter', 
        value: letters[Math.floor(Math.random() * letters.length)] 
      }))
    );
    onGridChange(newGrid);
  };

  const getArrowSymbol = (direction: string) => {
    switch (direction) {
      case 'up': return '↗';
      case 'down': return '↘';
      case 'left': return '↙';
      case 'right': return '→';
      case 'up-right': return '↑→';
      case 'down-right': return '↓→';
      case 'right-down': return '→↓';
      case 'left-down': return '←↓';
      default: return '→';
    }
  };

  // Calculate answer sequences from clue cells
  const calculateAnswerSequences = (grid: GridCell[][]) => {
    const clues: Array<{
      id: string;
      text: string;
      answer: string;
      direction: 'across' | 'down';
      startRow: number;
      startCol: number;
      length: number;
      clueCellRow: number;
      clueCellCol: number;
      answerCells: Array<{ row: number; col: number }>;
    }> = [];

    // Process manually linked word-clue connections
    for (const [wordKey, connection] of wordClueConnections) {
      const clueRow = connection.clueRow;
      const clueCol = connection.clueCol;
      const wordStartRow = connection.wordStartRow;
      const wordStartCol = connection.wordStartCol;
      const direction = connection.direction;
      
      const clueCell = grid[clueRow][clueCol];
      if (clueCell.type === 'clue' && clueCell.value.trim()) {
        const clueId = `clue-${clueRow}-${clueCol}`;
        const answerDirection: 'across' | 'down' = direction === 'horizontal' ? 'across' : 'down';
          let answerCells: Array<{ row: number; col: number }> = [];
          let answer = '';

        // Calculate answer sequence based on the linked word
        if (direction === 'horizontal') {
          // Horizontal word - go right from start position
          let currentCol = wordStartCol;
          while (currentCol >= 0 && currentCol < grid[wordStartRow].length && grid[wordStartRow][currentCol].type === 'letter') {
            answerCells.push({ row: wordStartRow, col: currentCol });
            answer += grid[wordStartRow][currentCol].value || '';
            currentCol++;
          }
        } else {
          // Vertical word - go down from start position
          let currentRow = wordStartRow;
          while (currentRow >= 0 && currentRow < grid.length && grid[currentRow][wordStartCol].type === 'letter') {
            answerCells.push({ row: currentRow, col: wordStartCol });
            answer += grid[currentRow][wordStartCol].value || '';
            currentRow++;
          }
          }

          if (answerCells.length > 0) {
            clues.push({
              id: clueId,
            text: clueCell.value,
              answer: answer,
            direction: answerDirection,
            startRow: wordStartRow,
            startCol: wordStartCol,
              length: answerCells.length,
            clueCellRow: clueRow,
            clueCellCol: clueCol,
            answerCells: answerCells
          });
        }
      }
    }

    return clues;
  };

  // Check if a cell is part of an answer sequence
  const isAnswerCell = (row: number, col: number) => {
    const clues = calculateAnswerSequences(grid);
    return clues.some(clue => 
      clue.answerCells.some(cell => cell.row === row && cell.col === col)
    );
  };

  // Check if the puzzle is valid for saving
  const hasValidPuzzle = () => {
    // Check if the grid has any meaningful content
    const hasClueCells = grid.some(row => row.some(cell => cell.type === 'clue'));
    const hasClueExtensions = grid.some(row => row.some(cell => cell.type === 'clue-extension'));
    const hasLetterCells = grid.some(row => row.some(cell => cell.type === 'letter' && cell.value.trim() !== ''));
    
    console.log('hasValidPuzzle check:', {
      hasClueCells,
      hasClueExtensions,
      hasLetterCells,
      grid: grid
    });
    
    // Allow saving if there are either clue cells (including extensions) OR letter cells with content
    const isValid = hasClueCells || hasClueExtensions || hasLetterCells;
    console.log('Puzzle is valid:', isValid);
    return isValid;
  };

  // Handle save puzzle button click
  const handleSavePuzzle = () => {
    if (hasValidPuzzle()) {
      setShowSaveModal(true);
    }
  };

  // View saved puzzles
  const handleViewSavedPuzzles = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/puzzles');
      if (response.ok) {
        const result = await response.json();
        setSavedPuzzles(result.data);
        setShowSavedPuzzlesModal(true);
      } else {
        throw new Error('Failed to fetch puzzles');
      }
    } catch (error) {
      console.error('Error fetching saved puzzles:', error);
      alert('Failed to fetch saved puzzles. Please try again.');
    }
  };

  // Load a saved puzzle into the editor
  const handleLoadPuzzle = async (puzzleId: number) => {
    try {
      const response = await fetch(`http://localhost:3001/api/puzzles/${puzzleId}`);
      if (response.ok) {
        const result = await response.json();
        const puzzle = result.data;
        
        console.log('Loading puzzle:', puzzle);
        
        // Handle grid data - might already be parsed or might be a string
        let gridData;
        try {
          if (typeof puzzle.grid_data === 'string') {
            gridData = JSON.parse(puzzle.grid_data);
          } else {
            gridData = puzzle.grid_data;
          }
        } catch (parseError) {
          console.error('Error parsing grid data:', parseError);
          throw new Error('Failed to parse puzzle grid data');
        }
        
        console.log('Parsed grid data:', gridData);
        
        // Update the grid with the loaded puzzle
        onGridChange(gridData);
        
        // Let the frontend recalculate clues from the grid data
        // This ensures the clues are in the correct format
        const recalculatedClues = calculateAnswerSequences(gridData);
        if (onCluesUpdate) {
          onCluesUpdate(recalculatedClues);
        }
        
        // Set the puzzle metadata for saving
        setPuzzleTitle(puzzle.title);
        setPuzzleDescription(puzzle.description || '');
        setPuzzleDifficulty(puzzle.difficulty);
        
        // Close the modal
        setShowSavedPuzzlesModal(false);
        
        // Show success message
        alert(`Puzzle "${puzzle.title}" loaded successfully!`);
      } else {
        throw new Error('Failed to load puzzle');
      }
    } catch (error) {
      console.error('Error loading puzzle:', error);
      alert('Failed to load puzzle. Please try again.');
    }
  };

  // Delete a saved puzzle
  const handleDeletePuzzle = async (puzzleId: number, puzzleTitle: string) => {
    if (confirm(`Are you sure you want to delete "${puzzleTitle}"? This action cannot be undone.`)) {
      try {
        const response = await fetch(`http://localhost:3001/api/puzzles/${puzzleId}`, {
          method: 'DELETE'
        });
        
        if (response.ok) {
          // Remove the puzzle from the local state
          setSavedPuzzles(prev => prev.filter(p => p.id !== puzzleId));
          alert(`Puzzle "${puzzleTitle}" deleted successfully!`);
        } else {
          throw new Error('Failed to delete puzzle');
        }
      } catch (error) {
        console.error('Error deleting puzzle:', error);
        alert('Failed to delete puzzle. Please try again.');
      }
    }
  };

  // Save puzzle to backend
  const savePuzzleToBackend = async () => {
    try {
      const puzzleData = {
        title: puzzleTitle || 'Untitled Arroword Puzzle',
        description: puzzleDescription || '',
        difficulty: puzzleDifficulty,
        grid: grid,
        clues: calculateAnswerSequences(grid),
        gridSize: { rows: grid.length, cols: grid[0].length },
        createdAt: new Date().toISOString()
      };

      const response = await fetch('http://localhost:3001/api/puzzles', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(puzzleData),
      });

      if (response.ok) {
        const savedPuzzle = await response.json();
        console.log('Saved puzzle response:', savedPuzzle);
        
        // Use the title from the response data, or fall back to the input title
        const puzzleTitle = savedPuzzle.data?.title || savedPuzzle.title || puzzleTitle || 'Untitled Puzzle';
        alert(`Puzzle "${puzzleTitle}" saved successfully!`);
        
        setShowSaveModal(false);
        setPuzzleTitle('');
        setPuzzleDescription('');
        setPuzzleDifficulty('medium');
      } else {
        throw new Error('Failed to save puzzle');
      }
    } catch (error) {
      console.error('Error saving puzzle:', error);
      alert('Failed to save puzzle. Please try again.');
    }
  };

  // Get arrow path for visual display
  const getArrowPath = (clueRow: number, clueCol: number, direction: string) => {
    const firstCell = getFirstAnswerCell(clueRow, clueCol, direction);
    if (!firstCell) return null;

    const clueRect = document.querySelector(`[data-row="${clueRow}"][data-col="${clueCol}"]`)?.getBoundingClientRect();
    const firstCellRect = document.querySelector(`[data-row="${firstCell.row}"][data-col="${firstCell.col}"]`)?.getBoundingClientRect();
    
    if (!clueRect || !firstCellRect) return null;

    const gridContainer = document.querySelector('.grid-container')?.getBoundingClientRect();
    if (!gridContainer) return null;

    // Calculate positions with margins inside cells
    let clueX, clueY, firstX, firstY, intermediateX, intermediateY;
    const margin = 8; // Margin from cell borders
    
    if (['right', 'up-right', 'down-right'].includes(direction)) {
      // Arrow goes right - start from right edge of clue, end at left edge of answer
      clueX = clueRect.left - gridContainer.left + clueRect.width;
      clueY = clueRect.top - gridContainer.top + clueRect.height / 2;
      firstX = firstCellRect.left - gridContainer.left + margin;
      firstY = firstCellRect.top - gridContainer.top + firstCellRect.height / 2;
      
      // For compound directions, calculate intermediate point with proper margins
      if (['up-right', 'down-right'].includes(direction)) {
        // Start 20% from the border inside the clue cell
        clueX = clueRect.left - gridContainer.left + clueRect.width * 0.8;
        // Turn in the middle of the target cell (cell above/below)
        intermediateX = clueX;
        intermediateY = firstCellRect.top - gridContainer.top + firstCellRect.height / 2;
      }
    } else if (['left'].includes(direction)) {
      // Arrow goes left - start from left edge of clue, end at right edge of answer
      clueX = clueRect.left - gridContainer.left;
      clueY = clueRect.top - gridContainer.top + clueRect.height / 2;
      firstX = firstCellRect.left - gridContainer.left + firstCellRect.width - margin;
      firstY = firstCellRect.top - gridContainer.top + firstCellRect.height / 2;
    } else if (['down', 'right-down', 'left-down'].includes(direction)) {
      // Arrow goes down - start from bottom edge of clue, end at top edge of answer
      clueX = clueRect.left - gridContainer.left + clueRect.width / 2;
      clueY = clueRect.top - gridContainer.top + clueRect.height;
      firstX = firstCellRect.left - gridContainer.left + firstCellRect.width / 2;
      firstY = firstCellRect.top - gridContainer.top + margin;
      
      // For compound directions, calculate intermediate point with proper margins
      if (['right-down', 'left-down'].includes(direction)) {
        // Start 20% from the border inside the clue cell
        if (direction === 'right-down') {
          clueX = clueRect.left - gridContainer.left + clueRect.width * 0.8;
        } else {
          clueX = clueRect.left - gridContainer.left + clueRect.width * 0.2;
        }
        // Turn in the middle of the target cell (cell to the side)
        intermediateX = firstCellRect.left - gridContainer.left + firstCellRect.width / 2;
        intermediateY = clueY;
      }
    } else if (['up'].includes(direction)) {
      // Arrow goes up - start from top edge of clue, end at bottom edge of answer
      clueX = clueRect.left - gridContainer.left + clueRect.width / 2;
      clueY = clueRect.top - gridContainer.top;
      firstX = firstCellRect.left - gridContainer.left + firstCellRect.width / 2;
      firstY = firstCellRect.top - gridContainer.top + firstCellRect.height - margin;
    }

    return { 
      startX: clueX, 
      startY: clueY, 
      endX: firstX, 
      endY: firstY,
      intermediateX,
      intermediateY,
      hasIntermediate: ['up-right', 'down-right', 'right-down', 'left-down'].includes(direction)
    };
  };

  // Get the first answer cell position based on clue cell and arrow direction
  const getFirstAnswerCell = (clueRow: number, clueCol: number, direction: 'up' | 'down' | 'left' | 'right' | 'up-right' | 'down-right' | 'right-down' | 'left-down') => {
    let firstRow = clueRow;
    let firstCol = clueCol;
    
    switch (direction) {
      case 'up':
        firstRow = clueRow - 1;
        break;
      case 'down':
        firstRow = clueRow + 1;
        break;
      case 'left':
        firstCol = clueCol - 1;
        break;
      case 'right':
        firstCol = clueCol + 1;
        break;
      case 'up-right':
        firstRow = clueRow - 1;
        firstCol = clueCol + 1;
        break;
      case 'down-right':
        firstRow = clueRow + 1;
        firstCol = clueCol + 1;
        break;
      case 'right-down':
        firstRow = clueRow + 1;
        firstCol = clueCol + 1;
        break;
      case 'left-down':
        firstRow = clueRow + 1;
        firstCol = clueCol - 1;
        break;
    }
    
    // Check if the calculated position is within grid bounds
    if (firstRow >= 0 && firstRow < grid.length && firstCol >= 0 && firstCol < grid[0].length) {
      return { row: firstRow, col: firstCol };
    }
    
    return null;
  };

  // Remove a clue cell and convert it back to a letter cell
  const removeClueCell = (row: number, col: number) => {
    const newGrid = [...grid];
    newGrid[row][col] = { type: 'letter', value: '' };
    
    // Also remove any clue extensions that were extended from this cell
    for (let r = 0; r < newGrid.length; r++) {
      for (let c = 0; c < newGrid[r].length; c++) {
        if (newGrid[r][c].type === 'clue-extension' && 
            newGrid[r][c].extendedFrom?.row === row && 
            newGrid[r][c].extendedFrom?.col === col) {
          newGrid[r][c] = { type: 'letter', value: '' };
        }
      }
    }
    
    onGridChange(newGrid);
    
    // Recalculate clues
    const updatedClues = calculateAnswerSequences(newGrid);
    if (onCluesUpdate) {
      onCluesUpdate(updatedClues);
    }
    
    // Close context menu
    setContextMenu(null);
  };
  
  // Remove a clue extension cell and convert it back to a letter cell
  const removeClueExtension = (row: number, col: number) => {
    const newGrid = [...grid];
    newGrid[row][col] = { type: 'letter', value: '' };
    
    onGridChange(newGrid);
    
    // Recalculate clues
    const updatedClues = calculateAnswerSequences(newGrid);
    if (onCluesUpdate) {
      onCluesUpdate(updatedClues);
    }
  };

  // Handle right-click to show context menu
  const handleCellRightClick = (e: React.MouseEvent, row: number, col: number) => {
    e.preventDefault();
    const cell = grid[row][col];
    if (cell.type === 'clue' || cell.type === 'clue-extension') {
      setContextMenu({ row, col, x: e.clientX, y: e.clientY });
    }
  };

  // Handle context menu actions
  const handleContextMenuAction = (action: 'remove' | 'edit') => {
    if (contextMenu) {
      if (action === 'remove') {
        const cell = grid[contextMenu.row][contextMenu.col];
        if (cell.type === 'clue') {
          removeClueCell(contextMenu.row, contextMenu.col);
        } else if (cell.type === 'clue-extension') {
          removeClueExtension(contextMenu.row, contextMenu.col);
        }
      }
      // TODO: Add edit functionality if needed
      setContextMenu(null);
    }
  };

  // Remove all clue cells from the grid
  const removeAllClueCells = () => {
    const newGrid = grid.map(row => 
      row.map(cell => 
        (cell.type === 'clue' || cell.type === 'clue-extension') ? { type: 'letter', value: '' } : cell
      )
    );
    onGridChange(newGrid);
    
    // Recalculate clues
    const updatedClues = calculateAnswerSequences(newGrid);
    if (onCluesUpdate) {
      onCluesUpdate(updatedClues);
    }
  };

  // Close context menu when clicking outside
  
  // Toggle multi-select mode for clue merging
  const toggleMultiSelectMode = () => {
    setIsMultiSelectMode(!isMultiSelectMode);
    if (!isMultiSelectMode) {
      setSelectedClueCells([]);
    }
  };
  
  // Handle cell selection for merging
  const handleCellSelection = (row: number, col: number) => {
    if (!isMultiSelectMode) return;
    
    const cell = grid[row][col];
    if (cell.type === 'clue' || cell.type === 'clue-extension') {
      const isAlreadySelected = selectedClueCells.some(
        selected => selected.row === row && selected.col === col
      );
      
      if (isAlreadySelected) {
        // Deselect the cell
        setSelectedClueCells(prev => 
          prev.filter(selected => !(selected.row === row && selected.col === col))
        );
      } else {
        // Select the cell
        setSelectedClueCells(prev => [...prev, { row, col }]);
      }
    }
  };
  
  // Handle mouse move during drag
  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !dragStart || !dragDirection) return;
    
    // Find the cell under the mouse
    const target = document.elementFromPoint(e.clientX, e.clientY);
    const cellElement = target?.closest('[data-row][data-col]');
    
    if (cellElement) {
      const row = parseInt(cellElement.getAttribute('data-row') || '0');
      const col = parseInt(cellElement.getAttribute('data-col') || '0');
      
      // Calculate extension preview based on direction
      const preview = calculateExtensionPreview(dragStart.row, dragStart.col, dragDirection, row, col);
      setDragPreview(preview);
    }
  };
  
  // Calculate which cells would be extended based on drag direction and current mouse position
  const calculateExtensionPreview = (startRow: number, startCol: number, direction: string, currentRow: number, currentCol: number): Array<{ row: number; col: number }> => {
    const preview: Array<{ row: number; col: number }> = [];
    
    if (direction === 'right') {
      // Extend horizontally to the right
      for (let col = startCol + 1; col <= currentCol; col++) {
        if (col < grid[0].length) {
          preview.push({ row: startRow, col });
        }
      }
    } else if (direction === 'left') {
      // Extend horizontally to the left
      for (let col = startCol - 1; col >= currentCol; col--) {
        if (col >= 0) {
          preview.push({ row: startRow, col });
        }
      }
    } else if (direction === 'down') {
      // Extend vertically down
      for (let row = startRow + 1; row <= currentRow; row++) {
        if (row < grid.length) {
          preview.push({ row, col: startCol });
        }
      }
    } else if (direction === 'up') {
      // Extend vertically up
      for (let row = startRow - 1; row >= currentRow; row--) {
        if (row >= 0) {
          preview.push({ row, col: startCol });
        }
      }
    }
    
    return preview;
  };
  
  // Get all cells that are part of the same clue area (main clue + extensions)
  const getConnectedClueCells = (row: number, col: number): Array<{ row: number; col: number; type: string }> => {
    const connected: Array<{ row: number; col: number; type: string }> = [];
    const cell = grid[row][col];
    
    if (cell.type === 'clue') {
      // Add the main clue cell
      connected.push({ row, col, type: 'clue' });
      
      // Find all extensions that reference this clue
      for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[r].length; c++) {
          if (grid[r][c].type === 'clue-extension' && 
              grid[r][c].extendedFrom?.row === row && 
              grid[r][c].extendedFrom?.col === col) {
            connected.push({ row: r, col: c, type: 'clue-extension' });
          }
        }
      }
    } else if (cell.type === 'clue-extension' && cell.extendedFrom) {
      // Add the main clue cell
      connected.push({ row: cell.extendedFrom.row, col: cell.extendedFrom.col, type: 'clue' });
      
      // Add this extension
      connected.push({ row, col, type: 'clue-extension' });
      
      // Find all other extensions that reference the same clue
      for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[r].length; c++) {
          if (grid[r][c].type === 'clue-extension' && 
              grid[r][c].extendedFrom?.row === cell.extendedFrom.row && 
              grid[r][c].extendedFrom?.col === cell.extendedFrom.col &&
              !(r === row && c === col)) {
            connected.push({ row: r, col: c, type: 'clue-extension' });
          }
        }
      }
    }
    
    return connected;
  };
  
  // Merge selected clue cells
  const mergeSelectedClueCells = () => {
    if (selectedClueCells.length < 2) return;
    
    // Find the main clue cell (one with arrow direction)
    const mainClue = selectedClueCells.find(({ row, col }) => 
      grid[row][col].type === 'clue' && grid[row][col].arrowDirection
    );
    
    if (!mainClue) {
      alert('Please select at least one clue cell with an arrow direction as the main clue.');
      return;
    }
    
    const newGrid = [...grid];
    
    // Convert other selected cells to extensions
    selectedClueCells.forEach(({ row, col }) => {
      if (row !== mainClue.row || col !== mainClue.col) {
        if (newGrid[row][col].type === 'clue' || newGrid[row][col].type === 'clue-extension') {
          newGrid[row][col] = {
            type: 'clue-extension',
            value: '',
            extendedFrom: { row: mainClue.row, col: mainClue.col }
          };
          console.log(`Converted cell (${row}, ${col}) to extension, extendedFrom: (${mainClue.row}, ${mainClue.col})`);
        }
      }
    });
    
    console.log('Grid after merge:', newGrid);
    onGridChange(newGrid);
    
    // Recalculate clues
    const updatedClues = calculateAnswerSequences(newGrid);
    if (onCluesUpdate) {
      onCluesUpdate(updatedClues);
    }
    
    // Reset selection
    setSelectedClueCells([]);
    setIsMultiSelectMode(false);
    
    alert(`Clue cells merged successfully! Created ${selectedClueCells.length - 1} extension(s) from main clue at (${mainClue.row}, ${mainClue.col})`);
  };
  
  // Handle mouse up to complete the extension
  const handleMouseUp = () => {
    if (isDragging && dragStart && dragDirection && dragPreview.length > 0) {
      // Convert preview cells to extension cells
      const newGrid = [...grid];
      
      dragPreview.forEach(({ row, col }) => {
        if (newGrid[row][col].type === 'letter') {
          newGrid[row][col] = {
            type: 'clue-extension',
            value: '',
            extendedFrom: { row: dragStart.row, col: dragStart.col }
          };
        }
      });
      
      onGridChange(newGrid);
      
      // Recalculate clues
      const updatedClues = calculateAnswerSequences(newGrid);
      if (onCluesUpdate) {
        onCluesUpdate(updatedClues);
      }
    }
    
    // Reset drag state
    setIsDragging(false);
    setDragStart(null);
    setDragDirection(null);
    setDragPreview([]);
  };
  const handleClickOutside = () => {
    if (contextMenu) {
      setContextMenu(null);
    }
  };

  // Add click outside listener
  React.useEffect(() => {
    if (contextMenu) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [contextMenu]);

  // Start editing clue text
  const startEditingClue = (clueId: string, currentText: string) => {
    setEditingClueId(clueId);
    setEditingClueText(currentText);
  };

  // Save edited clue text
  const saveClueText = (clueId: string) => {
    const newGrid = [...grid];
    
    // Find the clue cell and update its text
    for (let row = 0; row < newGrid.length; row++) {
      for (let col = 0; col < newGrid[row].length; col++) {
        const cell = newGrid[row][col];
        if (cell.type === 'clue' && `clue-${row}-${col}` === clueId) {
          newGrid[row][col] = {
            ...cell,
            value: editingClueText
          };
          break;
        }
      }
    }
    
    onGridChange(newGrid);
    
    // Recalculate clues
    const updatedClues = calculateAnswerSequences(newGrid);
    if (onCluesUpdate) {
      onCluesUpdate(updatedClues);
    }
    
    // Stop editing
    setEditingClueId(null);
    setEditingClueText('');
  };

  // Cancel editing clue text
  const cancelEditingClue = () => {
    setEditingClueId(null);
    setEditingClueText('');
  };

  return (
    <div className="grid-editor">
      <div className="grid-controls">
        <div className="control-group">
          <label>Cell Type:</label>
          <div className="cell-type-buttons">
            <button 
              className={`btn btn-sm ${cellType === 'letter' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setCellType('letter')}
            >
              Letter
            </button>
            <button 
              className={`btn btn-sm ${cellType === 'clue' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setCellType('clue')}
              title="Create independent clue cells that can be linked to words"
            >
              Clue
            </button>
            <button 
              className={`btn btn-sm ${cellType === 'clue-extension' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setCellType('clue-extension')}
              title="Create clue extensions for multi-part clues"
            >
              Clue Extension
            </button>
          </div>
        </div>
        
        <div className="control-group">
          <label>🎯 DIRECTION CHANGER:</label>
          <div className="direction-changer-controls">
            {(() => { console.log('🔍 Direction Changer controls rendering, isDirectionChangerMode:', isDirectionChangerMode); return null; })()}
            <button 
              className={`btn btn-sm ${isDirectionChangerMode ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => {
                console.log('🔍 Direction Changer button clicked, current mode:', isDirectionChangerMode);
                setIsDirectionChangerMode(!isDirectionChangerMode);
              }}
              title="Toggle direction changer mode - click on letter cells to add/remove direction changers"
              style={{ 
                fontSize: '14px', 
                fontWeight: 'bold',
                padding: '8px 16px',
                border: '2px solid #007bff'
              }}
            >
              {isDirectionChangerMode ? '🚫 Exit Direction Changer' : '🎯 Add Direction Changer'}
            </button>
            {isDirectionChangerMode && (
              <div className="direction-changer-types">
                <button 
                  className={`btn btn-sm ${directionChangerType === 'horizontal-to-vertical' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => {
                    console.log('🔍 H→V button clicked');
                    setDirectionChangerType('horizontal-to-vertical');
                  }}
                  title="Horizontal to Vertical (↴)"
                  style={{ 
                    fontSize: '16px', 
                    fontWeight: 'bold',
                    padding: '10px 20px',
                    border: '2px solid #28a745'
                  }}
                >
                  ↴ H→V
                </button>
                <button 
                  className={`btn btn-sm ${directionChangerType === 'vertical-to-horizontal' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => {
                    console.log('🔍 V→H button clicked');
                    setDirectionChangerType('vertical-to-horizontal');
                  }}
                  title="Vertical to Horizontal (↳)"
                  style={{ 
                    fontSize: '16px', 
                    fontWeight: 'bold',
                    padding: '10px 20px',
                    border: '2px solid #28a745'
                  }}
                >
                  ↳ V→H
                </button>
              </div>
            )}
          </div>
        </div>
        
        <div className="control-group">
          <button 
            className="btn btn-success"
            onClick={handleSavePuzzle}
            disabled={!hasValidPuzzle()}
          >
            💾 Save Puzzle
          </button>
          <button 
            className="btn btn-info"
            onClick={handleViewSavedPuzzles}
            style={{ marginLeft: '10px' }}
          >
            📚 View Saved Puzzles
          </button>
          <button 
            className={`btn ${isMultiSelectMode ? 'btn-warning' : 'btn-secondary'}`}
            onClick={toggleMultiSelectMode}
            style={{ marginLeft: '10px' }}
          >
            {isMultiSelectMode ? '🔗 Multi-Select Active' : '🔗 Multi-Select'}
          </button>
          
          <button 
            className={`btn ${isSelectionMode ? 'btn-warning' : 'btn-secondary'}`}
            onClick={() => setIsSelectionMode(!isSelectionMode)}
            style={{ marginLeft: '10px' }}
          >
            {isSelectionMode ? '🎯 Select Cells Active' : '🎯 Select Cells'}
          </button>
          
          <button 
            className="btn btn-info"
            onClick={() => {
              console.log('🔍 Manual validation trigger');
              validateAllWords(grid);
            }}
            style={{ marginLeft: '10px' }}
          >
            🔍 Validate Words
          </button>
        </div>

        <div className="control-group">
          <label>Typing Direction:</label>
          <div className="typing-direction-buttons">
            <button 
              className={`btn btn-sm ${typingDirection === 'horizontal' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setTypingDirection('horizontal')}
            >
              → Horizontal
            </button>
            <button 
              className={`btn btn-sm ${typingDirection === 'vertical' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setTypingDirection('vertical')}
            >
              ↓ Vertical
            </button>
          </div>
        </div>


        <div className="control-group">
          <button className="btn btn-secondary" onClick={clearGrid}>
            Clear Grid
          </button>
          <button className="btn btn-secondary" onClick={fillGridRandomly}>
            Fill Random
          </button>
          <button className="btn btn-secondary" onClick={removeAllClueCells}>
            Remove All Clues
          </button>
          <button 
            className={`btn ${isValidating ? 'btn-warning' : 'btn-info'}`} 
            onClick={() => validateAllWords(grid)}
            disabled={isValidating}
          >
            {isValidating ? 'Validating...' : 'Validate Words'}
          </button>
        </div>

        <div className="grid-info">
          Grid: {grid.length} × {grid[0].length}
        </div>
      </div>

      <div className="grid-and-suggestions">
      <div className="grid-container">
        <svg className="arrow-overlay" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 10 }}>
          {grid.map((row, rowIndex) => 
            row.map((cell, colIndex) => {
              if (cell.type === 'clue' && cell.arrowDirection) {
                const arrowPath = getArrowPath(rowIndex, colIndex, cell.arrowDirection);
                if (arrowPath) {
                  const { startX, startY, endX, endY } = arrowPath;
                  const isHorizontal = ['right', 'up', 'down', 'up-right', 'down-right'].includes(cell.arrowDirection);
                  
                  return (
                    <g key={`arrow-${rowIndex}-${colIndex}`}>
                      {arrowPath.hasIntermediate ? (
                        // Bent diagonal arrows for compound directions
                        <>
                          {cell.arrowDirection === 'up-right' && (
                            // Up+Right: Go up first, then right
                            <>
                              <line
                                x1={startX}
                                y1={startY}
                                x2={startX}
                                y2={arrowPath.intermediateY}
                                stroke="#333"
                                strokeWidth="1"
                              />
                              <line
                                x1={startX}
                                y1={arrowPath.intermediateY}
                                x2={endX}
                                y2={endY}
                                stroke="#333"
                                strokeWidth="1"
                                markerEnd="url(#arrowhead)"
                              />
                            </>
                          )}
                          {cell.arrowDirection === 'down-right' && (
                            // Down+Right: Go down first, then right
                            <>
                              <line
                                x1={startX}
                                y1={startY}
                                x2={startX}
                                y2={arrowPath.intermediateY}
                                stroke="#333"
                                strokeWidth="1"
                              />
                              <line
                                x1={startX}
                                y1={arrowPath.intermediateY}
                                x2={endX}
                                y2={endY}
                                stroke="#333"
                                strokeWidth="1"
                                markerEnd="url(#arrowhead)"
                              />
                            </>
                          )}
                          {cell.arrowDirection === 'right-down' && (
                            // Right+Down: Go right first, then down
                            <>
                              <line
                                x1={startX}
                                y1={startY}
                                x2={arrowPath.intermediateX}
                                y2={startY}
                                stroke="#333"
                                strokeWidth="1"
                              />
                              <line
                                x1={arrowPath.intermediateX}
                                y1={startY}
                                x2={endX}
                                y2={endY}
                                stroke="#333"
                                strokeWidth="1"
                                markerEnd="url(#arrowhead)"
                              />
                            </>
                          )}
                          {cell.arrowDirection === 'left-down' && (
                            // Left+Down: Go left first, then down
                            <>
                              <line
                                x1={startX}
                                y1={startY}
                                x2={arrowPath.intermediateX}
                                y2={startY}
                                stroke="#333"
                                strokeWidth="1"
                              />
                              <line
                                x1={arrowPath.intermediateX}
                                y1={startY}
                                x2={endX}
                                y2={endY}
                                stroke="#333"
                                strokeWidth="1"
                                markerEnd="url(#arrowhead)"
                              />
                            </>
                          )}
                        </>
                      ) : (
                        // Straight arrows for simple directions
                        <line
                          x1={startX}
                          y1={startY}
                          x2={endX}
                          y2={endY}
                          stroke="#333"
                          strokeWidth="1"
                          markerEnd="url(#arrowhead)"
                        />
                      )}
                    </g>
                  );
                }
              }
              return null;
            })
          )}
                      <defs>
              <marker
                id="arrowhead"
                markerWidth="8"
                markerHeight="5"
                refX="7"
                refY="2.5"
                orient="auto"
              >
                <polygon points="0 0, 8 2.5, 0 5" fill="#333" />
              </marker>
            </defs>
        </svg>
        

        
        <div className="grid">
          {/* Arrow overlay for word-clue connections */}
          <svg 
            className="arrow-overlay" 
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
              zIndex: 5
            }}
          >
            {Array.from(wordClueConnections.values()).map((connection, index) => {
              const arrowPath = calculateArrowPath(
                connection.clueRow, 
                connection.clueCol, 
                connection.wordStartRow, 
                connection.wordStartCol,
                connection.direction
              );
              
              // Create L-shaped path using SVG path element
              const pathData = `M ${arrowPath.startX} ${arrowPath.startY} L ${arrowPath.midX} ${arrowPath.midY} L ${arrowPath.endX} ${arrowPath.endY}`;
              
              return (
                <g key={index}>
                  {/* L-shaped arrow path */}
                  <path
                    d={pathData}
                    stroke="#007bff"
                    strokeWidth="2"
                    strokeLinecap="butt"
                    strokeLinejoin="miter"
                    fill="none"
                  />
                  {/* Arrow head */}
                  <polygon
                    points={`
                      ${arrowPath.endX + arrowPath.dirX * 6},${arrowPath.endY + arrowPath.dirY * 6}
                      ${arrowPath.endX - arrowPath.dirX * 3 - arrowPath.dirY * 3},${arrowPath.endY - arrowPath.dirY * 3 + arrowPath.dirX * 3}
                      ${arrowPath.endX - arrowPath.dirX * 3 + arrowPath.dirY * 3},${arrowPath.endY - arrowPath.dirY * 3 - arrowPath.dirX * 3}
                    `}
                    fill="#007bff"
                  />
                </g>
              );
            })}
          </svg>
          
          {grid.map((row, rowIndex) => (
            <div key={rowIndex} className="grid-row">
              {row.map((cell, colIndex) => (
                <div
                  key={`${rowIndex}-${colIndex}`}
                  className={`grid-cell ${cell.type} ${selectedCell?.row === rowIndex && selectedCell?.col === colIndex ? 'selected' : ''} ${isAnswerCell(rowIndex, colIndex) ? 'answer-cell' : ''} ${cell.type === 'clue' && getConnectedClueCells(rowIndex, colIndex).some(c => c.type === 'clue-extension') ? 'has-extensions' : ''} ${selectedClueCells.some(selected => selected.row === rowIndex && selected.col === colIndex) ? 'multi-selected' : ''} ${selectedCellsForSuggestions.some(selected => selected.row === rowIndex && selected.col === colIndex) ? 'suggestion-selected' : ''} ${cell.type === 'letter' && cell.directionChange ? 'has-direction-changer' : ''}`}
                  data-direction-change={cell.type === 'letter' && cell.directionChange ? cell.directionChange : undefined}
                  onClick={(e) => handleCellClick(rowIndex, colIndex, e)}
                  onContextMenu={(e) => handleCellRightClick(e, rowIndex, colIndex)}
                  data-row={rowIndex}
                  data-col={colIndex}
                >
                  {cell.type === 'letter' ? (
                    <div className="letter-cell-container">
                      <input
                        type="text"
                        maxLength={1}
                        value={cell.value}
                        onChange={(e) => handleCellInput(rowIndex, colIndex, e.target.value)}
                        onKeyDown={(e) => handleCellKeyDown(rowIndex, colIndex, e)}
                        className="cell-input"
                        placeholder=""
                      />
                      {cell.value && (
                        <div className="validation-indicator">
                          {(() => {
                            const validation = getCellValidationStatus(rowIndex, colIndex);
                            
                            
                            if (validation) {
                              const { horizontal, vertical } = validation;
                              
                              // Debug KRYOLAN validation display
                              if (horizontal.word === 'KRYOLAN' || vertical.word === 'KRYOLAN') {
                                console.log(`🚨 KRYOLAN UI RENDER at (${rowIndex}, ${colIndex}):`, {
                                  horizontal,
                                  vertical,
                                  cellValue: cell.value
                                });
                              }
                              
                              // Debug IAKTTA validation display
                              if (horizontal.word === 'IAKTTA' || vertical.word === 'IAKTTA') {
                                console.log(`🚨 IAKTTA UI RENDER at (${rowIndex}, ${colIndex}):`, {
                                  horizontal,
                                  vertical,
                                  cellValue: cell.value
                                });
                              }
                              
                              // If both validations are null (no complete words), show no indicator
                              if (horizontal.valid === null && vertical.valid === null) {
                                return null;
                              }
                              
                              // Always show both icons when both horizontal and vertical words exist
                              const horizontalIcon = horizontal.valid === true ? '✓' : horizontal.valid === false ? '✗' : horizontal.valid === 'extendable' ? '!' : null;
                              const verticalIcon = vertical.valid === true ? '✓' : vertical.valid === false ? '✗' : vertical.valid === 'extendable' ? '!' : null;
                              
                              // If we have both horizontal and vertical validations, show them both
                              if (horizontalIcon && verticalIcon) {
                                return (
                                  <div className="dual-validation">
                                    <span className={`validation-horizontal ${
                                      horizontal.valid === true ? 'validation-valid' : 
                                      horizontal.valid === false ? 'validation-invalid' : 
                                      horizontal.valid === 'extendable' ? 'validation-extendable' : ''
                                    }`}>
                                      {horizontalIcon}
                                    </span>
                                    <span className={`validation-vertical ${
                                      vertical.valid === true ? 'validation-valid' : 
                                      vertical.valid === false ? 'validation-invalid' : 
                                      vertical.valid === 'extendable' ? 'validation-extendable' : ''
                                    }`}>
                                      {verticalIcon}
                                    </span>
                                  </div>
                                );
                              } else if (horizontalIcon) {
                                // Only horizontal validation
                                return <span className={`validation-horizontal ${
                                  horizontal.valid === true ? 'validation-valid' : 
                                  horizontal.valid === false ? 'validation-invalid' : 
                                  horizontal.valid === 'extendable' ? 'validation-extendable' : ''
                                }`}>{horizontalIcon}</span>;
                              } else if (verticalIcon) {
                                // Only vertical validation
                                return <span className={`validation-vertical ${
                                  vertical.valid === true ? 'validation-valid' : 
                                  vertical.valid === false ? 'validation-invalid' : 
                                  vertical.valid === 'extendable' ? 'validation-extendable' : ''
                                }`}>{verticalIcon}</span>;
                              }
                            }
                            return null;
                          })()}
                        </div>
                      )}
                    </div>
                  ) : cell.type === 'clue' ? (
                    <div className="clue-cell">
                        {(() => {
                          // Find all connections for this clue cell
                          const connections = Array.from(wordClueConnections.values()).filter(conn => 
                            conn.clueRow === rowIndex && conn.clueCol === colIndex
                          );
                          
                          // Debug logging
                          if (connections.length > 0) {
                            console.log(`✅ Clue cell (${rowIndex}, ${colIndex}) has ${connections.length} connections:`, connections);
                            connections.forEach((conn, idx) => {
                              console.log(`  Connection ${idx + 1}:`, {
                                wordKey: `${conn.wordStartRow}-${conn.wordStartCol}-${conn.direction}`,
                                clueText: conn.clueText,
                                cluePosition: `(${conn.clueRow}, ${conn.clueCol})`
                              });
                            });
                          } else {
                            console.log(`❌ No connections found for clue cell (${rowIndex}, ${colIndex})`);
                            console.log('All available connections:', Array.from(wordClueConnections.entries()));
                          }
                          
                          if (connections.length > 0) {
                            // This clue cell is linked to one or more words
                            if (connections.length === 1) {
                              // Single word - show single input
                              const connection = connections[0];
                              const wordKey = `${connection.wordStartRow}-${connection.wordStartCol}-${connection.direction}`;
                              return (
                      <input
                        type="text"
                                  value={connection.clueText}
                                  onChange={(e) => updateClueText(wordKey, e.target.value)}
                        onKeyDown={(e) => handleCellKeyDown(rowIndex, colIndex, e)}
                        placeholder="Clue"
                        className="clue-input"
                        maxLength={20}
                      />
                              );
                            } else {
                              // Multiple words - show structured multi-clue layout
                              return (
                                <div className="multi-clue-cell">
                                  {connections.map((connection, index) => {
                                    const wordKey = `${connection.wordStartRow}-${connection.wordStartCol}-${connection.direction}`;
                                    
                                    return (
                                      <div key={wordKey} className="clue-section">
                                        <div className="clue-text-display">
                                          {connection.clueText || 'Clue'}
                      </div>
                                        {index < connections.length - 1 && (
                                          <div className="clue-divider"></div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              );
                            }
                          } else {
                            // This clue cell is not linked - show placeholder
                            return (
                              <input
                                type="text"
                                value=""
                                onChange={(e) => handleCellInput(rowIndex, colIndex, e.target.value)}
                                onKeyDown={(e) => handleCellKeyDown(rowIndex, colIndex, e)}
                                placeholder="Clue"
                                className="clue-input"
                                maxLength={20}
                              />
                            );
                          }
                        })()}
                    </div>
                  ) : (
                    <div className="clue-extension-cell">
                      {/* Extension cells are blank - no input, just visual */}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
        </div>
        
        {/* Word Suggestions Panel */}
        <div className="suggestions-panel">
          <div className="suggestions-header">
            <h4>Word Suggestions</h4>
            <p className="help-text">
              Suggestions appear automatically when you type letters. 
              <br />
              <strong>Typing direction</strong> controls which direction suggestions are generated for.
            </p>
            <button onClick={() => {
              console.log('🧪 TEST BUTTON CLICKED!');
              alert('Test button clicked!');
              fetchWordSuggestions('T?ST');
            }} className="btn btn-sm btn-info" style={{marginTop: '10px'}}>
              Test T?ST
            </button>
            <button onClick={async () => {
              console.log('🏥 Testing server connection...');
              try {
                const response = await fetch('http://localhost:3001/test');
                const data = await response.json();
                console.log('✅ Server response:', data);
                alert(`Server is reachable! Response: ${data.message}`);
              } catch (error) {
                console.error('❌ Server connection failed:', error);
                alert(`Server connection failed! Error: ${error.message}`);
              }
            }} className="btn btn-sm btn-warning" style={{marginTop: '5px'}}>
              Test Server
            </button>
          </div>
          
          <div className="suggestions-content">
            {isLoadingSuggestions ? (
              <div className="loading-suggestions">
                <div className="spinner"></div>
                <p>Finding Swedish words...</p>
              </div>
            ) : suggestions.length === 0 ? (
              <div className="no-suggestions">
                <p>No suggestions yet.</p>
                <p>Type letters in the grid to see Swedish word suggestions.</p>
                <p><strong>Tip:</strong> Use the typing direction selector to control which direction suggestions are generated for.</p>
              </div>
            ) : (
              <div className="suggestions-list">
                <div className="current-pattern">
                  <strong>Pattern:</strong> <code>{currentPattern}</code>
                  <br />
                  <strong>Direction:</strong> <span className="direction-indicator">
                    {typingDirection === 'horizontal' ? '→ Horizontal' : '↓ Vertical'}
                  </span>
                </div>
                {suggestions.map((suggestion, index) => (
                  <div 
                    key={index}
                    className="suggestion-item"
                    onClick={() => applySuggestedWord(suggestion.word)}
                  >
                    <div className="suggestion-word">
                      <strong>{suggestion.word}</strong>
                      <span className="suggestion-length">({suggestion.length} letters)</span>
                    </div>
                    <div className="suggestion-meta">
                      <span className={`difficulty-badge ${suggestion.difficulty}`}>
                        {suggestion.difficulty}
                      </span>
                      <span className="category">{suggestion.category}</span>
                      <span className="frequency">★{suggestion.frequency_score}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Word Lists Display */}
      <div className="word-lists-panel">
        {/* Unlinked Words */}
        <div className="word-list-section">
          <h4>Unlinked Words</h4>
          <div className="word-list-help">
            <p><strong>💡 Tip:</strong> Click 🔗 next to any word to link it to a regular clue cell. Use "Clue" mode to create independent clue cells for linking.</p>
          </div>
          <div className="word-list-content">
            {wordList.filter(word => !getWordClueConnection(word)).length === 0 ? (
              <div className="no-words">
                <p>All words are linked!</p>
                <p>Add more letters to the grid to see unlinked words here.</p>
              </div>
            ) : (
              <div className="words-list">
                <div className="words-section">
                  <h5>Horizontal Words ({wordList.filter(w => w.direction === 'horizontal' && !getWordClueConnection(w)).length})</h5>
                  <div className="words-grid">
                    {wordList
                      .filter(word => word.direction === 'horizontal' && !getWordClueConnection(word))
                      .sort((a, b) => a.word.localeCompare(b.word))
                      .map((word, index) => {
                        const isSelected = selectedWordForLinking?.startRow === word.startRow && 
                                          selectedWordForLinking?.startCol === word.startCol && 
                                          selectedWordForLinking?.direction === word.direction;
                        
                        return (
                          <div key={`h-unlinked-${index}`} className={`word-item ${word.valid === true ? 'valid' : word.valid === false ? 'invalid' : 'unknown'} ${isSelected ? 'selected' : ''}`}>
                            <span className="word-text">{word.word}</span>
                            <span className="word-position">({word.startRow + 1},{word.startCol + 1})</span>
                            <span className="word-status">
                              {word.valid === true ? '✓' : word.valid === false ? '✗' : '?'}
                            </span>
                            <div className="word-actions">
                              <button 
                                className="btn btn-sm btn-outline-primary"
                                onClick={() => startWordLinking(word)}
                                disabled={isLinkingMode}
                                title="Link to clue"
                              >
                                🔗
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
                
                <div className="words-section">
                  <h5>Vertical Words ({wordList.filter(w => w.direction === 'vertical' && !getWordClueConnection(w)).length})</h5>
                  <div className="words-grid">
                    {wordList
                      .filter(word => word.direction === 'vertical' && !getWordClueConnection(word))
                      .sort((a, b) => a.word.localeCompare(b.word))
                      .map((word, index) => {
                        const isSelected = selectedWordForLinking?.startRow === word.startRow && 
                                          selectedWordForLinking?.startCol === word.startCol && 
                                          selectedWordForLinking?.direction === word.direction;
                        
                        return (
                          <div key={`v-unlinked-${index}`} className={`word-item ${word.valid === true ? 'valid' : word.valid === false ? 'invalid' : 'unknown'} ${isSelected ? 'selected' : ''}`}>
                            <span className="word-text">{word.word}</span>
                            <span className="word-position">({word.startRow + 1},{word.startCol + 1})</span>
                            <span className="word-status">
                              {word.valid === true ? '✓' : word.valid === false ? '✗' : '?'}
                            </span>
                            <div className="word-actions">
                              <button 
                                className="btn btn-sm btn-outline-primary"
                                onClick={() => startWordLinking(word)}
                                disabled={isLinkingMode}
                                title="Link to clue"
                              >
                                🔗
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Linked Words */}
        <div className="word-list-section">
          <h4>Linked Words</h4>
          <div className="word-list-help">
            <p><strong>💡 Tip:</strong> Edit clue text for each linked word. Click ✗ to unlink a word.</p>
          </div>
          <div className="word-list-content">
            {Array.from(wordClueConnections.values()).length === 0 ? (
              <div className="no-words">
                <p>No linked words yet.</p>
                <p>Link words from the "Unlinked Words" section above.</p>
              </div>
            ) : (
              <div className="words-list">
                <div className="words-section">
                  <h5>Horizontal Words ({Array.from(wordClueConnections.values()).filter(conn => conn.direction === 'horizontal').length})</h5>
                  <div className="words-grid">
                    {Array.from(wordClueConnections.values())
                      .filter(connection => connection.direction === 'horizontal')
                      .map((connection, index) => {
                        const wordKey = `${connection.wordStartRow}-${connection.wordStartCol}-${connection.direction}`;
                        const word = wordList.find(w => 
                          w.startRow === connection.wordStartRow && 
                          w.startCol === connection.wordStartCol && 
                          w.direction === connection.direction
                        );
                        
                        if (!word) return null;
                        
                        return (
                          <div key={`h-linked-${index}`} className={`word-item linked ${word.valid === true ? 'valid' : word.valid === false ? 'invalid' : 'unknown'}`}>
                            <span className="word-text">{word.word}</span>
                            <span className="word-position">({word.startRow + 1},{word.startCol + 1})</span>
                            <span className="word-status">
                              {word.valid === true ? '✓' : word.valid === false ? '✗' : '?'}
                            </span>
                            <span className="word-connection">🔗</span>
                            <div className="clue-input-container">
                              <input
                                type="text"
                                value={connection.clueText}
                                onChange={(e) => updateClueText(wordKey, e.target.value)}
                                placeholder="Enter clue text..."
                                className="clue-input"
                              />
                            </div>
                            <div className="word-actions">
                              <button 
                                className="btn btn-sm btn-outline-danger"
                                onClick={() => removeWordClueConnection(wordKey)}
                                title="Remove connection"
                              >
                                ✗
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
                
                <div className="words-section">
                  <h5>Vertical Words ({Array.from(wordClueConnections.values()).filter(conn => conn.direction === 'vertical').length})</h5>
                  <div className="words-grid">
                    {Array.from(wordClueConnections.values())
                      .filter(connection => connection.direction === 'vertical')
                      .map((connection, index) => {
                        const wordKey = `${connection.wordStartRow}-${connection.wordStartCol}-${connection.direction}`;
                        const word = wordList.find(w => 
                          w.startRow === connection.wordStartRow && 
                          w.startCol === connection.wordStartCol && 
                          w.direction === connection.direction
                        );
                        
                        if (!word) return null;
                        
                        return (
                          <div key={`v-linked-${index}`} className={`word-item linked ${word.valid === true ? 'valid' : word.valid === false ? 'invalid' : 'unknown'}`}>
                            <span className="word-text">{word.word}</span>
                            <span className="word-position">({word.startRow + 1},{word.startCol + 1})</span>
                            <span className="word-status">
                              {word.valid === true ? '✓' : word.valid === false ? '✗' : '?'}
                            </span>
                            <span className="word-connection">🔗</span>
                            <div className="clue-input-container">
                              <input
                                type="text"
                                value={connection.clueText}
                                onChange={(e) => updateClueText(wordKey, e.target.value)}
                                placeholder="Enter clue text..."
                                className="clue-input"
                              />
                            </div>
                            <div className="word-actions">
                              <button 
                                className="btn btn-sm btn-outline-danger"
                                onClick={() => removeWordClueConnection(wordKey)}
                                title="Remove connection"
                              >
                                ✗
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Answer Sequences Display */}
      <div className="answer-sequences">
        <h4>Answer Sequences</h4>
        <div className="sequences-list">
                        {calculateAnswerSequences(grid).map((clue, index) => (
                <div key={clue.id} className="sequence-item">
                  <div className="sequence-info">
                    <span className="sequence-number">{index + 1}</span>
                    <span className="sequence-direction">{clue.direction}</span>
                    <span className="sequence-answer">{clue.answer || '(empty)'}</span>
                  </div>
                  <div className="sequence-clue">
                    <strong>Clue:</strong> 
                    {editingClueId === clue.id ? (
                      <div className="clue-edit-container">
                        <input
                          type="text"
                          value={editingClueText}
                          onChange={(e) => setEditingClueText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              saveClueText(clue.id);
                            } else if (e.key === 'Escape') {
                              cancelEditingClue();
                            }
                          }}
                          className="clue-edit-input"
                          placeholder="Enter clue text..."
                          autoFocus
                        />
                        <div className="clue-edit-buttons">
                          <button 
                            className="btn btn-sm btn-primary"
                            onClick={() => saveClueText(clue.id)}
                          >
                            ✓
                          </button>
                          <button 
                            className="btn btn-sm btn-secondary"
                            onClick={cancelEditingClue}
                          >
                            ✗
                          </button>
                        </div>
                      </div>
                    ) : (
                      <span 
                        className="clue-text-display"
                        onClick={() => startEditingClue(clue.id, clue.text || '')}
                        title="Click to edit clue text"
                      >
                        {clue.text || '(no clue text)'}
                      </span>
                    )}
                  </div>
                </div>
              ))}
          {calculateAnswerSequences(grid).length === 0 && (
            <div className="no-sequences">
              Place clue cells to see answer sequences
            </div>
          )}
        </div>
      </div>

      <div className="grid-tips">
        <h4>Grid Editor Tips:</h4>
        <ul>
          <li><strong>Letter Cells:</strong> Type letters for puzzle answers</li>
          <li><strong>Clue Cells:</strong> Place clues with arrows pointing to answers</li>
          <li>Select cell type (Letter/Clue) before clicking on grid</li>
          <li>Choose arrow direction for clue cells</li>
          <li>Use arrow keys to navigate between cells</li>
          <li>Use Backspace/Delete to clear cells</li>
          <li>Create symmetrical patterns for better puzzles</li>
          <li><strong>Remove Clue Cells:</strong> Right-click on clue cells to remove them, or use Backspace/Delete with confirmation</li>
          <li><strong>Auto-Advance:</strong> After placing a clue cell, automatically switches to letter mode, focuses on first answer cell, and advances to next cell when typing</li>
          <li><strong>Edit Clues:</strong> Click on clue text in Answer Sequences to edit it inline</li>
          <li><strong>Arrow Directions:</strong> Words only run EAST (right) or SOUTH (down) from clue cells</li>
          <li><strong>Clue Extensions:</strong> Use Multi-Select mode to merge clue cells into extended areas</li>
          <li><strong>Multi-Select Workflow:</strong> 1) Click "Multi-Select" button, 2) Click clue cells to select them, 3) Click "Merge Selected Cells" to create extensions</li>
          <li><strong>Word Suggestions:</strong> Suggestions appear automatically as you type or click on letter cells. Click any suggestion to apply it instantly!</li>
        </ul>
      </div>

      {/* Context Menu */}
      {contextMenu && (
        <div 
          className="context-menu"
          style={{
            position: 'fixed',
            top: contextMenu.y,
            left: contextMenu.x,
            zIndex: 1000
          }}
        >
          <button 
            className="context-menu-item"
            onClick={() => handleContextMenuAction('remove')}
          >
            🗑️ Remove {grid[contextMenu.row][contextMenu.col].type === 'clue' ? 'Clue Cell' : 'Clue Extension'}
          </button>
          <button 
            className="context-menu-item"
            onClick={() => setContextMenu(null)}
          >
            ❌ Cancel
          </button>
        </div>
      )}

      {/* Save Puzzle Modal */}
      {showSaveModal && (
        <div className="modal-overlay" onClick={() => setShowSaveModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Save Arroword Puzzle</h3>
            
            <div className="form-group">
              <label htmlFor="puzzle-title">Puzzle Title:</label>
              <input
                id="puzzle-title"
                type="text"
                value={puzzleTitle}
                onChange={(e) => setPuzzleTitle(e.target.value)}
                placeholder="Enter puzzle title..."
                className="form-control"
              />
            </div>

            <div className="form-group">
              <label htmlFor="puzzle-description">Description (optional):</label>
              <textarea
                id="puzzle-description"
                value={puzzleDescription}
                onChange={(e) => setPuzzleDescription(e.target.value)}
                placeholder="Enter puzzle description..."
                className="form-control"
                rows={3}
              />
            </div>

            <div className="form-group">
              <label htmlFor="puzzle-difficulty">Difficulty:</label>
              <select
                id="puzzle-difficulty"
                value={puzzleDifficulty}
                onChange={(e) => setPuzzleDifficulty(e.target.value as 'easy' | 'medium' | 'hard')}
                className="form-control"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>

            <div className="modal-actions">
              <button 
                className="btn btn-secondary" 
                onClick={() => setShowSaveModal(false)}
              >
                Cancel
              </button>
              <button 
                className="btn btn-success" 
                onClick={savePuzzleToBackend}
                disabled={!puzzleTitle.trim()}
              >
                Save Puzzle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Saved Puzzles Modal */}
      {showSavedPuzzlesModal && (
        <div className="modal-overlay" onClick={() => setShowSavedPuzzlesModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Saved Puzzles</h3>
            <div className="saved-puzzles-list">
              {savedPuzzles.length === 0 ? (
                <p>No puzzles saved yet.</p>
              ) : (
                savedPuzzles.map((puzzle) => (
                  <div key={puzzle.id} className="saved-puzzle-item">
                    <div className="puzzle-info">
                      <h4>{puzzle.title}</h4>
                      <p><strong>Description:</strong> {puzzle.description || 'No description'}</p>
                      <p><strong>Difficulty:</strong> {puzzle.difficulty}</p>
                      <p><strong>Grid Size:</strong> {puzzle.grid_width} × {puzzle.grid_height}</p>
                      <p><strong>Created:</strong> {new Date(puzzle.created_at).toLocaleDateString()}</p>
                      <div style={{ marginTop: '10px', display: 'flex', gap: '8px' }}>
                        <button 
                          className="btn btn-primary btn-sm"
                          onClick={() => handleLoadPuzzle(puzzle.id)}
                        >
                          📂 Load Puzzle
                        </button>
                        <button 
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDeletePuzzle(puzzle.id, puzzle.title)}
                        >
                          🗑️ Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setShowSavedPuzzlesModal(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Multi-Select Controls */}
      {isMultiSelectMode && (
        <div className="multi-select-controls">
          <div className="multi-select-info">
            <strong>Multi-Select Mode:</strong> Click on clue cells to select them for merging
          </div>
          <div className="multi-select-actions">
            <button 
              className="btn btn-primary"
              onClick={mergeSelectedClueCells}
              disabled={selectedClueCells.length < 2}
            >
              🔗 Merge Selected Cells ({selectedClueCells.length})
            </button>
            <button 
              className="btn btn-secondary"
              onClick={() => {
                setIsMultiSelectMode(false);
                setSelectedClueCells([]);
              }}
            >
              ✗ Cancel
            </button>
          </div>
        </div>
      )}
      
      {/* Word-to-Clue Linking Controls */}
      {isLinkingMode && (
        <div className="multi-select-controls">
          <div className="multi-select-info">
            <strong>Word Linking Mode:</strong> Click on a regular clue cell (not clue extension) to link it to "{selectedWordForLinking?.word}"
          </div>
          <div className="multi-select-actions">
            <button 
              className="btn btn-secondary"
              onClick={() => {
                setIsLinkingMode(false);
                setSelectedWordForLinking(null);
              }}
            >
              ✗ Cancel Linking
            </button>
          </div>
        </div>
      )}
      
      {/* Suggestion Cell Selection Controls */}
      {isSelectionMode && (
        <div className="multi-select-controls">
          <div className="multi-select-info">
            <strong>Cell Selection Mode:</strong> Click on letter cells to select them for word suggestions
          </div>
          <div className="multi-select-actions">
            <button 
              className="btn btn-primary"
              onClick={() => {
                console.log('🎯 Button clicked! selectedCellsForSuggestions:', selectedCellsForSuggestions);
                alert(`Button clicked! Selected cells: ${selectedCellsForSuggestions.length}`);
                getSuggestionsForSelectedCells();
              }}
              disabled={selectedCellsForSuggestions.length < 2}
            >
              🎯 Get Suggestions ({selectedCellsForSuggestions.length} cells)
            </button>
            <button 
              className="btn btn-secondary"
              onClick={() => {
                setIsSelectionMode(false);
                setSelectedCellsForSuggestions([]);
              }}
            >
              ✗ Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default GridEditor;
