const HttpError = require('./HttpError');

function fail(message) { throw new HttpError(400, message); }

function object(value, label = 'Corpo da requisição') {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${label} deve ser um objeto.`);
  return value;
}

function text(value, field, max = 255) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) fail(`${field} é obrigatório e deve ter até ${max} caracteres.`);
  return value.trim();
}

function integer(value, field = 'id', min = 1, max = 2147483647) {
  if ((typeof value !== 'number' && typeof value !== 'string') || !/^\d+$/.test(String(value))) fail(`${field} deve ser um número inteiro.`);
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < min || number > max) fail(`${field} fora do intervalo permitido.`);
  return number;
}

function boolean(value, field) {
  if (typeof value !== 'boolean') fail(`${field} deve ser true ou false.`);
  return value;
}

function slug(value) {
  const result = text(value, 'slug');
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(result)) fail('slug deve usar letras minúsculas, números e hífens.');
  return result;
}

function email(value) {
  const result = text(value, 'email').toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)) fail('Email inválido.');
  return result;
}

function password(value) {
  if (typeof value !== 'string' || value.length < 6 || Buffer.byteLength(value) > 72) fail('A senha deve ter pelo menos 6 caracteres e no máximo 72 bytes.');
  return value;
}

function money(value, field) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 99999999.99) fail(`${field} deve ser um valor numérico positivo ou zero.`);
  if (Math.abs(value * 100 - Math.round(value * 100)) > 0.000001) fail(`${field} deve ter no máximo duas casas decimais.`);
  return value;
}

function list(value, field, max = 30) {
  if (!Array.isArray(value) || value.length > max) fail(`${field} deve ser uma lista de até ${max} itens.`);
  return value;
}

function pagination(query, fields) {
  const limit = query.limit === '-1' ? -1 : integer(query.limit ?? 12, 'limit', 1, 100);
  const page = limit === -1 ? 1 : integer(query.page ?? 1, 'page', 1, 100000);
  let selected = fields;
  if (query.fields !== undefined) {
    if (typeof query.fields !== 'string') fail('fields deve ser uma lista de nomes separados por vírgula.');
    selected = [...new Set(query.fields.split(',').map(field => field.trim()))];
    if (selected.some(field => !fields.includes(field))) fail('fields contém um campo inválido.');
  }
  return { limit, page, fields: selected, sql: limit === -1 ? {} : { limit, offset: (page - 1) * limit } };
}

function selectFields(value, fields) {
  return Object.fromEntries(fields.map(field => [field, value[field]]));
}

module.exports = { fail, object, text, integer, boolean, slug, email, password, money, list, pagination, selectFields };
