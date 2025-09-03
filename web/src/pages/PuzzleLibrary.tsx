import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import './PuzzleLibrary.css';

interface Puzzle {
  id: number;
  title: string;
  description: string;
  difficulty: string;
  grid_width: number;
  grid_height: number;
  created_at: string;
  // Note: createdBy is not in our current database schema
}

const PuzzleLibrary: React.FC = () => {
  const [puzzles, setPuzzles] = useState<Puzzle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'difficulty' | 'title'>('newest');

  useEffect(() => {
    fetchPuzzles();
  }, []);

  const fetchPuzzles = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch('http://localhost:3001/api/puzzles');
      
      if (!response.ok) {
        throw new Error(`Failed to fetch puzzles: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      setPuzzles(data);
    } catch (err) {
      console.error('Error fetching puzzles:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch puzzles');
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePuzzle = async (puzzleId: number, puzzleTitle: string) => {
    if (!window.confirm(`Are you sure you want to delete "${puzzleTitle}"?`)) {
      return;
    }

    try {
      const response = await fetch(`http://localhost:3001/api/puzzles/${puzzleId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error(`Failed to delete puzzle: ${response.status} ${response.statusText}`);
      }

      // Remove the deleted puzzle from the local state
      setPuzzles(prevPuzzles => prevPuzzles.filter(puzzle => puzzle.id !== puzzleId));
      
      alert('Puzzle deleted successfully!');
    } catch (err) {
      console.error('Error deleting puzzle:', err);
      alert(err instanceof Error ? err.message : 'Failed to delete puzzle');
    }
  };

  const filteredPuzzles = puzzles.filter(puzzle => {
    const matchesSearch = puzzle.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (puzzle.description && puzzle.description.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesDifficulty = difficultyFilter === 'all' || puzzle.difficulty === difficultyFilter;
    
    return matchesSearch && matchesDifficulty;
  });

  const sortedPuzzles = [...filteredPuzzles].sort((a, b) => {
    switch (sortBy) {
      case 'newest':
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      case 'oldest':
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      case 'difficulty':
        const difficultyOrder = { easy: 1, medium: 2, hard: 3, expert: 4 };
        return (difficultyOrder[a.difficulty as keyof typeof difficultyOrder] || 0) - (difficultyOrder[b.difficulty as keyof typeof difficultyOrder] || 0);
      case 'title':
        return a.title.localeCompare(b.title);
      default:
        return 0;
    }
  });

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty.toLowerCase()) {
      case 'easy': return '#28a745';
      case 'medium': return '#ffc107';
      case 'hard': return '#dc3545';
      case 'expert': return '#6f42c1';
      default: return '#6c757d';
    }
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="loading-spinner"></div>
        <p>Loading puzzles...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="error-state">
        <h2>Error Loading Puzzles</h2>
        <p>{error}</p>
        <button onClick={fetchPuzzles} className="btn btn-primary">
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="puzzle-library">
      <div className="library-header">
        <h1>Puzzle Library</h1>
        <p>Browse and solve arroword puzzles created by our community</p>
        <button onClick={fetchPuzzles} className="btn btn-secondary btn-sm">
          🔄 Refresh
        </button>
      </div>

      <div className="library-controls">
        <div className="search-section">
          <input
            type="text"
            placeholder="Search puzzles..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
        </div>

        <div className="filters-section">
          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            className="filter-select"
          >
            <option value="all">All Difficulties</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
            <option value="expert">Expert</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="sort-select"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="difficulty">By Difficulty</option>
            <option value="title">Alphabetical</option>
          </select>
        </div>
      </div>

      <div className="puzzles-grid">
        {sortedPuzzles.length === 0 ? (
          <div className="no-puzzles">
            {puzzles.length === 0 ? (
              <>
                <p>No puzzles have been created yet.</p>
                <p>Be the first to create an arroword puzzle!</p>
                <Link to="/create" className="btn btn-primary">
                  Create First Puzzle
                </Link>
              </>
            ) : (
              <>
                <p>No puzzles found matching your criteria.</p>
                <p>Try adjusting your search or filters.</p>
              </>
            )}
          </div>
        ) : (
          sortedPuzzles.map(puzzle => (
            <div key={puzzle.id} className="puzzle-card">
              <div className="puzzle-header">
                <h3 className="puzzle-title">{puzzle.title}</h3>
                <span 
                  className={`difficulty-badge ${puzzle.difficulty.toLowerCase()}`}
                  style={{ backgroundColor: getDifficultyColor(puzzle.difficulty) }}
                >
                  {puzzle.difficulty}
                </span>
              </div>
              
              <p className="puzzle-description">
                {puzzle.description || 'No description provided'}
              </p>
              
              <div className="puzzle-meta">
                <span className="grid-size">
                  Grid: {puzzle.grid_width} × {puzzle.grid_height}
                </span>
                <span className="date">
                  {new Date(puzzle.created_at).toLocaleDateString()}
                </span>
              </div>

              <div className="puzzle-actions">
                <Link 
                  to={`/solve/${puzzle.id}`} 
                  className="btn btn-primary"
                >
                  Start Solving
                </Link>
                <button 
                  className="btn btn-danger btn-sm"
                  onClick={() => handleDeletePuzzle(puzzle.id, puzzle.title)}
                >
                  🗑️ Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="library-footer">
        <p>Can't find what you're looking for?</p>
        <Link to="/create" className="btn btn-primary">
          Create Your Own Puzzle
        </Link>
      </div>
    </div>
  );
};

export default PuzzleLibrary;
