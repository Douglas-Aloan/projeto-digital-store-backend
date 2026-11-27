require('dotenv').config({ quiet: true });
const path = require('node:path');
const crypto = require('node:crypto');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
process.env.UPLOAD_DIR = path.resolve(__dirname, '../.local/test-uploads');
const database = process.env.TEST_DB_NAME || 'digital_store_test';
if (!database.endsWith('_test') || database === process.env.DB_NAME) {
  throw new Error('Os testes só podem usar um banco separado, com nome terminado em _test.');
}
