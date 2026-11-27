const app = require('./app');
const { sequelize } = require('./models');
const env = require('./config/env');

async function start() {
  await sequelize.authenticate();
  const server = app.listen(env.port, '127.0.0.1', () => console.log(`API: http://localhost:${env.port} | Documentação: http://localhost:${env.port}/docs`));
  async function stop() {
    server.close(async () => { await sequelize.close(); process.exit(0); });
  }
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

start().catch(error => { console.error(`Não foi possível iniciar a API: ${error.message}`); process.exit(1); });
