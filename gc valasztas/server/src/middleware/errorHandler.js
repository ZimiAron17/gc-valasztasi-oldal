const multer = require('multer');
const { Prisma } = require('@prisma/client');
const { env } = require('../config/env');

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function notFoundHandler(req, res) {
  res.status(404).json({ message: `Nem található útvonal: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  if (err instanceof ApiError) {
    return res.status(err.status).json({ message: err.message });
  }

  if (err instanceof multer.MulterError) {
    return res.status(400).json({ message: `Fájlfeltöltési hiba: ${err.message}` });
  }

  if (err.code === 'EBADCSRFTOKEN' || /csrf/i.test(err.message || '')) {
    return res.status(403).json({ message: 'Érvénytelen vagy hiányzó CSRF token.' });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      return res.status(409).json({ message: 'Ez az érték már foglalt (egyediségi ütközés).' });
    }
    if (err.code === 'P2025') {
      return res.status(404).json({ message: 'A hivatkozott elem nem található.' });
    }
  }

  if (!env.isProduction) {
    // eslint-disable-next-line no-console
    console.error(err);
  }
  res.status(500).json({ message: env.isProduction ? 'Szerverhiba történt.' : (err.message || 'Ismeretlen szerverhiba.') });
}

module.exports = { ApiError, notFoundHandler, errorHandler };
