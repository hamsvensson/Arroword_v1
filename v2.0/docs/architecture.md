# Arroword 2.0 - Architecture Decisions

## 🏗️ Core Architecture Decisions

### Dynamic Canvas System

**Decision**: Implement a dynamic canvas that automatically grows and shrinks with the grid.

**Architecture**:
- **Canvas**: Dynamic container that expands as users select cells
- **Grid**: User-selected cells within the canvas that form the playable area
- **Storage**: Sparse storage using `Map<string, Cell>` (only stores actual cells)
- **Bounds**: Automatically calculated from existing cells (no fixed size)

**Key Benefits**:
- No wasted memory or screen space
- No arbitrary size limits
- Automatic expansion as grid grows
- Users don't need to think about canvas size
- Efficient storage and rendering

**Technical Implementation**:
```typescript
interface DynamicCanvas {
  cells: Map<string, Cell>;  // key: "row,col"
  bounds: {                   // Auto-calculated
    minRow: number;
    maxRow: number;
    minCol: number;
    maxCol: number;
  };
}

interface Cell {
  type: 'playable' | 'non-playable' | 'clue';
  position: { row: number; col: number };
  content?: string;
  clueId?: string;
  arrowDirection?: ArrowDirection;
}
```

**User Workflow**:
1. Start with blank canvas
2. Click/drag to select cells → Canvas auto-expands
3. Create any custom grid shape
4. Canvas automatically fits the grid

## 🔄 Migration from v1.0

### Current v1.0 Structure
```typescript
interface GridCell {
  type: 'letter' | 'clue';
  value: string;
  clueId?: string;
  arrowDirection?: 'up' | 'down' | 'left' | 'right';
}

grid: GridCell[][];  // Fixed rectangular array
```

### New v2.0 Structure
```typescript
interface Cell {
  type: 'playable' | 'non-playable' | 'clue';
  position: { row: number; col: number };
  content?: string;
  clueId?: string;
  arrowDirection?: ArrowDirection;
}

interface DynamicCanvas {
  cells: Map<string, Cell>;  // Sparse storage
  bounds: { minRow: number; maxRow: number; minCol: number; maxCol: number };
}
```

### Key Differences
- **Structure**: Fixed array → Sparse map
- **Size**: Fixed dimensions → Dynamic sizing
- **Memory**: All cells allocated → Only existing cells
- **Shape**: Rectangular only → Any custom shape
- **Selection**: No concept → User-defined playable area

## 🎯 Implementation Strategy

### Phase 1: Foundation
1. Set up dynamic canvas data structure
2. Implement cell selection tools
3. Create basic grid rendering
4. Add bounds calculation

### Phase 2: Core Features
1. Word placement system
2. Clue management
3. Validation system
4. Export functionality

### Phase 3: Polish
1. Performance optimization
2. User experience improvements
3. Testing and bug fixes
4. Documentation

## 🔧 Technical Considerations

### Performance
- **Sparse Storage**: Only store cells that exist
- **Efficient Rendering**: Only render visible cells
- **Bounds Calculation**: O(n) but only when needed
- **Memory Usage**: Scales with actual content

### User Experience
- **Intuitive Selection**: Click/drag to select cells
- **Visual Feedback**: Clear indication of selected areas
- **Flexible Shapes**: Support any custom grid shape
- **Responsive Design**: Works on all screen sizes

This approach mirrors successful infinite canvas tools like Figma and Miro, providing maximum flexibility without complexity.
