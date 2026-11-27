const { Op } = require('sequelize');
const { sequelize, Product, Category, ProductCategory, ProductImage, ProductOption } = require('../models');
const v = require('../utils/validation');
const HttpError = require('../utils/HttpError');
const media = require('./imageService');
const env = require('../config/env');

const fields = ['id', 'enabled', 'name', 'slug', 'use_in_menu', 'stock', 'description', 'price', 'price_with_discount', 'category_ids', 'images', 'options'];
const includes = [
  { model: Category, as: 'categories', attributes: ['id'], through: { attributes: [] } },
  { model: ProductImage, as: 'images', separate: true, order: [['id', 'ASC']] },
  { model: ProductOption, as: 'options', separate: true, order: [['id', 'ASC']] },
];

function serialize(product) {
  const row = product.get({ plain: true });
  return {
    id: row.id, enabled: row.enabled, name: row.name, slug: row.slug, use_in_menu: row.use_in_menu,
    stock: row.stock, description: row.description, price: Number(row.price), price_with_discount: Number(row.price_with_discount),
    category_ids: (row.categories || []).map(category => category.id).sort((a, b) => a - b),
    images: (row.images || []).map(image => ({ id: image.id, enabled: image.enabled, content: image.path.startsWith('/') ? `${env.publicUrl}${image.path}` : image.path })),
    options: (row.options || []).map(option => ({ id: option.id, title: option.title, shape: option.shape, radius: option.radius, type: option.type, values: option.values.split(',') })),
  };
}

function validate(body) {
  v.object(body);
  const data = {
    name: v.text(body.name, 'name'), slug: v.slug(body.slug),
    price: v.money(body.price, 'price'), price_with_discount: v.money(body.price_with_discount, 'price_with_discount'),
  };
  if (data.price_with_discount > data.price) v.fail('O preço com desconto não pode ser maior que o preço original.');
  for (const field of ['enabled', 'use_in_menu']) if (body[field] !== undefined) data[field] = v.boolean(body[field], field);
  if (body.stock !== undefined) data.stock = v.integer(body.stock, 'stock', 0);
  if (body.description !== undefined) {
    if (body.description !== null && (typeof body.description !== 'string' || body.description.length > 1000)) v.fail('description deve ser um texto de até 1000 caracteres.');
    data.description = body.description;
  }
  for (const field of ['category_ids', 'images', 'options']) if (body[field] !== undefined) v.list(body[field], field, field === 'images' ? 10 : 30);
  return data;
}

function optionData(body) {
  v.object(body, 'Opção');
  const title = v.text(body.title, 'title');
  const shape = body.shape ?? 'square';
  const type = body.type ?? 'text';
  if (!['square', 'circle'].includes(shape)) v.fail('shape deve ser square ou circle.');
  if (!['text', 'color'].includes(type)) v.fail('type deve ser text ou color.');
  const radiusValue = typeof body.radius === 'string' ? body.radius.replace(/px$/, '') : body.radius;
  const radius = v.integer(radiusValue ?? 0, 'radius', 0, 100);
  const raw = body.values ?? body.value;
  const values = v.list(raw, 'values', 50).map(value => {
    const result = v.text(value, 'valor da opção', 100);
    if (result.includes(',')) v.fail('Cada valor de opção não pode conter vírgula.');
    return result;
  });
  if (!values.length || values.join(',').length > 1000) v.fail('Informe pelo menos uma opção, com até 1000 caracteres no total.');
  return { title, shape, type, radius, values: [...new Set(values)].join(',') };
}

async function setCategories(product, ids, transaction) {
  if (ids === undefined) return;
  const uniqueIds = [...new Set(ids.map(id => v.integer(id, 'category_id')))];
  const categories = await Category.findAll({ where: { id: uniqueIds }, transaction });
  if (categories.length !== uniqueIds.length) v.fail('Uma ou mais categorias não existem.');
  await product.setCategories(categories, { transaction });
}

async function changeImages(product, images, transaction, newFiles, oldFiles, creating) {
  if (images === undefined) return;
  const seen = new Set();
  for (const input of images) {
    v.object(input, 'Imagem');
    let image;
    if (input.id !== undefined) {
      if (creating) v.fail('Imagens novas não podem informar id.');
      const id = v.integer(input.id, 'image.id');
      if (seen.has(id)) v.fail('Imagem repetida no corpo da requisição.');
      seen.add(id);
      image = await ProductImage.findOne({ where: { id, product_id: product.id }, transaction });
      if (!image) v.fail('Imagem não pertence ao produto.');
    }
    if (input.deleted !== undefined) v.boolean(input.deleted, 'image.deleted');
    if (input.deleted) {
      if (!image) v.fail('Informe id para excluir a imagem.');
      oldFiles.push(image.path);
      await image.destroy({ transaction });
      continue;
    }
    const changes = {};
    if (input.enabled !== undefined) changes.enabled = v.boolean(input.enabled, 'image.enabled');
    if (input.content !== undefined) {
      if (image && typeof input.content === 'string' && /^https?:\/\//.test(input.content)) {
        const url = new URL(input.content);
        if (!['http:', 'https:'].includes(url.protocol) || input.content.length > 2048) v.fail('URL da imagem inválida.');
        const existingUrl = image.path.startsWith('/') ? `${env.publicUrl}${image.path}` : image.path;
        // Uma URL recebida na atualização apenas mantém a imagem já existente.
        if (input.content !== existingUrl) v.fail('Para substituir uma imagem, envie o conteúdo em base64.');
      } else {
        const extension = image?.path.split('.').pop();
        const type = input.type || ({ png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' }[extension]);
        changes.path = await media.save({ ...input, type }, newFiles);
        if (image) oldFiles.push(image.path);
      }
    } else if (!image) v.fail('Informe content para a nova imagem.');
    if (image) await image.update(changes, { transaction });
    else await ProductImage.create({ ...changes, product_id: product.id }, { transaction });
  }
}

async function changeOptions(product, options, transaction, creating) {
  if (options === undefined) return;
  const seen = new Set();
  for (const input of options) {
    v.object(input, 'Opção');
    let option;
    if (input.id !== undefined) {
      if (creating) v.fail('Opções novas não podem informar id.');
      const id = v.integer(input.id, 'option.id');
      if (seen.has(id)) v.fail('Opção repetida no corpo da requisição.');
      seen.add(id);
      option = await ProductOption.findOne({ where: { id, product_id: product.id }, transaction });
      if (!option) v.fail('Opção não pertence ao produto.');
    }
    if (input.deleted !== undefined) v.boolean(input.deleted, 'option.deleted');
    if (input.deleted) {
      if (!option) v.fail('Informe id para excluir a opção.');
      await option.destroy({ transaction });
      continue;
    }
    const previous = option ? { ...option.get({ plain: true }), values: option.values.split(',') } : {};
    const merged = { ...previous, ...input };
    if (input.value !== undefined && input.values === undefined) merged.values = input.value;
    const data = optionData(merged);
    if (option) await option.update(data, { transaction });
    else await ProductOption.create({ ...data, product_id: product.id }, { transaction });
  }
}

async function get(id) {
  const product = await Product.findByPk(v.integer(id), { include: includes });
  if (!product) throw new HttpError(404, 'Produto não encontrado.');
  return product;
}

async function write(body, id) {
  const data = validate(body);
  const newFiles = [];
  const oldFiles = [];
  let product;
  try {
    await sequelize.transaction(async transaction => {
      if (id === undefined) product = await Product.create(data, { transaction });
      else {
        product = await Product.findByPk(v.integer(id), { transaction, lock: transaction.LOCK.UPDATE });
        if (!product) throw new HttpError(404, 'Produto não encontrado.');
        await product.update(data, { transaction });
      }
      await setCategories(product, body.category_ids, transaction);
      await changeImages(product, body.images, transaction, newFiles, oldFiles, id === undefined);
      await changeOptions(product, body.options, transaction, id === undefined);
    });
  } catch (error) {
    await media.remove(newFiles);
    throw error;
  }
  await media.remove(oldFiles);
  return serialize(await get(product.id));
}

async function destroy(id) {
  const files = [];
  await sequelize.transaction(async transaction => {
    const product = await Product.findByPk(v.integer(id), { transaction, lock: transaction.LOCK.UPDATE });
    if (!product) throw new HttpError(404, 'Produto não encontrado.');
    const images = await ProductImage.findAll({ where: { product_id: product.id }, transaction });
    files.push(...images.map(image => image.path));
    await product.destroy({ transaction });
  });
  await media.remove(files);
}

async function search(query) {
  const paging = v.pagination(query, fields);
  const where = {};
  let ids;
  function intersect(nextIds) { ids = ids === undefined ? nextIds : ids.filter(id => nextIds.includes(id)); }
  if (query.match !== undefined) {
    const match = v.text(query.match, 'match', 100);
    where[Op.or] = [{ name: { [Op.like]: `%${match}%` } }, { description: { [Op.like]: `%${match}%` } }];
  }
  if (query.category_ids !== undefined) {
    if (typeof query.category_ids !== 'string') v.fail('category_ids deve ser uma lista de IDs separados por vírgula.');
    const categoryIds = query.category_ids.split(',').map(id => v.integer(id, 'category_ids'));
    if (categoryIds.length > 30) v.fail('Informe até 30 categorias.');
    const links = await ProductCategory.findAll({ where: { category_id: categoryIds }, attributes: ['product_id'] });
    intersect([...new Set(links.map(link => link.product_id))]);
  }
  if (query['price-range'] !== undefined) {
    if (typeof query['price-range'] !== 'string' || !/^\d+(?:\.\d{1,2})?-\d+(?:\.\d{1,2})?$/.test(query['price-range'])) v.fail('price-range deve seguir o formato 100-200.');
    const [min, max] = query['price-range'].split('-').map(Number);
    if (min > max || max > 99999999.99) v.fail('Intervalo de preço inválido.');
    where.price = { [Op.between]: [min, max] };
  }
  if (query.option !== undefined) {
    v.object(query.option, 'option');
    const options = Object.entries(query.option);
    if (options.length > 10) v.fail('Informe até 10 filtros de opções.');
    for (const [optionId, rawValues] of options) {
      const id = v.integer(optionId, 'option id');
      const values = v.text(rawValues, 'valores de option', 1000).split(',');
      const option = await ProductOption.findByPk(id);
      intersect(option && option.values.split(',').some(value => values.includes(value)) ? [option.product_id] : []);
    }
  }
  if (ids !== undefined) where.id = { [Op.in]: ids };
  const { count, rows } = await Product.findAndCountAll({ where, include: includes, distinct: true, order: [['id', 'ASC']], ...paging.sql });
  return { data: rows.map(product => v.selectFields(serialize(product), paging.fields)), total: count, limit: paging.limit, page: paging.page };
}

module.exports = { get, serialize, search, write, destroy };
