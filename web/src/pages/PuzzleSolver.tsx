import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import './PuzzleSolver.css';

interface Clue {
  id: string;
  text: string;
  answer: string;
  direction: 'across' | 'down';
  startRow: number;
  startCol: number;
  length: number;
}

interface Puzzle {
  id: string;
  title: string;
  description: string;
  difficulty: string;
  grid: string[][];
  clues: Clue[];
}

const PuzzleSolver: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [userGrid, setUserGrid] = useState<string[][]>([]);
  const [selectedClue, setSelectedClue] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // TODO: Fetch puzzle data from API
    // For now, create a sample puzzle
    const samplePuzzle: Puzzle = {
      id: id || '1',
      title: 'Sample Arroword Puzzle',
      description: 'A sample puzzle to demonstrate the solving interface',
      difficulty: 'medium',
      grid: [
        ['H', 'E', 'L', 'L', 'O'],
        ['E', 'X', 'A', 'M', 'P'],
        ['L', 'A', 'M', 'P', 'L'],
        ['L', 'M', 'P', 'L', 'E'],
        ['O', 'P', 'L', 'E', 'S']
      ],
      clues: [
        {
          id: '1',
          text: 'Greeting',
          answer: 'HELLO',
          direction: 'across',
          startRow: 0,
          startCol: 0,
          length: 5
        },
        {
          id: '2',
          text: 'Test or quiz',
          answer: 'EXAM',
          direction: 'down',
          startRow: 0,
          startCol: 1,
          length: 4
        }
      ]
    };

    setPuzzle(samplePuzzle);
    setUserGrid(samplePuzzle.grid.map(row => row.map(() => '')));
    setLoading(false);
  }, [id]);

  const handleCellInput = (row: number, col: number, value: string) => {
    const newGrid = [...userGrid];
    newGrid[row][col] = value.toUpperCase();
    setUserGrid(newGrid);
  };

  const handleClueClick = (clueId: string) => {
    setSelectedClue(selectedClue === clueId ? null : clueId);
  };

  const checkAnswer = () => {
    if (!puzzle) return;
    
    const isCorrect = userGrid.every((row, rowIndex) =>
      row.every((cell, colIndex) => 
        cell === '' || cell === puzzle.grid[rowIndex][colIndex]
      )
    );

    if (isCorrect) {
      alert('Congratulations! You solved the puzzle!');
    } else {
      alert('Not quite right. Keep trying!');
    }
  };

  const revealAnswer = () => {
    if (!puzzle) return;
    setUserGrid(puzzle.grid.map(row => [...row]));
  };

  if (loading) {
    return <div className="loading">Loading puzzle...</div>;
  }

  if (!puzzle) {
    return <div className="error">Puzzle not found</div>;
  }

  return (
    <div className="puzzle-solver">
      <div className="solver-header">
        <h1>{puzzle.title}</h1>
        <p className="difficulty">Difficulty: {puzzle.difficulty}</p>
        <p className="description">{puzzle.description}</p>
      </div>

      <div className="solver-content">
        <div className="puzzle-grid-section">
          <h3>Puzzle Grid</h3>
          <div className="puzzle-grid">
            {userGrid.map((row, rowIndex) => (
              <div key={rowIndex} className="grid-row">
                {row.map((cell, colIndex) => (
                  <input
                    key={`${rowIndex}-${colIndex}`}
                    type="text"
                    maxLength={1}
                    value={cell}
                    onChange={(e) => handleCellInput(rowIndex, colIndex, e.target.value)}
                    className={`grid-cell ${puzzle.grid[rowIndex][colIndex] === '' ? 'blocked' : ''}`}
                    disabled={puzzle.grid[rowIndex][colIndex] === ''}
                    placeholder=""
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="clues-section">
          <h3>Clues</h3>
          <div className="clues-container">
            <div className="across-clues">
              <h4>Across</h4>
              {puzzle.clues
                .filter(clue => clue.direction === 'across')
                .map(clue => (
                  <div 
                    key={clue.id}
                    className={`clue-item ${selectedClue === clue.id ? 'selected' : ''}`}
                    onClick={() => handleClueClick(clue.id)}
                  >
                    <span className="clue-number">{clue.id}</span>
                    <span className="clue-text">{clue.text}</span>
                  </div>
                ))}
            </div>

            <div className="down-clues">
              <h4>Down</h4>
              {puzzle.clues
                .filter(clue => clue.direction === 'down')
                .map(clue => (
                  <div 
                    key={clue.id}
                    className={`clue-item ${selectedClue === clue.id ? 'selected' : ''}`}
                    onClick={() => handleClueClick(clue.id)}
                  >
                    <span className="clue-number">{clue.id}</span>
                    <span className="clue-text">{clue.text}</span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>

      <div className="solver-actions">
        <button onClick={checkAnswer} className="btn btn-primary">
          Check Answer
        </button>
        <button onClick={revealAnswer} className="btn btn-secondary">
          Reveal Answer
        </button>
        <button className="btn btn-secondary">
          Save Progress
        </button>
      </div>
    </div>
  );
};

export default PuzzleSolver;

