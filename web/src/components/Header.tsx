import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import './Header.css';

const Header: React.FC = () => {
  const location = useLocation();

  const isActive = (path: string) => {
    return location.pathname === path;
  };

  return (
    <header className="header">
      <div className="header-content">
        <Link to="/" className="logo">
          🧩 Arroword
        </Link>
        <nav className="nav">
          <Link 
            to="/" 
            className={`nav-link ${isActive('/') ? 'active' : ''}`}
          >
            Home
          </Link>
          <Link 
            to="/create" 
            className={`nav-link ${isActive('/create') ? 'active' : ''}`}
          >
            Create Puzzle
          </Link>
          <Link 
            to="/library" 
            className={`nav-link ${isActive('/library') ? 'active' : ''}`}
          >
            Puzzle Library
          </Link>
        </nav>
      </div>
    </header>
  );
};

export default Header;

