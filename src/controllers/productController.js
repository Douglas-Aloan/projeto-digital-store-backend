const service = require('../services/productService');

module.exports = {
  async search(req, res) { res.json(await service.search(req.query)); },
  async show(req, res) { res.json(service.serialize(await service.get(req.params.id))); },
  async create(req, res) { res.status(201).json(await service.write(req.body)); },
  async update(req, res) { await service.write(req.body, req.params.id); res.status(204).end(); },
  async destroy(req, res) { await service.destroy(req.params.id); res.status(204).end(); },
};
