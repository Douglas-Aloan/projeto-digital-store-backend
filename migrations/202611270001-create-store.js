module.exports = {
  async up(queryInterface, Sequelize) {
    const id = { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false };
    const timestamps = {
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    };
    const productId = {
      type: Sequelize.INTEGER, allowNull: false,
      references: { model: 'products', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE',
    };

    await queryInterface.createTable('users', {
      id, firstname: { type: Sequelize.STRING, allowNull: false }, surname: { type: Sequelize.STRING, allowNull: false },
      email: { type: Sequelize.STRING, allowNull: false, unique: true }, password: { type: Sequelize.STRING, allowNull: false }, ...timestamps,
    });
    await queryInterface.createTable('categories', {
      id, name: { type: Sequelize.STRING, allowNull: false }, slug: { type: Sequelize.STRING, allowNull: false, unique: true },
      use_in_menu: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false }, ...timestamps,
    });
    await queryInterface.createTable('products', {
      id, enabled: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      name: { type: Sequelize.STRING, allowNull: false }, slug: { type: Sequelize.STRING, allowNull: false, unique: true },
      use_in_menu: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      stock: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 }, description: { type: Sequelize.STRING(1000), allowNull: true },
      price: { type: Sequelize.DECIMAL(10, 2), allowNull: false }, price_with_discount: { type: Sequelize.DECIMAL(10, 2), allowNull: false }, ...timestamps,
    });
    await queryInterface.createTable('product_images', {
      id, product_id: productId, enabled: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      path: { type: Sequelize.STRING(2048), allowNull: false },
    });
    await queryInterface.createTable('product_options', {
      id, product_id: productId, title: { type: Sequelize.STRING, allowNull: false },
      shape: { type: Sequelize.ENUM('square', 'circle'), allowNull: false, defaultValue: 'square' },
      radius: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      type: { type: Sequelize.ENUM('text', 'color'), allowNull: false, defaultValue: 'text' },
      values: { type: Sequelize.STRING(1000), allowNull: false },
    });
    await queryInterface.createTable('product_categories', {
      product_id: { ...productId, primaryKey: true },
      category_id: { type: Sequelize.INTEGER, primaryKey: true, allowNull: false, references: { model: 'categories', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' },
    });
    await queryInterface.addIndex('products', ['enabled', 'price']);
    await queryInterface.addIndex('categories', ['use_in_menu']);
    await queryInterface.addIndex('product_categories', ['category_id']);
  },

  async down(queryInterface) {
    for (const table of ['product_categories', 'product_options', 'product_images', 'products', 'categories', 'users']) {
      await queryInterface.dropTable(table);
    }
  },
};
