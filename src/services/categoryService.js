const { Category } = require('../models');
const v = require('../utils/validation');
const HttpError = require('../utils/HttpError');

const fields = ['id', 'name', 'slug', 'use_in_menu'];
const serialize = (category) => v.selectFields(category.get({ plain: true }), fields);

function validate(body) {
  v.object(body);
  const data = { name: v.text(body.name, 'name'), slug: v.slug(body.slug) };
  if (body.use_in_menu !== undefined) data.use_in_menu = v.boolean(body.use_in_menu, 'use_in_menu');
  return data;
}

async function get(id) {
  const category = await Category.findByPk(v.integer(id));
  if (!category) throw new HttpError(404, 'Categoria não encontrada.');
  return category;
}

async function search(query) {
  const paging = v.pagination(query, fields);
  const where = {};
  if (query.use_in_menu !== undefined) {
    if (!['true', 'false'].includes(query.use_in_menu)) v.fail('use_in_menu deve ser true ou false.');
    where.use_in_menu = query.use_in_menu === 'true';
  }
  const { count, rows } = await Category.findAndCountAll({ where, attributes: paging.fields, order: [['id', 'ASC']], ...paging.sql });
  return { data: rows.map(row => row.get({ plain: true })), total: count, limit: paging.limit, page: paging.page };
}

module.exports = { validate, get, search, serialize };
