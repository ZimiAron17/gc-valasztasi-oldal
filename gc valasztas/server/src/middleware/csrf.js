const crypto = require('crypto');
const { env } = require('../config/env');

// Manual double-submit-cookie CSRF protection (no third-party CSRF package,
// so the exact behavior here is fully auditable). The JWT auth cookie is
// httpOnly, so a forged cross-site request can't be distinguished from a
// real one by cookie presence alone — the CSRF cookie is readable by our own
// frontend JS but not by an attacker's page, so requiring it be echoed back
// in a header proves the request came from our own frontend.
const CSRF_COOKIE_NAME = env.isProduction ? '__Host-csrf' : 'csrf';

function issueCsrfToken(_req, res) {
  const token = crypto.randomBytes(32).toString('hex');
  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    sameSite: 'lax',
    secure: env.isProduction,
    path: '/',
  });
  res.json({ csrfToken: token });
}

function csrfProtection(req, res, next) {
  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.headers['x-csrf-token'];

  if (
    !cookieToken ||
    !headerToken ||
    cookieToken.length !== headerToken.length ||
    !crypto.timingSafeEqual(Buffer.from(cookieToken), Buffer.from(String(headerToken)))
  ) {
    const err = new Error('Érvénytelen vagy hiányzó CSRF token.');
    err.status = 403;
    err.code = 'EBADCSRFTOKEN';
    return next(err);
  }
  next();
}

module.exports = { csrfProtection, issueCsrfToken };
