const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

// Database configuration
const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'arroword_db'
};

// Word categorization logic
function categorizeWord(word) {
  const lowerWord = word.toLowerCase();
  
  // Common Swedish word categories
  if (lowerWord.length <= 4) return 'kort';
  if (lowerWord.length <= 6) return 'medel';
  if (lowerWord.length <= 8) return 'lång';
  return 'mycket_lång';
}

function assignDifficulty(word) {
  const length = word.length;
  
  if (length <= 4) return 'easy';
  if (length <= 7) return 'medium';
  return 'hard';
}

function calculateFrequencyScore(word) {
  const length = word.length;
  let score = 10;
  
  // Shorter words are more common
  if (length <= 3) score = 10;
  else if (length <= 5) score = 9;
  else if (length <= 7) score = 7;
  else if (length <= 9) score = 5;
  else score = 3;
  
  // Bonus for common letter patterns
  if (word.includes('A') || word.includes('E') || word.includes('R')) score += 1;
  
  return Math.min(score, 10);
}

async function importWords() {
  let connection;
  
  try {
    console.log('🔌 Connecting to database...');
    connection = await mysql.createConnection(dbConfig);
    
    console.log('📖 Reading word list file...');
    const wordListPath = path.join(__dirname, '../../wordlist_sv.txt');
    const wordList = fs.readFileSync(wordListPath, 'utf8')
      .split('\n')
      .map(word => word.trim())
      .filter(word => word.length > 0 && word.length <= 50); // Filter valid words
    
    console.log(`📊 Found ${wordList.length} words to import`);
    
    // Prepare batch insert
    const batchSize = 1000;
    let importedCount = 0;
    
    for (let i = 0; i < wordList.length; i += batchSize) {
      const batch = wordList.slice(i, i + batchSize);
      
      // Build the SQL query dynamically for this batch
      const placeholders = batch.map(() => '(?, ?, ?, ?, ?, ?)').join(', ');
      const sql = `
        INSERT INTO words (word, length, language, category, difficulty, frequency_score)
        VALUES ${placeholders}
        ON DUPLICATE KEY UPDATE
          category = VALUES(category),
          difficulty = VALUES(difficulty),
          frequency_score = VALUES(frequency_score),
          updated_at = CURRENT_TIMESTAMP
      `;
      
      // Flatten the values array
      const values = batch.flatMap(word => [
        word.toUpperCase(),
        word.length,
        'sv',
        categorizeWord(word),
        assignDifficulty(word),
        calculateFrequencyScore(word)
      ]);
      
      await connection.execute(sql, values);
      importedCount += batch.length;
      
      console.log(`📥 Imported batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(wordList.length / batchSize)} (${importedCount}/${wordList.length} words)`);
    }
    
    console.log('✅ Word import completed successfully!');
    
    // Show some statistics
    const [stats] = await connection.execute(`
      SELECT 
        COUNT(*) as total_words,
        MIN(length) as min_length,
        MAX(length) as max_length,
        AVG(length) as avg_length,
        COUNT(DISTINCT category) as categories,
        COUNT(DISTINCT difficulty) as difficulties
      FROM words
    `);
    
    console.log('\n📈 Database Statistics:');
    console.log(`Total words: ${stats[0].total_words}`);
    console.log(`Length range: ${stats[0].min_length} - ${stats[0].max_length} letters`);
    console.log(`Average length: ${stats[0].avg_length.toFixed(1)} letters`);
    console.log(`Categories: ${stats[0].categories}`);
    console.log(`Difficulties: ${stats[0].difficulties}`);
    
  } catch (error) {
    console.error('❌ Error importing words:', error);
  } finally {
    if (connection) {
      await connection.end();
      console.log('🔌 Database connection closed');
    }
  }
}

// Run the import
if (require.main === module) {
  importWords();
}

module.exports = { importWords };
