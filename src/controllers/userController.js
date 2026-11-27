const service = require('../services/userService');

module.exports = {
  async create(req, res) { res.status(201).json(await service.create(req.body)); },
  async token(req, res) { res.json(await service.token(req.body)); },
  async show(req, res) { res.json(service.publicUser(await service.ownUser(req.params.id, req.user.id))); },
  async update(req, res) { await service.update(req.params.id, req.user.id, req.body); res.status(204).end(); },
  async destroy(req, res) { const user = await service.ownUser(req.params.id, req.user.id); await user.destroy(); res.status(204).end(); },
};
