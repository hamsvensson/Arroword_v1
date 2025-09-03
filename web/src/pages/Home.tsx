import React from 'react';
import { Link } from 'react-router-dom';
import './Home.css';

const Home: React.FC = () => {
  return (
    <div className="home">
      <div className="hero">
        <h1>Welcome to Arroword</h1>
        <p className="subtitle">
          Create and solve Swedish crossword puzzles with our intuitive interface
        </p>
        <div className="hero-buttons">
          <Link to="/create" className="btn btn-primary">
            Create New Puzzle
          </Link>
          <Link to="/library" className="btn btn-secondary">
            Browse Puzzles
          </Link>
        </div>
      </div>

      <div className="features">
        <div className="feature-card">
          <div className="feature-icon">✏️</div>
          <h3>Create Puzzles</h3>
          <p>
            Design arroword puzzles with our visual grid editor. 
            Add clues, set difficulty, and publish for others to solve.
          </p>
        </div>

        <div className="feature-card">
          <div className="feature-icon">🧩</div>
          <h3>Solve Puzzles</h3>
          <p>
            Challenge yourself with puzzles from our library. 
            Track your progress and compete with friends.
          </p>
        </div>

        <div className="feature-card">
          <div className="feature-icon">📱</div>
          <h3>Multi-Platform</h3>
          <p>
            Access your puzzles on any device. 
            Create on desktop, solve on mobile.
          </p>
        </div>
      </div>

      <div className="about-arroword">
        <h2>What are Arroword Puzzles?</h2>
        <p>
          Arroword puzzles are a unique type of crossword where clues are written 
          outside the grid with arrows pointing to where the answers should be placed. 
          This creates an engaging solving experience that's perfect for puzzle enthusiasts.
        </p>
      </div>
    </div>
  );
};

export default Home;

