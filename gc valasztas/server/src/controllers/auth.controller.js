const { z } = require('zod');
const { prisma } = require('../lib/prisma');
const { hashPassword, verifyPassword } = require('../utils/password');
const { signToken } = require('../utils/jwt');
const { ApiError } = require('../middleware/errorHandler');
const { env } = require('../config/env');

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Érvénytelen email cím.'),
  password: z.string().min(1, 'A jelszó megadása kötelező.'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Add meg a jelenlegi (ideiglenes) jelszavadat.'),
  newPassword: z.string().min(8, 'Az új jelszó legalább 8 karakter legyen.').max(200),
});

function toPublicUser(user) {
  return {
    id: user.id,
    publicId: user.publicId,
    name: user.name,
    email: user.email,
    role: user.role.name,
    mustChangePassword: user.mustChangePassword,
    createdAt: user.createdAt,
  };
}

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.isProduction,
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

function setAuthCookie(res, user) {
  const token = signToken({
    sub: user.id,
    email: user.email,
    role: user.role.name,
    mustChangePassword: user.mustChangePassword,
  });
  res.cookie('token', token, COOKIE_OPTIONS);
}

async function login(req, res) {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({ where: { email }, include: { role: true } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    throw new ApiError(401, 'Hibás email cím vagy jelszó.');
  }

  setAuthCookie(res, user);
  res.json({ user: toPublicUser(user) });
}

async function logout(_req, res) {
  res.clearCookie('token', { ...COOKIE_OPTIONS, maxAge: undefined });
  res.status(204).send();
}

async function me(req, res) {
  const user = await prisma.user.findUnique({ where: { id: req.user.sub }, include: { role: true } });
  if (!user) throw new ApiError(404, 'Felhasználó nem található.');
  res.json({ user: toPublicUser(user) });
}

// First-login (and any later) password change. Verifies the caller knows the
// current password/temp password, then clears the admin-visible temp
// password and re-issues the auth cookie so `mustChangePassword` is fresh.
async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body;

  const user = await prisma.user.findUnique({ where: { id: req.user.sub }, include: { role: true } });
  if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new ApiError(401, 'A jelenlegi jelszó helytelen.');
  }

  const passwordHash = await hashPassword(newPassword);
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, mustChangePassword: false, tempPasswordPlain: null },
    include: { role: true },
  });

  setAuthCookie(res, updated);
  res.json({ user: toPublicUser(updated) });
}

module.exports = { loginSchema, changePasswordSchema, login, logout, me, changePassword, toPublicUser, setAuthCookie };
