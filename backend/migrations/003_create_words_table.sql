-- Migration: Create words table for word suggestions
-- Date: 2025-01-27
-- Description: Adds a comprehensive words table to support pattern-based word suggestions

CREATE TABLE IF NOT EXISTS words (
  id INT PRIMARY KEY AUTO_INCREMENT,
  word VARCHAR(50) NOT NULL,
  length INT NOT NULL,
  language VARCHAR(10) DEFAULT 'sv',
  category VARCHAR(100),
  difficulty ENUM('easy', 'medium', 'hard') DEFAULT 'medium',
  frequency_score INT DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  -- Indexes for fast pattern matching
  INDEX idx_language_length (language, length),
  INDEX idx_word_pattern (length, word),
  INDEX idx_category (category),
  INDEX idx_difficulty (difficulty),
  INDEX idx_frequency (frequency_score DESC),
  
  -- Full-text search on word content
  FULLTEXT idx_word_text (word),
  
  -- Ensure word uniqueness per language
  UNIQUE KEY unique_word_language (word, language)
);

-- Add some sample categories for organization
INSERT INTO words (word, length, language, category, difficulty, frequency_score) VALUES
('HUS', 3, 'sv', 'byggnad', 'easy', 10),
('BIL', 3, 'sv', 'transport', 'easy', 10),
('BOK', 3, 'sv', 'utbildning', 'easy', 10),
('SKOLA', 5, 'sv', 'utbildning', 'easy', 9),
('NATUR', 5, 'sv', 'miljö', 'easy', 9),
('ELEFANT', 8, 'sv', 'djur', 'medium', 7),
('UNIVERSITET', 12, 'sv', 'utbildning', 'hard', 5)
ON DUPLICATE KEY UPDATE
  frequency_score = VALUES(frequency_score),
  updated_at = CURRENT_TIMESTAMP;

