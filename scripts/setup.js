const fs = require('node:fs');
const crypto = require('node:crypto');
const path = require('node:path');

const file = path.resolve(__dirname, '../.env');
if (fs.existsSync(file)) {
  console.log('O .env já existe e foi preservado.');
} else {
  let content = fs.readFileSync(path.resolve(__dirname, '../.env.example'), 'utf8');
  for (const key of ['DB_PASSWORD', 'MYSQL_ROOT_PASSWORD', 'JWT_SECRET']) {
    content = content.replace(new RegExp(`^${key}=$`, 'm'), `${key}=${crypto.randomBytes(32).toString('hex')}`);
  }
  fs.writeFileSync(file, content, { mode: 0o600, flag: 'wx' });
  console.log('Arquivo .env criado com chaves locais aleatórias.');
}
