import React, { useState } from 'react';
import './ClueEditor.css';

interface Clue {
  id: string;
  text: string;
  answer: string;
  direction: 'across' | 'down';
  startRow: number;
  startCol: number;
  length: number;
}

interface ClueEditorProps {
  clues: Clue[];
  grid: string[][];
  onCluesChange: (clues: Clue[]) => void;
}

const ClueEditor: React.FC<ClueEditorProps> = ({ clues, grid, onCluesChange }) => {
  const [editingClue, setEditingClue] = useState<Clue | null>(null);
  const [newClue, setNewClue] = useState<Partial<Clue>>({
    direction: 'across',
    startRow: 0,
    startCol: 0,
    length: 1
  });

  const addClue = () => {
    if (!newClue.text || !newClue.answer) return;

    const clue: Clue = {
      id: Date.now().toString(),
      text: newClue.text,
      answer: newClue.answer.toUpperCase(),
      direction: newClue.direction || 'across',
      startRow: newClue.startRow || 0,
      startCol: newClue.startCol || 0,
      length: newClue.answer.length
    };

    onCluesChange([...clues, clue]);
    setNewClue({
      direction: 'across',
      startRow: 0,
      startCol: 0,
      length: 1
    });
  };

  const updateClue = (id: string, updates: Partial<Clue>) => {
    const updatedClues = clues.map(clue => 
      clue.id === id ? { ...clue, ...updates } : clue
    );
    onCluesChange(updatedClues);
  };

  const deleteClue = (id: string) => {
    onCluesChange(clues.filter(clue => clue.id !== id));
  };

  const startEditing = (clue: Clue) => {
    setEditingClue(clue);
  };

  const saveEditing = () => {
    if (editingClue) {
      updateClue(editingClue.id, editingClue);
      setEditingClue(null);
    }
  };

  const cancelEditing = () => {
    setEditingClue(null);
  };

  return (
    <div className="clue-editor">
      <div className="add-clue-section">
        <h3>Add New Clue</h3>
        <div className="clue-form">
          <div className="form-row">
            <input
              type="text"
              placeholder="Clue text"
              value={newClue.text || ''}
              onChange={(e) => setNewClue({ ...newClue, text: e.target.value })}
              className="clue-input"
            />
            <input
              type="text"
              placeholder="Answer"
              value={newClue.answer || ''}
              onChange={(e) => setNewClue({ ...newClue, answer: e.target.value })}
              className="clue-input"
            />
          </div>
          <div className="form-row">
            <select
              value={newClue.direction}
              onChange={(e) => setNewClue({ ...newClue, direction: e.target.value as 'across' | 'down' })}
              className="direction-select"
            >
              <option value="across">Across</option>
              <option value="down">Down</option>
            </select>
            <input
              type="number"
              placeholder="Start Row"
              value={newClue.startRow || ''}
              onChange={(e) => setNewClue({ ...newClue, startRow: parseInt(e.target.value) || 0 })}
              className="position-input"
              min="0"
              max={grid.length - 1}
            />
            <input
              type="number"
              placeholder="Start Col"
              value={newClue.startCol || ''}
              onChange={(e) => setNewClue({ ...newClue, startCol: parseInt(e.target.value) || 0 })}
              className="position-input"
              min="0"
              max={grid[0].length - 1}
            />
            <button onClick={addClue} className="btn btn-primary">
              Add Clue
            </button>
          </div>
        </div>
      </div>

      <div className="clues-list">
        <h3>Puzzle Clues ({clues.length})</h3>
        {clues.length === 0 ? (
          <p className="no-clues">No clues added yet. Add your first clue above!</p>
        ) : (
          <div className="clues-container">
            {clues.map((clue) => (
              <div key={clue.id} className="clue-item">
                {editingClue?.id === clue.id ? (
                  <div className="clue-edit-form">
                    <input
                      type="text"
                      value={editingClue.text}
                      onChange={(e) => setEditingClue({ ...editingClue, text: e.target.value })}
                      className="clue-input"
                    />
                    <input
                      type="text"
                      value={editingClue.answer}
                      onChange={(e) => setEditingClue({ ...editingClue, answer: e.target.value.toUpperCase() })}
                      className="clue-input"
                    />
                    <div className="clue-actions">
                      <button onClick={saveEditing} className="btn btn-primary btn-sm">
                        Save
                      </button>
                      <button onClick={cancelEditing} className="btn btn-secondary btn-sm">
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="clue-display">
                    <div className="clue-info">
                      <span className="clue-direction">{clue.direction}</span>
                      <span className="clue-position">({clue.startRow}, {clue.startCol})</span>
                      <span className="clue-length">{clue.length} letters</span>
                    </div>
                    <div className="clue-content">
                      <div className="clue-text">{clue.text}</div>
                      <div className="clue-answer">{clue.answer}</div>
                    </div>
                    <div className="clue-actions">
                      <button onClick={() => startEditing(clue)} className="btn btn-secondary btn-sm">
                        Edit
                      </button>
                      <button onClick={() => deleteClue(clue.id)} className="btn btn-danger btn-sm">
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ClueEditor;

