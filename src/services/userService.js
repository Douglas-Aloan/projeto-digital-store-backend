const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { User } = require('../models');
const env = require('../config/env');
const v = require('../utils/validation');
const HttpError = require('../utils/HttpError');

const publicUser = (user) => ({ id: user.id, firstname: user.firstname, surname: user.surname, email: user.email });

async function create(body) {
  v.object(body);
  const data = { firstname: v.text(body.firstname, 'firstname'), surname: v.text(body.surname, 'surname'), email: v.email(body.email) };
  const password = v.password(body.password);
  if (password !== body.confirmPassword) v.fail('As senhas não conferem.');
  data.password = await bcrypt.hash(password, 12);
  return publicUser(await User.create(data));
}

async function token(body) {
  v.object(body);
  const email = v.email(body.email);
  const password = v.password(body.password);
  const user = await User.scope('withPassword').findOne({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.password))) throw new HttpError(400, 'Email ou senha incorretos.');
  return { token: jwt.sign({}, env.secret, { subject: String(user.id), algorithm: 'HS256', expiresIn: env.tokenExpiresIn, issuer: 'digital-store', audience: 'digital-store-api' }) };
}

async function ownUser(id, callerId) {
  id = v.integer(id);
  if (id !== callerId) throw new HttpError(403, 'Você só pode acessar ou alterar o seu próprio usuário.');
  const user = await User.findByPk(id);
  if (!user) throw new HttpError(404, 'Usuário não encontrado.');
  return user;
}

async function update(id, callerId, body) {
  const user = await ownUser(id, callerId);
  v.object(body);
  const data = { firstname: v.text(body.firstname, 'firstname'), surname: v.text(body.surname, 'surname'), email: v.email(body.email) };
  await user.update(data);
}

module.exports = { create, token, ownUser, update, publicUser };
