const request = require('supertest');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const fs = require('node:fs/promises');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const app = require('../src/app');
const { sequelize, User, Category, Product, ProductImage, ProductOption, ProductCategory } = require('../src/models');
const env = require('../src/config/env');

const userData = { firstname: 'Aluno', surname: 'Teste', email: 'aluno@example.test', password: 'teste123', confirmPassword: 'teste123' };
const productData = { name: 'Tênis de teste', slug: 'tenis-de-teste', price: 199.9, price_with_discount: 149.9, stock: 10, enabled: true, description: 'Calçado para corrida' };
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWQAAAABJRU5ErkJggg==';
let sequence = 0;

async function login() {
  const created = await request(app).post('/v1/user').send({ ...userData, email: `aluno${++sequence}@example.test` });
  expect(created.status).toBe(201);
  const response = await request(app).post('/v1/user/token').send({ email: created.body.email, password: userData.password });
  expect(response.status).toBe(200);
  return { token: response.body.token, user: created.body };
}

async function cleanFiles() {
  await fs.mkdir(env.uploadDir, { recursive: true });
  for (const file of await fs.readdir(env.uploadDir)) await fs.unlink(path.join(env.uploadDir, file));
}

beforeAll(async () => {
  await sequelize.authenticate();
  execFileSync(process.execPath, [require.resolve('sequelize-cli/lib/sequelize'), 'db:migrate', '--env', 'test'], { cwd: path.resolve(__dirname, '..'), env: process.env, stdio: 'pipe' });
});

beforeEach(async () => {
  await Product.destroy({ where: {} });
  await Category.destroy({ where: {} });
  await User.destroy({ where: {} });
  await cleanFiles();
});

afterAll(async () => {
  await Product.destroy({ where: {} });
  await Category.destroy({ where: {} });
  await User.destroy({ where: {} });
  await cleanFiles();
  await sequelize.close();
});

describe('Migrations e documentação', () => {
  test('cria as seis tabelas com migrations e timestamps', async () => {
    const tables = (await sequelize.getQueryInterface().showAllTables()).map(table => table.toLowerCase());
    for (const table of ['users', 'categories', 'products', 'product_images', 'product_options', 'product_categories', 'sequelizemeta']) expect(tables).toContain(table);
    const columns = await sequelize.getQueryInterface().describeTable('users');
    expect(columns.created_at).toBeDefined();
    expect(columns.updated_at).toBeDefined();
    const indexes = await sequelize.getQueryInterface().showIndex('users');
    expect(indexes.some(index => index.unique && index.fields.some(field => field.attribute === 'email'))).toBe(true);
  });

  test('serve Swagger e especificação dos 15 endpoints', async () => {
    const docs = await request(app).get('/docs/');
    expect(docs.status).toBe(200);
    expect(docs.text).toContain('swagger-ui');
    const { body } = await request(app).get('/openapi.json');
    const count = Object.values(body.paths).reduce((total, methods) => total + Object.keys(methods).length, 0);
    expect(count).toBe(15);
    expect(body.components.securitySchemes.bearerAuth.scheme).toBe('bearer');
  });

  test('reverte e reaplica as migrations no banco de teste', async () => {
    const run = command => execFileSync(process.execPath, [require.resolve('sequelize-cli/lib/sequelize'), command, '--env', 'test'], { cwd: path.resolve(__dirname, '..'), env: process.env, stdio: 'pipe' });
    run('db:migrate:undo:all');
    expect((await sequelize.getQueryInterface().showAllTables()).map(name => name.toLowerCase())).not.toContain('products');
    run('db:migrate');
    expect((await sequelize.getQueryInterface().showAllTables()).map(name => name.toLowerCase())).toContain('products');
  });

  test('trata rota inexistente e JSON inválido', async () => {
    expect((await request(app).get('/nao-existe')).status).toBe(404);
    const response = await request(app).post('/v1/user').set('Content-Type', 'application/json').send('{');
    expect(response.status).toBe(400);
    expect(response.body.message).toBe('JSON inválido.');
  });
});

describe('Usuários e JWT', () => {
  test('cadastra usuário, guarda hash bcrypt e omite senha', async () => {
    const response = await request(app).post('/v1/user').send(userData);
    expect(response.status).toBe(201);
    expect(Object.keys(response.body).sort()).toEqual(['email', 'firstname', 'id', 'surname']);
    const stored = await User.scope('withPassword').findByPk(response.body.id);
    expect(stored.password).not.toBe(userData.password);
    expect(await bcrypt.compare(userData.password, stored.password)).toBe(true);
  });

  test.each([
    { email: 'invalido' }, { firstname: '' }, { surname: 12 },
    { confirmPassword: 'diferente' }, { password: 'curta' }, { password: 'a'.repeat(73), confirmPassword: 'a'.repeat(73) },
  ])('rejeita cadastro inválido: %j', async (changes) => {
    expect((await request(app).post('/v1/user').send({ ...userData, ...changes })).status).toBe(400);
  });

  test('rejeita email duplicado e normaliza caixa', async () => {
    await request(app).post('/v1/user').send(userData);
    expect((await request(app).post('/v1/user').send({ ...userData, email: userData.email.toUpperCase() })).status).toBe(400);
  });

  test('login errado não revela se o email existe', async () => {
    await request(app).post('/v1/user').send(userData);
    const a = await request(app).post('/v1/user/token').send({ email: userData.email, password: 'errada123' });
    const b = await request(app).post('/v1/user/token').send({ email: 'ausente@example.test', password: 'errada123' });
    expect(a.status).toBe(400);
    expect(a.body).toEqual(b.body);
  });

  test('consulta, atualiza e exclui o próprio usuário com 204 sem corpo', async () => {
    const { token, user } = await login();
    const found = await request(app).get(`/v1/user/${user.id}`).auth(token, { type: 'bearer' });
    expect(found.body.email).toBe(user.email);
    expect(found.body.password).toBeUndefined();
    const changed = await request(app).put(`/v1/user/${user.id}`).auth(token, { type: 'bearer' }).send({ firstname: 'Novo', surname: 'Nome', email: 'novo@example.test' });
    expect(changed.status).toBe(204);
    expect(changed.text).toBe('');
    expect((await User.findByPk(user.id)).firstname).toBe('Novo');
    const removed = await request(app).delete(`/v1/user/${user.id}`).auth(token, { type: 'bearer' });
    expect(removed.status).toBe(204);
    expect(removed.text).toBe('');
    expect((await request(app).post('/v1/category').auth(token, { type: 'bearer' }).send({ name: 'Teste', slug: 'teste' })).status).toBe(401);
  });

  test('impede acesso e alteração do usuário de outra pessoa', async () => {
    const first = await login();
    const second = await login();
    for (const method of ['get', 'put', 'delete']) {
      const response = await request(app)[method](`/v1/user/${second.user.id}`).auth(first.token, { type: 'bearer' }).send(userData);
      expect(response.status).toBe(403);
    }
  });

  test('rejeita token ausente, adulterado, expirado e algoritmo diferente', async () => {
    const { user } = await login();
    const expired = jwt.sign({}, env.secret, { subject: String(user.id), issuer: 'digital-store', audience: 'digital-store-api', expiresIn: -1 });
    const otherAlgorithm = jwt.sign({}, env.secret, { subject: String(user.id), algorithm: 'HS384' });
    for (const token of [null, 'invalido', expired, otherAlgorithm]) {
      const call = request(app).post('/v1/category');
      if (token) call.auth(token, { type: 'bearer' });
      expect((await call.send({ name: 'Teste', slug: 'teste' })).status).toBe(401);
    }
  });
});

describe('Categorias', () => {
  test('CRUD completo com autenticação na escrita', async () => {
    const { token } = await login();
    const created = await request(app).post('/v1/category').auth(token, { type: 'bearer' }).send({ name: 'Tênis', slug: 'tenis', use_in_menu: true });
    expect(created.status).toBe(201);
    expect((await request(app).get(`/v1/category/${created.body.id}`)).body.name).toBe('Tênis');
    const updated = await request(app).put(`/v1/category/${created.body.id}`).auth(token, { type: 'bearer' }).send({ name: 'Calçados', slug: 'calcados', use_in_menu: false });
    expect(updated.status).toBe(204);
    expect(updated.text).toBe('');
    const deleted = await request(app).delete(`/v1/category/${created.body.id}`).auth(token, { type: 'bearer' });
    expect(deleted.status).toBe(204);
    expect((await request(app).get(`/v1/category/${created.body.id}`)).status).toBe(404);
  });

  test('página, limite, fields e use_in_menu funcionam', async () => {
    await Category.bulkCreate([{ name: 'A', slug: 'a', use_in_menu: true }, { name: 'B', slug: 'b', use_in_menu: false }, { name: 'C', slug: 'c', use_in_menu: true }]);
    const page = await request(app).get('/v1/category/search?limit=1&page=2&fields=name,slug');
    expect(page.body).toMatchObject({ total: 3, limit: 1, page: 2, data: [{ name: 'B', slug: 'b' }] });
    const all = await request(app).get('/v1/category/search?limit=-1&page=abc&use_in_menu=true');
    expect(all.body.data).toHaveLength(2);
    expect(all.body.page).toBe(1);
  });

  test.each(['limit=0', 'limit=1.5', 'page=0', 'fields=password', 'use_in_menu=sim'])('rejeita parâmetros inválidos: %s', async query => {
    expect((await request(app).get(`/v1/category/search?${query}`)).status).toBe(400);
  });

  test('valida corpo, slug único, id e categoria inexistente', async () => {
    const { token } = await login();
    const send = data => request(app).post('/v1/category').auth(token, { type: 'bearer' }).send(data);
    expect((await send({ name: 'Teste', slug: 'teste' })).status).toBe(201);
    expect((await send({ name: 'Outro', slug: 'teste' })).status).toBe(400);
    expect((await send({ name: '', slug: 'INVALIDO' })).status).toBe(400);
    expect((await request(app).get('/v1/category/abc')).status).toBe(400);
    expect((await request(app).put('/v1/category/999999').auth(token, { type: 'bearer' }).send({ name: 'A', slug: 'a' })).status).toBe(404);
  });
});

describe('Produtos e relacionamentos', () => {
  test('cria produto com categoria, imagem e opções e entrega a imagem', async () => {
    const { token } = await login();
    const category = await Category.create({ name: 'Tênis', slug: 'tenis' });
    const response = await request(app).post('/v1/product').auth(token, { type: 'bearer' }).send({ ...productData, category_ids: [category.id], images: [{ type: 'image/png', content: png }], options: [{ title: 'Tamanho', radius: '4px', value: ['39', '40'] }] });
    expect(response.status).toBe(201);
    expect(response.body.category_ids).toEqual([category.id]);
    expect(response.body.options[0]).toMatchObject({ title: 'Tamanho', radius: 4, values: ['39', '40'] });
    expect(response.body.price).toBe(199.9);
    const imageUrl = new URL(response.body.images[0].content);
    const image = await request(app).get(imageUrl.pathname);
    expect(image.status).toBe(200);
    expect(image.headers['content-type']).toContain('image/png');
    expect((await request(app).get(`/v1/product/${response.body.id}`)).body.name).toBe(productData.name);
  });

  test('atualiza imagens e opções por id, remove e cria novos itens', async () => {
    const { token } = await login();
    const created = await request(app).post('/v1/product').auth(token, { type: 'bearer' }).send({ ...productData, images: [{ type: 'image/png', content: png }, { type: 'image/png', content: png }], options: [{ title: 'Tamanho', values: ['39'] }, { title: 'Cor', type: 'color', values: ['#000'] }] });
    const old = created.body;
    const updated = await request(app).put(`/v1/product/${old.id}`).auth(token, { type: 'bearer' }).send({ ...productData, name: 'Atualizado', images: [{ id: old.images[0].id, deleted: true }, { id: old.images[1].id, content: png }, { type: 'image/png', content: png }], options: [{ id: old.options[0].id, radius: '10px', value: ['42/43', '44/45'] }, { id: old.options[1].id, deleted: true }, { title: 'Tipo', values: ['Algodão'] }] });
    expect(updated.status).toBe(204);
    expect(updated.text).toBe('');
    const found = (await request(app).get(`/v1/product/${old.id}`)).body;
    expect(found.name).toBe('Atualizado');
    expect(found.images).toHaveLength(2);
    expect(found.options[0]).toMatchObject({ radius: 10, values: ['42/43', '44/45'] });
    expect(found.options[1].title).toBe('Tipo');
    expect(await fs.readdir(env.uploadDir)).toHaveLength(2);
  });

  test('preserva imagem quando recebe sua URL atual', async () => {
    const { token } = await login();
    const created = (await request(app).post('/v1/product').auth(token, { type: 'bearer' }).send({ ...productData, images: [{ type: 'image/png', content: png }] })).body;
    const response = await request(app).put(`/v1/product/${created.id}`).auth(token, { type: 'bearer' }).send({ ...productData, images: [{ id: created.images[0].id, content: created.images[0].content }] });
    expect(response.status).toBe(204);
    expect(await fs.readdir(env.uploadDir)).toHaveLength(1);
  });

  test('busca por termo, categoria, preço, opção, campos e paginação', async () => {
    const category = await Category.create({ name: 'Tênis', slug: 'tenis' });
    const a = await Product.create(productData);
    const b = await Product.create({ ...productData, name: 'Bota', slug: 'bota', price: 350, price_with_discount: 300, description: 'Trilha' });
    await a.setCategories([category]);
    const option = await ProductOption.create({ id: 2, product_id: a.id, title: 'Tamanho', values: '39,40' });
    expect((await request(app).get('/v1/product/search?match=corrida')).body.total).toBe(1);
    expect((await request(app).get(`/v1/product/search?category_ids=${category.id}`)).body.data[0].id).toBe(a.id);
    expect((await request(app).get('/v1/product/search?price-range=200-400')).body.data[0].id).toBe(b.id);
    expect((await request(app).get(`/v1/product/search?option[${option.id}]=40,41`)).body.total).toBe(1);
    expect((await request(app).get(`/v1/product/search?option[${option.id}]=GG`)).body.total).toBe(0);
    const page = (await request(app).get('/v1/product/search?limit=1&page=2&fields=name,price')).body;
    expect(page).toMatchObject({ total: 2, limit: 1, page: 2, data: [{ name: 'Bota', price: 350 }] });
    expect(Object.keys(page.data[0])).toEqual(['name', 'price']);
    expect((await request(app).get('/v1/product/search?limit=-1')).body.data).toHaveLength(2);
  });

  test.each(['price-range=200-100', 'price-range=abc', 'category_ids=abc', 'option[abc]=GG', 'option=texto&option[2]=GG&option[3]=M', 'option[__proto__]=GG', 'limit=1&limit=2', 'fields=password', 'limit=101'])('rejeita filtro de produto inválido: %s', async query => {
    expect((await request(app).get(`/v1/product/search?${query}`)).status).toBe(400);
  });

  test.each([{ price: -1 }, { price: '100' }, { stock: 1.5 }, { enabled: 'true' }, { price_with_discount: 999 }, { name: '' }])('rejeita produto inválido: %j', async changes => {
    const { token } = await login();
    expect((await request(app).post('/v1/product').auth(token, { type: 'bearer' }).send({ ...productData, ...changes })).status).toBe(400);
    expect(await Product.count()).toBe(0);
  });

  test('categoria inexistente desfaz toda a criação', async () => {
    const { token } = await login();
    const response = await request(app).post('/v1/product').auth(token, { type: 'bearer' }).send({ ...productData, category_ids: [999999] });
    expect(response.status).toBe(400);
    expect(await Product.count()).toBe(0);
  });

  test('opção inválida desfaz produto, imagem, vínculo e arquivo', async () => {
    const { token } = await login();
    const category = await Category.create({ name: 'A', slug: 'a' });
    const response = await request(app).post('/v1/product').auth(token, { type: 'bearer' }).send({ ...productData, category_ids: [category.id], images: [{ type: 'image/png', content: png }], options: [{ title: 'Tamanho', values: [] }] });
    expect(response.status).toBe(400);
    expect(await Product.count()).toBe(0);
    expect(await ProductImage.count()).toBe(0);
    expect(await ProductCategory.count()).toBe(0);
    expect(await fs.readdir(env.uploadDir)).toHaveLength(0);
  });

  test('rejeita falso arquivo de imagem sem deixar dados', async () => {
    const { token } = await login();
    const response = await request(app).post('/v1/product').auth(token, { type: 'bearer' }).send({ ...productData, images: [{ type: 'image/png', content: Buffer.from('<script>teste</script>').toString('base64') }] });
    expect(response.status).toBe(400);
    expect(await Product.count()).toBe(0);
  });

  test('não permite alterar imagem ou opção de outro produto', async () => {
    const { token } = await login();
    const a = await Product.create(productData);
    const b = await Product.create({ ...productData, slug: 'outro' });
    const option = await ProductOption.create({ product_id: b.id, title: 'Cor', values: '#000' });
    const image = await ProductImage.create({ product_id: b.id, path: '/uploads/nao-existe.png' });
    for (const changes of [{ options: [{ id: option.id, deleted: true }] }, { images: [{ id: image.id, deleted: true }] }]) {
      const response = await request(app).put(`/v1/product/${a.id}`).auth(token, { type: 'bearer' }).send({ ...productData, name: 'Não salvar', ...changes });
      expect(response.status).toBe(400);
      expect((await a.reload()).name).toBe(productData.name);
    }
  });

  test('exclusão em cascata remove relacionamentos e arquivos', async () => {
    const { token } = await login();
    const category = await Category.create({ name: 'A', slug: 'a' });
    const created = (await request(app).post('/v1/product').auth(token, { type: 'bearer' }).send({ ...productData, category_ids: [category.id], images: [{ type: 'image/png', content: png }], options: [{ title: 'Tamanho', values: ['40'] }] })).body;
    const response = await request(app).delete(`/v1/product/${created.id}`).auth(token, { type: 'bearer' });
    expect(response.status).toBe(204);
    expect(response.text).toBe('');
    for (const model of [Product, ProductImage, ProductOption, ProductCategory]) expect(await model.count()).toBe(0);
    expect(await Category.count()).toBe(1);
    expect(await fs.readdir(env.uploadDir)).toHaveLength(0);
    expect((await request(app).get(`/v1/product/${created.id}`)).status).toBe(404);
  });

  test('produtos inexistentes retornam 404 e escrita sem token retorna 401', async () => {
    const { token } = await login();
    expect((await request(app).get('/v1/product/999999')).status).toBe(404);
    expect((await request(app).put('/v1/product/999999').auth(token, { type: 'bearer' }).send(productData)).status).toBe(404);
    expect((await request(app).delete('/v1/product/999999').auth(token, { type: 'bearer' })).status).toBe(404);
    expect((await request(app).post('/v1/product').send(productData)).status).toBe(401);
  });
});
