const express = require('express');
const swaggerUi = require('swagger-ui-express');
const env = require('./config/env');
const routes = require('./routes');
const errorHandler = require('./middleware/errorHandler');
const openapi = require('./config/openapi');
const parseQuery = require('./utils/parseQuery');

const app = express();
app.disable('x-powered-by');
app.set('query parser', parseQuery);
app.use(express.json({ limit: '25mb' }));
app.get('/', (req, res) => res.json({ name: 'Digital Store API', docs: '/docs' }));
app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.get('/openapi.json', (req, res) => res.json(openapi));
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi));
app.use('/uploads', express.static(env.uploadDir, { dotfiles: 'deny', setHeaders: res => res.setHeader('X-Content-Type-Options', 'nosniff') }));
app.use('/v1', routes);
app.use((req, res) => res.status(404).json({ message: 'Rota não encontrada.' }));
app.use(errorHandler);

module.exports = app;
