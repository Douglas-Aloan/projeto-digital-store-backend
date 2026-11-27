const { Category } = require('../models');
const service = require('../services/categoryService');

module.exports = {
  async search(req, res) { res.json(await service.search(req.query)); },
  async show(req, res) { res.json(service.serialize(await service.get(req.params.id))); },
  async create(req, res) { res.status(201).json(service.serialize(await Category.create(service.validate(req.body)))); },
  async update(req, res) { const category = await service.get(req.params.id); await category.update(service.validate(req.body)); res.status(204).end(); },
  async destroy(req, res) { const category = await service.get(req.params.id); await category.destroy(); res.status(204).end(); },
};
