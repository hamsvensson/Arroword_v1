# Arroword 2.0 - TypeScript Types

## Core Types

### Dynamic Canvas
```typescript
interface DynamicCanvas {
  cells: Map<string, Cell>;
  bounds: Bounds;
}

interface Bounds {
  minRow: number;
  maxRow: number;
  minCol: number;
  maxCol: number;
}
```

### Cell Types
```typescript
interface Cell {
  type: 'playable' | 'non-playable' | 'clue';
  position: Position;
  content?: string;
  clueId?: string;
  arrowDirection?: ArrowDirection;
}

interface Position {
  row: number;
  col: number;
}

type ArrowDirection = 'up' | 'down' | 'left' | 'right' | 'up-right' | 'down-right' | 'right-down' | 'left-down';
```

### Word Types
```typescript
interface Word {
  id: string;
  text: string;
  direction: 'east' | 'south';
  cells: Position[];
  playableArea: string;
}

interface WordValidation {
  valid: boolean | 'extendable' | null;
  word: string;
  reason: string;
  extendable?: boolean;
  extendableCount?: number;
}
```

### Clue Types
```typescript
interface Clue {
  id: string;
  text: string;
  answer: string;
  direction: 'east' | 'south';
  startRow: number;
  startCol: number;
  length: number;
  cluePosition: Position;
  arrowDirection: ArrowDirection;
}
```

### Puzzle Types
```typescript
interface Puzzle {
  id: string;
  title: string;
  description: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'expert';
  canvas: DynamicCanvas;
  clues: Clue[];
  words: Word[];
  createdAt: Date;
  updatedAt: Date;
}
```

### Export Types
```typescript
interface ExportOptions {
  format: 'pdf' | 'json' | 'png' | 'jpg';
  includeClues: boolean;
  includeAnswers: boolean;
  template?: string;
}

interface ExportResult {
  success: boolean;
  data?: any;
  error?: string;
}
```

## Utility Types

### Selection Types
```typescript
interface Selection {
  start: Position;
  end: Position;
  cells: Position[];
}

interface SelectionMode {
  isActive: boolean;
  type: 'rectangle' | 'freeform';
  currentSelection?: Selection;
}
```

### Validation Types
```typescript
interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
}

interface ValidationError {
  type: 'word' | 'clue' | 'intersection' | 'boundary';
  message: string;
  position?: Position;
}

interface ValidationWarning {
  type: 'difficulty' | 'symmetry' | 'density';
  message: string;
  suggestion?: string;
}
```

## API Types

### Request/Response Types
```typescript
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

interface CreatePuzzleRequest {
  title: string;
  description: string;
  difficulty: string;
  canvas: DynamicCanvas;
}

interface UpdatePuzzleRequest {
  id: string;
  updates: Partial<Puzzle>;
}

interface ExportPuzzleRequest {
  puzzleId: string;
  options: ExportOptions;
}
```

### Database Types
```typescript
interface PuzzleRecord {
  id: number;
  title: string;
  description: string;
  difficulty: string;
  canvas_data: string; // JSON string
  clues_data: string;  // JSON string
  words_data: string;  // JSON string
  created_at: string;
  updated_at: string;
}

interface ClueRecord {
  id: number;
  puzzle_id: number;
  text: string;
  answer: string;
  direction: 'east' | 'south';
  start_row: number;
  start_col: number;
  length: number;
  clue_position: string; // JSON string
  arrow_direction: string;
}
```

## Hook Types

### React Hook Types
```typescript
interface UsePuzzleStateReturn {
  puzzle: Puzzle | null;
  canvas: DynamicCanvas;
  clues: Clue[];
  words: Word[];
  updateCanvas: (canvas: DynamicCanvas) => void;
  addClue: (clue: Clue) => void;
  updateClue: (id: string, updates: Partial<Clue>) => void;
  removeClue: (id: string) => void;
  addWord: (word: Word) => void;
  updateWord: (id: string, updates: Partial<Word>) => void;
  removeWord: (id: string) => void;
}

interface UseCanvasReturn {
  canvas: DynamicCanvas;
  selectCell: (position: Position) => void;
  selectCells: (positions: Position[]) => void;
  clearSelection: () => void;
  getCell: (position: Position) => Cell | undefined;
  setCell: (position: Position, cell: Cell) => void;
  removeCell: (position: Position) => void;
  getBounds: () => Bounds;
}

interface UseWordValidationReturn {
  validateWord: (word: string, direction: 'east' | 'south') => Promise<WordValidation>;
  validateIntersection: (word1: Word, word2: Word) => boolean;
  getSuggestions: (pattern: string, length: number) => Promise<string[]>;
  isValidSwedishWord: (word: string) => Promise<boolean>;
}
```

This type system provides a solid foundation for the v2.0 implementation with clear interfaces and type safety throughout the application.
