import React, { useState } from 'react';
import './PuzzleCreator.css';
import GridEditor from '../components/GridEditor.tsx';
import ClueEditor from '../components/ClueEditor.tsx';
import PuzzleSettings from '../components/PuzzleSettings.tsx';

interface GridCell {
  type: 'letter' | 'clue';
  value: string;
  clueId?: string;
  arrowDirection?: 'up' | 'down' | 'left' | 'right';
}

interface PuzzleData {
  title: string;
  description: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'expert';
  gridWidth: number;
  gridHeight: number;
  grid: GridCell[][];
  clues: Array<{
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
  }>;
}

const PuzzleCreator: React.FC = () => {
  const [puzzleData, setPuzzleData] = useState<PuzzleData>({
    title: '',
    description: '',
    difficulty: 'medium',
    gridWidth: 15,
    gridHeight: 15,
    grid: Array(15).fill(null).map(() => Array(15).fill(null).map(() => ({ type: 'letter', value: '' }))),
    clues: []
  });

  const [activeTab, setActiveTab] = useState<'grid' | 'clues' | 'settings'>('grid');

  const handleGridChange = (newGrid: GridCell[][]) => {
    setPuzzleData(prev => ({
      ...prev,
      grid: newGrid
    }));
  };

  const handleCluesChange = (newClues: PuzzleData['clues']) => {
    setPuzzleData(prev => ({
      ...prev,
      clues: newClues
    }));
  };

  const handleSettingsChange = (settings: Partial<PuzzleData>) => {
    setPuzzleData(prev => ({
      ...prev,
      ...settings
    }));
  };

  // Removed handleSave function - GridEditor now handles all saving functionality

  return (
    <div className="puzzle-creator">
      <div className="creator-header">
        <h1>Create New Arroword Puzzle</h1>
        <div className="creator-tabs">
          <button 
            className={`tab ${activeTab === 'grid' ? 'active' : ''}`}
            onClick={() => setActiveTab('grid')}
          >
            Grid Editor
          </button>
          <button 
            className={`tab ${activeTab === 'clues' ? 'active' : ''}`}
            onClick={() => setActiveTab('clues')}
          >
            Clues
          </button>
          <button 
            className={`tab ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            Settings
          </button>
        </div>
      </div>

      <div className="creator-content">
        {activeTab === 'grid' && (
          <GridEditor 
            grid={puzzleData.grid}
            onGridChange={handleGridChange}
            onCluesUpdate={handleCluesChange}
          />
        )}
        
        {activeTab === 'clues' && (
          <ClueEditor 
            clues={puzzleData.clues}
            grid={puzzleData.grid}
            onCluesChange={handleCluesChange}
          />
        )}
        
        {activeTab === 'settings' && (
          <PuzzleSettings 
            settings={puzzleData}
            onSettingsChange={handleSettingsChange}
          />
        )}
      </div>

      {/* Removed duplicate save button and non-functional preview button */}
      {/* The GridEditor component now handles all puzzle saving functionality */}
    </div>
  );
};

export default PuzzleCreator;
