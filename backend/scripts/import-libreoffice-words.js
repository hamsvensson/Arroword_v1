const fs = require('fs');
const path = require('path');
const { initializeDatabase, getPool } = require('../dist/config/database');

/**
 * Import LibreOffice Swedish dictionary words into the database
 * This script processes the .dic file and imports root words with metadata
 */

async function importLibreOfficeWords() {
  console.log('🚀 Starting LibreOffice Swedish dictionary import...');
  
  await initializeDatabase();
  const pool = getPool();
  
  try {
    // First, ensure the database schema is up to date
    console.log('🔧 Ensuring database schema is up to date...');
    await ensureSchema(pool);
    
    // Read the dictionary file
    const dicPath = path.join(__dirname, '../../sv_SE.dic');
    const affPath = path.join(__dirname, '../../sv_SE.aff');
    
    if (!fs.existsSync(dicPath)) {
      throw new Error('sv_SE.dic file not found. Please download it first.');
    }
    
    console.log('📖 Reading dictionary file...');
    const dicContent = fs.readFileSync(dicPath, 'utf8');
    const lines = dicContent.split('\n');
    
    // First line contains the word count
    const wordCount = parseInt(lines[0]);
    console.log(`📊 Dictionary contains ${wordCount} words`);
    
    // Process words (skip first line with count)
    const words = [];
    const processedWords = new Set();
    
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line || line.startsWith('#')) continue;
      
      // Extract word and affix flags
      const [word, flags] = line.split('/');
      if (!word) continue;
      
      const cleanWord = word.trim().toUpperCase();
      
      // Skip very short words, numbers, and symbols
      if (cleanWord.length < 2 || /^[0-9\-\.,:;!?]+$/.test(cleanWord)) {
        continue;
      }
      
      // Skip duplicates
      if (processedWords.has(cleanWord)) {
        continue;
      }
      
      processedWords.add(cleanWord);
      
      // Categorize words
      const category = categorizeWord(cleanWord);
      const difficulty = calculateDifficulty(cleanWord, flags);
      const frequencyScore = calculateFrequencyScore(cleanWord, flags);
      
      words.push({
        word: cleanWord,
        length: cleanWord.length,
        category: category,
        difficulty: difficulty,
        frequency_score: frequencyScore,
        source: 'libreoffice',
        word_type: 'root',
        inflection_flags: flags || null
      });
    }
    
    console.log(`✅ Processed ${words.length} unique words`);
    
    // Clear existing LibreOffice words
    console.log('🗑️  Clearing existing LibreOffice words...');
    await pool.query('DELETE FROM words WHERE source = ?', ['libreoffice']);
    
    // Insert words in batches
    console.log('💾 Inserting words into database...');
    const batchSize = 1000;
    let inserted = 0;
    
    for (let i = 0; i < words.length; i += batchSize) {
      const batch = words.slice(i, i + batchSize);
      
      const values = batch.map(word => [
        word.word,
        word.length,
        word.category,
        word.difficulty,
        word.frequency_score,
        'sv',
        word.source,
        word.word_type,
        word.inflection_flags
      ]);
      
      const placeholders = batch.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
      
      await pool.query(`
        INSERT IGNORE INTO words (word, length, category, difficulty, frequency_score, language, source, word_type, inflection_flags)
        VALUES ${placeholders}
      `, values.flat());
      
      inserted += batch.length;
      console.log(`📝 Inserted ${inserted}/${words.length} words`);
    }
    
    console.log('🎉 LibreOffice dictionary import completed successfully!');
    console.log(`📊 Total words imported: ${inserted}`);
    
    // Show statistics
    const [stats] = await pool.query(`
      SELECT 
        COUNT(*) as total_words,
        COUNT(DISTINCT length) as length_range,
        MIN(length) as min_length,
        MAX(length) as max_length,
        AVG(frequency_score) as avg_frequency
      FROM words 
      WHERE source = 'libreoffice'
    `);
    
    console.log('\n📈 Import Statistics:');
    console.log(`   Total words: ${stats[0].total_words}`);
    console.log(`   Length range: ${stats[0].min_length}-${stats[0].max_length} letters`);
    console.log(`   Average frequency score: ${Number(stats[0].avg_frequency).toFixed(2)}`);
    
  } catch (error) {
    console.error('❌ Error importing LibreOffice words:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

/**
 * Categorize words based on their characteristics
 */
function categorizeWord(word) {
  // Common Swedish word patterns
  if (word.length <= 3) return 'kort';
  if (word.length <= 6) return 'vanlig';
  if (word.length <= 10) return 'medellång';
  if (word.length <= 15) return 'lång';
  return 'mycket_lång';
}

/**
 * Calculate difficulty based on word characteristics
 */
function calculateDifficulty(word, flags) {
  // Simple difficulty calculation
  if (word.length <= 4) return 'easy';
  if (word.length <= 7) return 'medium';
  if (word.length <= 12) return 'hard';
  return 'expert';
}

/**
 * Calculate frequency score based on word characteristics
 */
function calculateFrequencyScore(word, flags) {
  let score = 5; // Base score
  
  // Length factor (shorter words are more common)
  if (word.length <= 3) score += 3;
  else if (word.length <= 5) score += 2;
  else if (word.length <= 7) score += 1;
  else if (word.length > 10) score -= 2;
  
  // Common Swedish letters boost score
  const commonLetters = ['A', 'E', 'I', 'O', 'U', 'R', 'S', 'T', 'N'];
  const commonCount = word.split('').filter(letter => commonLetters.includes(letter)).length;
  score += Math.floor(commonCount / 2);
  
  // Rare letters reduce score
  const rareLetters = ['Q', 'X', 'Z', 'W'];
  const rareCount = word.split('').filter(letter => rareLetters.includes(letter)).length;
  score -= rareCount * 2;
  
  // Ensure score is within reasonable bounds
  return Math.max(1, Math.min(10, score));
}

// Run the import if this script is executed directly
if (require.main === module) {
  importLibreOfficeWords()
    .then(() => {
      console.log('✅ Import completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Import failed:', error);
      process.exit(1);
    });
}

/**
 * Ensure the database schema has the required columns
 */
async function ensureSchema(pool) {
  try {
    // Check if source column exists
    const [columns] = await pool.query(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'words' 
      AND COLUMN_NAME = 'source'
    `);
    
    if (columns.length === 0) {
      console.log('📝 Adding source column...');
      await pool.query('ALTER TABLE words ADD COLUMN source VARCHAR(50) DEFAULT "original"');
    }
    
    // Check if word_type column exists
    const [wordTypeColumns] = await pool.query(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'words' 
      AND COLUMN_NAME = 'word_type'
    `);
    
    if (wordTypeColumns.length === 0) {
      console.log('📝 Adding word_type column...');
      await pool.query('ALTER TABLE words ADD COLUMN word_type VARCHAR(20) DEFAULT "root"');
    }
    
    // Check if inflection_flags column exists
    const [flagsColumns] = await pool.query(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'words' 
      AND COLUMN_NAME = 'inflection_flags'
    `);
    
    if (flagsColumns.length === 0) {
      console.log('📝 Adding inflection_flags column...');
      await pool.query('ALTER TABLE words ADD COLUMN inflection_flags TEXT');
    }
    
    // Update existing words to have 'original' source
    await pool.query('UPDATE words SET source = "original" WHERE source IS NULL');
    
    console.log('✅ Database schema is up to date');
    
  } catch (error) {
    console.error('❌ Error updating schema:', error);
    throw error;
  }
}

module.exports = { importLibreOfficeWords };
