require('dotenv').config({ quiet: true });

const common = {
  username: process.env.DB_USER || 'digital_store',
  password: process.env.DB_PASSWORD || '',
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3307),
  dialect: 'mysql',
  logging: false,
  define: { underscored: true },
  pool: { max: 5, min: 0, idle: 10000 },
};

module.exports = {
  development: { ...common, database: process.env.DB_NAME || 'digital_store' },
  test: { ...common, database: process.env.TEST_DB_NAME || 'digital_store_test' },
  production: { ...common, database: process.env.DB_NAME || 'digital_store' },
};
