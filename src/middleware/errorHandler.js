module.exports = function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.type === 'entity.too.large') return res.status(413).json({ message: 'Corpo da requisição muito grande.' });
  if (error instanceof SyntaxError && error.status === 400) return res.status(400).json({ message: 'JSON inválido.' });
  if (error.name === 'SequelizeUniqueConstraintError') return res.status(400).json({ message: 'Email ou slug já cadastrado.' });
  if (['SequelizeValidationError', 'SequelizeForeignKeyConstraintError'].includes(error.name)) return res.status(400).json({ message: 'Dados ou relacionamento inválidos.' });
  if (error.status) return res.status(error.status).json({ message: error.message });
  if (process.env.NODE_ENV !== 'test') console.error(JSON.stringify({ event: 'request_error', name: error.name }));
  return res.status(500).json({ message: 'Erro interno do servidor.' });
};
