const jwt = require('jsonwebtoken');
const { User } = require('../models');
const env = require('../config/env');
const HttpError = require('../utils/HttpError');

async function auth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !/^Bearer \S+$/i.test(header)) throw new HttpError(401, 'Envie um token no cabeçalho Authorization: Bearer.');
  let payload;
  try {
    payload = jwt.verify(header.slice(7), env.secret, { algorithms: ['HS256'], issuer: 'digital-store', audience: 'digital-store-api' });
  } catch {
    throw new HttpError(401, 'Token inválido ou expirado.');
  }
  if (typeof payload !== 'object' || !/^\d+$/.test(payload.sub)) throw new HttpError(401, 'Token inválido.');
  const user = await User.findByPk(payload.sub);
  if (!user) throw new HttpError(401, 'Usuário do token não existe mais.');
  req.user = user;
  next();
}

module.exports = auth;
