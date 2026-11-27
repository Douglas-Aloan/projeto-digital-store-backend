const env = require('./env');

const ref = name => ({ $ref: `#/components/schemas/${name}` });
const json = schema => ({ 'application/json': { schema } });
const body = schema => ({ required: true, content: json(schema) });
const error = { description: 'Requisição rejeitada.', content: json(ref('Error')) };
const responses = (code, schema) => ({
  [code]: { description: code === 201 ? 'Recurso criado.' : code === 204 ? 'Operação concluída, sem corpo.' : 'Sucesso.', ...(schema ? { content: json(schema) } : {}) },
  400: error, 401: error, 403: error, 404: error,
});
const security = [{ bearerAuth: [] }];
const id = { name: 'id', in: 'path', required: true, schema: { type: 'integer', minimum: 1 } };
const paging = [
  { name: 'limit', in: 'query', description: 'Itens por página (1 a 100). Use -1 para todos.', schema: { type: 'integer', default: 12 } },
  { name: 'page', in: 'query', schema: { type: 'integer', default: 1, minimum: 1 } },
  { name: 'fields', in: 'query', description: 'Campos separados por vírgula.', schema: { type: 'string' } },
];
const userFields = { id: { type: 'integer' }, firstname: { type: 'string' }, surname: { type: 'string' }, email: { type: 'string', format: 'email' } };
const categoryFields = { name: { type: 'string', example: 'Tênis' }, slug: { type: 'string', example: 'tenis' }, use_in_menu: { type: 'boolean', default: false } };
const optionFields = {
  id: { type: 'integer' }, title: { type: 'string', example: 'Tamanho' }, shape: { type: 'string', enum: ['square', 'circle'], default: 'square' },
  radius: { oneOf: [{ type: 'integer' }, { type: 'string', example: '4px' }] }, type: { type: 'string', enum: ['text', 'color'], default: 'text' },
  values: { type: 'array', items: { type: 'string' }, example: ['39', '40', '41'] }, value: { type: 'array', items: { type: 'string' }, description: 'Alias de values, aceito por compatibilidade com os exemplos do curso.' },
  deleted: { type: 'boolean', description: 'Na atualização, exclui a opção identificada por id.' },
};
const productFields = {
  enabled: { type: 'boolean', default: false }, name: { type: 'string', example: 'Tênis casual' }, slug: { type: 'string', example: 'tenis-casual' },
  use_in_menu: { type: 'boolean', default: false }, stock: { type: 'integer', minimum: 0, default: 0 }, description: { type: 'string', maxLength: 1000 },
  price: { type: 'number', example: 199.9 }, price_with_discount: { type: 'number', example: 149.9, description: 'Zero indica ausência de desconto; valor entre zero e price.' },
  category_ids: { type: 'array', items: { type: 'integer' } }, images: { type: 'array', maxItems: 10, items: ref('ImageInput') }, options: { type: 'array', items: ref('OptionInput') },
};

const document = {
  openapi: '3.0.3',
  info: { title: 'Digital Store API', version: '1.0.0', description: 'Projeto final de Back-end da Digital College. Integrante: Douglas Aloan. Cadastre um usuário, gere um token e use Authorize para testar a escrita. Não há pagamentos ou pedidos.' },
  servers: [{ url: env.publicUrl }],
  tags: [{ name: 'Usuários' }, { name: 'Categorias' }, { name: 'Produtos' }],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Error: { type: 'object', properties: { message: { type: 'string' } } },
      User: { type: 'object', properties: userFields },
      UserInput: { type: 'object', required: ['firstname', 'surname', 'email'], properties: { firstname: userFields.firstname, surname: userFields.surname, email: userFields.email } },
      UserCreate: { allOf: [ref('UserInput'), { type: 'object', required: ['password', 'confirmPassword'], properties: { password: { type: 'string', format: 'password', minLength: 6, description: 'Até 72 bytes.' }, confirmPassword: { type: 'string', format: 'password' } } }] },
      Login: { type: 'object', required: ['email', 'password'], properties: { email: userFields.email, password: { type: 'string', format: 'password' } } },
      Token: { type: 'object', properties: { token: { type: 'string' } } },
      CategoryInput: { type: 'object', required: ['name', 'slug'], properties: categoryFields },
      Category: { type: 'object', properties: { id: { type: 'integer' }, ...categoryFields } },
      ImageInput: { type: 'object', properties: { id: { type: 'integer' }, type: { type: 'string', enum: ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'] }, content: { type: 'string', description: 'Imagem nova: base64 (até 2 MB) com type. Em PUT, id + deleted exclui; id + content base64 substitui; URL retornada pela API mantém o arquivo.' }, enabled: { type: 'boolean' }, deleted: { type: 'boolean' } } },
      Image: { type: 'object', properties: { id: { type: 'integer' }, enabled: { type: 'boolean' }, content: { type: 'string' } } },
      OptionInput: { type: 'object', properties: optionFields },
      ProductInput: { type: 'object', required: ['name', 'slug', 'price', 'price_with_discount'], properties: productFields },
      Product: { type: 'object', properties: { id: { type: 'integer' }, ...productFields, images: { type: 'array', items: ref('Image') }, options: { type: 'array', items: ref('OptionInput') } } },
    },
  },
  paths: {
    '/v1/user': { post: { tags: ['Usuários'], summary: 'Cadastrar usuário', requestBody: body(ref('UserCreate')), responses: responses(201, ref('User')) } },
    '/v1/user/token': { post: { tags: ['Usuários'], summary: 'Gerar token JWT', requestBody: body(ref('Login')), responses: responses(200, ref('Token')) } },
    '/v1/user/{id}': {
      get: { tags: ['Usuários'], summary: 'Consultar o próprio usuário', security, parameters: [id], responses: responses(200, ref('User')) },
      put: { tags: ['Usuários'], summary: 'Atualizar o próprio usuário', security, parameters: [id], requestBody: body(ref('UserInput')), responses: responses(204) },
      delete: { tags: ['Usuários'], summary: 'Excluir o próprio usuário', security, parameters: [id], responses: responses(204) },
    },
  },
};

for (const [resource, tag, schema] of [['category', 'Categorias', 'Category'], ['product', 'Produtos', 'Product']]) {
  const extra = resource === 'category' ? [
    { name: 'use_in_menu', in: 'query', schema: { type: 'boolean' } },
  ] : [
    { name: 'match', in: 'query', schema: { type: 'string' }, description: 'Busca por nome ou descrição.' },
    { name: 'category_ids', in: 'query', schema: { type: 'string' }, example: '1,2' },
    { name: 'price-range', in: 'query', schema: { type: 'string' }, example: '100-200', description: 'Intervalo inclusivo aplicado ao preço original.' },
    { name: 'option', in: 'query', style: 'deepObject', explode: true, schema: { type: 'object', additionalProperties: { type: 'string' } }, description: 'Exemplo: option[45]=GG,PP. AND entre IDs; OR entre valores do mesmo ID.' },
  ];
  document.paths[`/v1/${resource}/search`] = { get: { tags: [tag], summary: `Listar ${tag.toLowerCase()}`, parameters: [...paging, ...extra], responses: responses(200, { type: 'object', properties: { data: { type: 'array', items: ref(schema) }, total: { type: 'integer' }, limit: { type: 'integer' }, page: { type: 'integer' } } }) } };
  document.paths[`/v1/${resource}`] = { post: { tags: [tag], summary: 'Criar', security, requestBody: body(ref(`${schema}Input`)), responses: responses(201, ref(schema)) } };
  document.paths[`/v1/${resource}`].post.requestBody.content['application/json'].example = resource === 'category'
    ? { name: 'Tênis', slug: 'tenis', use_in_menu: true }
    : { name: 'Tênis casual', slug: 'tenis-casual', price: 199.9, price_with_discount: 149.9, stock: 10, enabled: true, category_ids: [], images: [], options: [{ title: 'Tamanho', shape: 'square', type: 'text', radius: 4, values: ['39', '40', '41'] }] };
  document.paths[`/v1/${resource}/{id}`] = {
    get: { tags: [tag], summary: 'Consultar por ID', parameters: [id], responses: responses(200, ref(schema)) },
    put: { tags: [tag], summary: 'Atualizar', security, parameters: [id], requestBody: body(ref(`${schema}Input`)), responses: responses(204) },
    delete: { tags: [tag], summary: 'Excluir', security, parameters: [id], responses: responses(204) },
  };
}

module.exports = document;
