-- Create default user for puzzle creation
-- This allows us to create puzzles without implementing full authentication yet

USE arroword_db;

-- Insert a default user (password is 'password' - change this in production!)
INSERT IGNORE INTO users (id, username, email, password_hash, role) VALUES 
(1, 'default_user', 'default@arroword.com', '$2b$10$rQZ8K9LmN2PqR3S4T5U6V7W8X9Y0Z1A2B3C4D5E6F7G8H9I0J1K2L3M4N5O6P', 'creator');

-- Update auto-increment to start after our default user
ALTER TABLE users AUTO_INCREMENT = 2;

