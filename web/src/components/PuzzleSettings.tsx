import React from 'react';
import './PuzzleSettings.css';

interface PuzzleSettingsProps {
  settings: {
    title: string;
    description: string;
    difficulty: 'easy' | 'medium' | 'hard' | 'expert';
    gridWidth: number;
    gridHeight: number;
  };
  onSettingsChange: (settings: Partial<PuzzleSettingsProps['settings']>) => void;
}

const PuzzleSettings: React.FC<PuzzleSettingsProps> = ({ settings, onSettingsChange }) => {
  const handleInputChange = (field: keyof typeof settings, value: string | number) => {
    onSettingsChange({ [field]: value });
  };

  const handleGridSizeChange = (width: number, height: number) => {
    onSettingsChange({ gridWidth: width, gridHeight: height });
  };

  return (
    <div className="puzzle-settings">
      <h3>Puzzle Settings</h3>
      
      <div className="settings-section">
        <h4>Basic Information</h4>
        <div className="form-group">
          <label htmlFor="title">Puzzle Title</label>
          <input
            id="title"
            type="text"
            value={settings.title}
            onChange={(e) => handleInputChange('title', e.target.value)}
            placeholder="Enter puzzle title"
            className="settings-input"
          />
        </div>

        <div className="form-group">
          <label htmlFor="description">Description</label>
          <textarea
            id="description"
            value={settings.description}
            onChange={(e) => handleInputChange('description', e.target.value)}
            placeholder="Describe your puzzle"
            className="settings-textarea"
            rows={3}
          />
        </div>

        <div className="form-group">
          <label htmlFor="difficulty">Difficulty Level</label>
          <select
            id="difficulty"
            value={settings.difficulty}
            onChange={(e) => handleInputChange('difficulty', e.target.value as any)}
            className="settings-select"
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
            <option value="expert">Expert</option>
          </select>
        </div>
      </div>

      <div className="settings-section">
        <h4>Grid Dimensions</h4>
        <div className="grid-size-controls">
          <div className="form-group">
            <label htmlFor="width">Width</label>
            <input
              id="width"
              type="number"
              value={settings.gridWidth}
              onChange={(e) => handleGridSizeChange(parseInt(e.target.value) || 15, settings.gridHeight)}
              min="5"
              max="25"
              className="settings-input"
            />
          </div>

          <div className="form-group">
            <label htmlFor="height">Height</label>
            <input
              id="height"
              type="number"
              value={settings.gridHeight}
              onChange={(e) => handleGridSizeChange(settings.gridWidth, parseInt(e.target.value) || 15)}
              min="5"
              max="25"
              className="settings-input"
            />
          </div>
        </div>

        <div className="preset-sizes">
          <h5>Preset Sizes</h5>
          <div className="preset-buttons">
            <button 
              onClick={() => handleGridSizeChange(9, 9)}
              className={`preset-btn ${settings.gridWidth === 9 && settings.gridHeight === 9 ? 'active' : ''}`}
            >
              9×9 (Small)
            </button>
            <button 
              onClick={() => handleGridSizeChange(15, 15)}
              className={`preset-btn ${settings.gridWidth === 15 && settings.gridHeight === 15 ? 'active' : ''}`}
            >
              15×15 (Standard)
            </button>
            <button 
              onClick={() => handleGridSizeChange(21, 21)}
              className={`preset-btn ${settings.gridWidth === 21 && settings.gridHeight === 21 ? 'active' : ''}`}
            >
              21×21 (Large)
            </button>
          </div>
        </div>
      </div>

      <div className="settings-section">
        <h4>Publishing Options</h4>
        <div className="form-group">
          <label className="checkbox-label">
            <input type="checkbox" className="settings-checkbox" />
            Make puzzle public for other users
          </label>
        </div>
        <div className="form-group">
          <label className="checkbox-label">
            <input type="checkbox" className="settings-checkbox" />
            Allow comments and ratings
          </label>
        </div>
      </div>

      <div className="settings-info">
        <p><strong>Note:</strong> Changing grid dimensions will clear the current grid and clues.</p>
        <p><strong>Tip:</strong> Standard 15×15 grids work well for most puzzles and are easier to solve.</p>
      </div>
    </div>
  );
};

export default PuzzleSettings;

