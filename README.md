# Digital Store — Back-end

Projeto final de Back-end da Digital College.

**Integrante:** Douglas Aloan (individual).

API para cadastrar usuários, categorias e produtos. O projeto usa Node.js, Express, MySQL, Sequelize, JWT e Jest. As rotas estão separadas dos controllers, e as regras de validação e persistência ficam nos services.

## Requisitos

- Node.js 22.12 ou superior.
- npm 11.9 ou superior (o Node 24 já acompanha npm 11). Para conferir, use `npm --version`. Se necessário, atualize com `npm install --global npm@11.9.0`.
- MySQL 8.4, ou Docker com Compose para subir o banco.

## Como rodar com Docker

O Docker é usado somente para o banco. A API roda pelo Node.

```bash
npm install
npm run setup
docker compose up -d --wait
npm run db:migrate
npm run dev
```

O comando `setup` cria um `.env` com senhas e chave JWT aleatórias. Se o arquivo já existir, ele é preservado. As credenciais ficam apenas na sua máquina.

Endereços:

- API: [http://localhost:3000](http://localhost:3000)
- Documentação interativa: [http://localhost:3000/docs](http://localhost:3000/docs)
- Especificação OpenAPI: [http://localhost:3000/openapi.json](http://localhost:3000/openapi.json)

Para iniciar sem o Nodemon, use `npm start`.

## Como rodar com MySQL já instalado

1. Execute `npm install` e `npm run setup`.
2. Crie dois bancos MySQL: `digital_store` e `digital_store_test`, usando `utf8mb4`.
3. Crie um usuário com acesso a esses dois bancos.
4. Ajuste `DB_HOST`, `DB_PORT`, `DB_USER` e `DB_PASSWORD` no `.env`. A porta padrão deste projeto é **3307**; instalações comuns do MySQL usam **3306**.
5. Execute `npm run db:migrate` e `npm run dev`.

Exemplo para criar os bancos no seu cliente MySQL:

```sql
CREATE DATABASE digital_store CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE digital_store_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

O arquivo `.env.example` mostra todas as configurações usadas. `PUBLIC_URL` deve corresponder ao endereço pelo qual você acessa a API, pois ele é usado nas URLs das imagens.

## Primeiro teste pelo Swagger

1. Abra `/docs` e expanda **POST /v1/user**.
2. Clique em **Try it out**, preencha o cadastro e execute. Use a mesma senha em `password` e `confirmPassword`.
3. Abra **POST /v1/user/token**, informe o email e a senha e execute.
4. Copie o valor de `token` da resposta.
5. Clique em **Authorize** no topo e cole somente o token. O Swagger adiciona `Bearer` automaticamente.
6. Crie uma categoria e um produto. Os endpoints GET podem ser usados para consultar os registros criados.

Exemplo de cadastro:

```json
{
  "firstname": "Aluno",
  "surname": "Teste",
  "email": "aluno@example.test",
  "password": "senha123",
  "confirmPassword": "senha123"
}
```

## Endpoints

| Método | Rota | Uso | Token |
| --- | --- | --- | --- |
| POST | `/v1/user` | Cadastrar usuário | Não |
| POST | `/v1/user/token` | Gerar JWT | Não |
| GET | `/v1/user/:id` | Consultar o próprio usuário | Sim |
| PUT | `/v1/user/:id` | Atualizar o próprio usuário | Sim |
| DELETE | `/v1/user/:id` | Excluir o próprio usuário | Sim |
| GET | `/v1/category/search` | Buscar categorias | Não |
| GET | `/v1/category/:id` | Consultar categoria | Não |
| POST | `/v1/category` | Criar categoria | Sim |
| PUT | `/v1/category/:id` | Atualizar categoria | Sim |
| DELETE | `/v1/category/:id` | Excluir categoria | Sim |
| GET | `/v1/product/search` | Buscar produtos | Não |
| GET | `/v1/product/:id` | Consultar produto | Não |
| POST | `/v1/product` | Criar produto | Sim |
| PUT | `/v1/product/:id` | Atualizar produto | Sim |
| DELETE | `/v1/product/:id` | Excluir produto | Sim |

Nas requisições protegidas, envie `Authorization: Bearer SEU_TOKEN`. Cadastros retornam `201`; consultas retornam `200`; alterações e exclusões retornam `204`, sem corpo.

O projeto não tem cadastro de administradores: qualquer usuário autenticado pode gerenciar o catálogo, conforme o escopo do curso. Cada usuário só pode consultar, atualizar ou excluir o próprio cadastro.

## Exemplos de filtros

```text
/v1/category/search?limit=12&page=1&fields=name,slug&use_in_menu=true
/v1/product/search?limit=12&page=1&fields=name,images,price
/v1/product/search?match=tenis
/v1/product/search?category_ids=1,2
/v1/product/search?price-range=100-200
/v1/product/search?option[45]=GG,PP
```

- `limit=-1` busca todos os registros e ignora `page`.
- `total` é o número de registros encontrados antes da paginação.
- `fields` limita os campos da resposta.
- Categorias são combinadas com OR: o produto pode pertencer a qualquer uma das categorias informadas.
- O intervalo de preço considera o campo `price` e inclui os dois limites.
- `option[ID]` usa o ID da opção retornado pela API. Vários valores do mesmo ID são combinados com OR; IDs diferentes, com AND.

## Imagens e opções

Produtos aceitam `category_ids`, `images` e `options`. O array `images` aceita até dez operações por requisição, com imagens PNG, JPEG ou WebP em base64, de até 2 MB por imagem.

Na criação, cada imagem usa `type` e `content`. O arquivo é salvo em `uploads/` com um nome aleatório. A resposta devolve uma URL acessível para leitura. O servidor não baixa imagens de outros sites.

Na atualização:

- `id` e `deleted: true` excluem uma imagem ou opção.
- `id` e `content` em base64 substituem uma imagem. `type` pode ser omitido quando o formato é o mesmo da imagem existente.
- `id` e a URL atual da imagem mantêm o arquivo.
- Uma imagem sem `id` é adicionada.
- Uma opção com `id` pode ter seus campos alterados; sem `id`, uma opção é criada.
- Omitir `images`, `options` ou `category_ids` preserva os respectivos dados. Enviar `category_ids: []` remove todos os vínculos com categorias.

As opções aceitam `values` como array de strings; o alias `value` também é aceito por aparecer nos exemplos do curso. O campo `radius` aceita um inteiro ou uma string como `4px`. No banco, os valores são armazenados em uma string separada por vírgulas.

Produto e relacionamentos são alterados na mesma transação. Se uma validação falhar, a operação é desfeita e os novos arquivos são removidos. A exclusão do produto também remove imagens, opções e vínculos.

## Banco e migrations

São seis tabelas: `users`, `categories`, `products`, `product_images`, `product_options` e `product_categories`. Usuários, categorias e produtos têm `created_at` e `updated_at`.

Emails e slugs têm índices únicos. A relação produto/categoria usa uma chave composta. Os relacionamentos têm chaves estrangeiras, exclusão em cascata e índices de consulta. Preços usam `DECIMAL(10,2)` para preservar centavos no armazenamento; a API retorna números no JSON.

```bash
npm run db:migrate
```

Para desfazer as migrations em um banco descartável, `npm run db:undo` remove as tabelas e seus dados. Esse comando não é necessário para iniciar o projeto.

## Testes

Com o MySQL disponível:

```bash
npm test
npm run test:coverage
```

Os testes usam MySQL real e aplicam as migrations automaticamente no banco indicado por `TEST_DB_NAME`. Esse banco deve ser diferente do banco principal e terminar em `_test`. Seus registros são apagados entre os testes; use um banco exclusivo para isso.

São testados os CRUDs, validações, JWT, autorização do usuário, filtros, paginação, imagens, alterações de opções, rollback, exclusões em cascata e o ciclo de aplicação/reversão das migrations. Também há um workflow de testes com MySQL no GitHub Actions. As senhas desse workflow são exemplos usados somente no banco temporário de CI.

## Organização

```text
src/
  config/        Banco, ambiente e OpenAPI
  controllers/   Entrada e saída das requisições
  middleware/    JWT e tratamento de erros
  models/        Models e associações Sequelize
  routes/        Endpoints
  services/      Regras de negócio e persistência
  utils/         Validações e leitura dos filtros
  app.js         Configuração do Express
  server.js      Inicialização da API
migrations/      Criação e reversão das tabelas
tests/           Testes com Jest e Supertest
uploads/         Arquivos recebidos pela API, ignorados no Git
```

## Decisões sobre o enunciado

- A documentação cita tanto `400` quanto `401` para token ausente/inválido. Foi usado **401**, seguindo as tabelas dos endpoints. Dados inválidos e login incorreto retornam `400`. Acesso ao cadastro de outra pessoa retorna `403`.
- Cadastro e geração de token ficam públicos para permitir a autenticação inicial.
- A consulta de usuário exige token e limita o acesso ao próprio cadastro para não expor emails de outros usuários.
- O enunciado alterna `value` e `values`, e números e strings em `radius`; os dois formatos são aceitos.
- Foram usados preços `DECIMAL` em vez de `FLOAT` para armazenar valores monetários.
- Algumas dependências transitivas têm versões corrigidas fixadas em `overrides`. A compatibilidade é conferida pelos testes.

Este back-end é uma entrega independente. O front-end do exercício anterior continua usando seu catálogo local; a integração entre os dois projetos não faz parte desta versão. Não há pedidos, frete ou pagamentos no escopo da API.

Referência: [documentação oficial do projeto](https://github.com/digitalcollegebr/projeto-backend). Uma cópia dos requisitos está em `docs/requisitos-originais.md`.
