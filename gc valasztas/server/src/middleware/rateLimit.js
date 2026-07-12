const rateLimit = require('express-rate-limit');

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Túl sok kérés érkezett, kérlek próbáld újra később.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Túl sok bejelentkezési kísérlet, kérlek próbáld újra később.' },
});

const voteLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Túl sok szavazási kísérlet, kérlek várj egy kicsit.' },
});

module.exports = { apiLimiter, authLimiter, voteLimiter };
