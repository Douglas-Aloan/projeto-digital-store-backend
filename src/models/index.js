const { Sequelize, DataTypes } = require('sequelize');
const config = require('../config/database')[process.env.NODE_ENV || 'development'];
const sequelize = new Sequelize(config);

const User = sequelize.define('User', {
  firstname: { type: DataTypes.STRING, allowNull: false },
  surname: { type: DataTypes.STRING, allowNull: false },
  email: { type: DataTypes.STRING, allowNull: false, unique: true },
  password: { type: DataTypes.STRING, allowNull: false },
}, { tableName: 'users', defaultScope: { attributes: { exclude: ['password'] } }, scopes: { withPassword: { attributes: ['id', 'firstname', 'surname', 'email', 'password'] } } });

const Category = sequelize.define('Category', {
  name: { type: DataTypes.STRING, allowNull: false }, slug: { type: DataTypes.STRING, allowNull: false, unique: true },
  use_in_menu: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
}, { tableName: 'categories' });

// DECIMAL evita perda de precisão no armazenamento de valores monetários.
const money = () => ({ type: DataTypes.DECIMAL(10, 2), allowNull: false });
const Product = sequelize.define('Product', {
  enabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  name: { type: DataTypes.STRING, allowNull: false }, slug: { type: DataTypes.STRING, allowNull: false, unique: true },
  use_in_menu: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  stock: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  description: { type: DataTypes.STRING(1000) }, price: money(), price_with_discount: money(),
}, { tableName: 'products' });

const ProductImage = sequelize.define('ProductImage', {
  product_id: { type: DataTypes.INTEGER, allowNull: false },
  enabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  path: { type: DataTypes.STRING(2048), allowNull: false },
}, { tableName: 'product_images', timestamps: false });

const ProductOption = sequelize.define('ProductOption', {
  product_id: { type: DataTypes.INTEGER, allowNull: false }, title: { type: DataTypes.STRING, allowNull: false },
  shape: { type: DataTypes.ENUM('square', 'circle'), allowNull: false, defaultValue: 'square' },
  radius: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  type: { type: DataTypes.ENUM('text', 'color'), allowNull: false, defaultValue: 'text' },
  values: { type: DataTypes.STRING(1000), allowNull: false },
}, { tableName: 'product_options', timestamps: false });

const ProductCategory = sequelize.define('ProductCategory', {
  product_id: { type: DataTypes.INTEGER, primaryKey: true },
  category_id: { type: DataTypes.INTEGER, primaryKey: true },
}, { tableName: 'product_categories', timestamps: false });

Product.hasMany(ProductImage, { as: 'images', foreignKey: 'product_id', onDelete: 'CASCADE' });
Product.hasMany(ProductOption, { as: 'options', foreignKey: 'product_id', onDelete: 'CASCADE' });
ProductImage.belongsTo(Product, { foreignKey: 'product_id' });
ProductOption.belongsTo(Product, { foreignKey: 'product_id' });
Product.belongsToMany(Category, { as: 'categories', through: ProductCategory, foreignKey: 'product_id', otherKey: 'category_id' });
Category.belongsToMany(Product, { as: 'products', through: ProductCategory, foreignKey: 'category_id', otherKey: 'product_id' });

module.exports = { sequelize, User, Category, Product, ProductImage, ProductOption, ProductCategory };
