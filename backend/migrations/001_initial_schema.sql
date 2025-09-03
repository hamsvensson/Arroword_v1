-- Initial database schema for Arroword application
-- Run this file to create the basic table structure

USE arroword_db;

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE,
    role ENUM('user', 'creator', 'admin') DEFAULT 'user'
);

-- Puzzles table
CREATE TABLE IF NOT EXISTS puzzles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    grid_width INT NOT NULL,
    grid_height INT NOT NULL,
    grid_data JSON NOT NULL, -- Stores the actual puzzle grid
    clues_data JSON NOT NULL, -- Stores clues and their positions
    difficulty ENUM('easy', 'medium', 'hard', 'expert') DEFAULT 'medium',
    created_by INT NOT NULL,
    is_published BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_difficulty (difficulty),
    INDEX idx_created_by (created_by),
    INDEX idx_is_published (is_published)
);

-- User puzzle progress table
CREATE TABLE IF NOT EXISTS user_puzzle_progress (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    puzzle_id INT NOT NULL,
    current_grid_state JSON, -- Stores user's current progress
    completed BOOLEAN DEFAULT FALSE,
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL,
    time_spent_seconds INT DEFAULT 0,
    hints_used INT DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (puzzle_id) REFERENCES puzzles(id) ON DELETE CASCADE,
    UNIQUE KEY unique_user_puzzle (user_id, puzzle_id),
    INDEX idx_user_id (user_id),
    INDEX idx_puzzle_id (puzzle_id),
    INDEX idx_completed (completed)
);

-- Puzzle categories table (for organizing puzzles)
CREATE TABLE IF NOT EXISTS puzzle_categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Puzzle-category relationship table
CREATE TABLE IF NOT EXISTS puzzle_categories_relation (
    puzzle_id INT NOT NULL,
    category_id INT NOT NULL,
    PRIMARY KEY (puzzle_id, category_id),
    FOREIGN KEY (puzzle_id) REFERENCES puzzles(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES puzzle_categories(id) ON DELETE CASCADE
);

-- Insert some default categories
INSERT IGNORE INTO puzzle_categories (name, description) VALUES
('General', 'General knowledge puzzles'),
('Sports', 'Sports-related puzzles'),
('History', 'Historical puzzles'),
('Science', 'Science and technology puzzles'),
('Entertainment', 'Movies, music, and entertainment puzzles');

-- Create indexes for better performance
CREATE INDEX idx_puzzles_grid_dimensions ON puzzles(grid_width, grid_height);
CREATE INDEX idx_user_progress_time ON user_puzzle_progress(time_spent_seconds);
CREATE INDEX idx_puzzles_created_date ON puzzles(created_at);

