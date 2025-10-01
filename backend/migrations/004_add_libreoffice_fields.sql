-- Add LibreOffice-specific fields to words table
-- This migration adds fields to support LibreOffice dictionary integration

-- Add new columns for enhanced word metadata
ALTER TABLE words ADD COLUMN source VARCHAR(50) DEFAULT 'original';
ALTER TABLE words ADD COLUMN word_type VARCHAR(20) DEFAULT 'root';
ALTER TABLE words ADD COLUMN inflection_flags TEXT;

-- Add indexes for better performance with new fields
CREATE INDEX idx_words_source ON words(source);
CREATE INDEX idx_words_type ON words(word_type);
CREATE INDEX idx_words_source_language ON words(source, language);
CREATE INDEX idx_words_type_length ON words(word_type, length);

-- Update existing words to have 'original' source
UPDATE words SET source = 'original' WHERE source IS NULL;

-- Add comments for documentation
ALTER TABLE words MODIFY COLUMN source VARCHAR(50) COMMENT 'Source of the word: original, libreoffice, etc.';
ALTER TABLE words MODIFY COLUMN word_type VARCHAR(20) COMMENT 'Type of word: root, inflected, compound, etc.';
ALTER TABLE words MODIFY COLUMN inflection_flags TEXT COMMENT 'Hunspell affix flags for inflection rules';
