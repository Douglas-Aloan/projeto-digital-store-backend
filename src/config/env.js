require('dotenv').config({ quiet: true });
const path = require('node:path');

const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) {
  throw new Error('Configure JWT_SECRET no .env com pelo menos 32 bytes. Execute npm run setup.');
}

module.exports = {
  secret,
  tokenExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
  port: Number(process.env.PORT || 3000),
  publicUrl: (process.env.PUBLIC_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/$/, ''),
  uploadDir: path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads')),
};
