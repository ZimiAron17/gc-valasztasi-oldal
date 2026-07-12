const { verifyToken } = require('../utils/jwt');

// The JWT lives in an httpOnly cookie (not localStorage) so client-side JS/XSS
// can't read it directly; state-changing requests are additionally protected
// by the CSRF middleware (see middleware/csrf.js).
function authenticate(req, res, next) {
  const token = req.cookies?.token;
  if (!token) {
    return res.status(401).json({ message: 'Nincs jogosultság: hiányzó vagy érvénytelen munkamenet.' });
  }
  try {
    req.user = verifyToken(token);
    next();
  } catch {
    return res.status(401).json({ message: 'Érvénytelen vagy lejárt munkamenet.' });
  }
}

function optionalAuthenticate(req, _res, next) {
  const token = req.cookies?.token;
  if (token) {
    try {
      req.user = verifyToken(token);
    } catch {
      // ignore invalid token for optional auth
    }
  }
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Nincs jogosultság.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Ehhez a művelethez nincs jogosultságod.' });
    }
    next();
  };
}

// Blocks access until the user has replaced their admin-issued temp password.
function requirePasswordChanged(req, res, next) {
  if (req.user?.mustChangePassword) {
    return res.status(403).json({
      message: 'Előbb meg kell adnod az új jelszavadat.',
      code: 'MUST_CHANGE_PASSWORD',
    });
  }
  next();
}

module.exports = { authenticate, optionalAuthenticate, requireRole, requirePasswordChanged };
