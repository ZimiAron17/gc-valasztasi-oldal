const { z } = require('zod');
const { prisma } = require('../lib/prisma');
const { hashPassword } = require('../utils/password');
const { generateUniquePublicId, generateTempPassword } = require('../utils/idGenerator');
const { ApiError } = require('../middleware/errorHandler');

const createUserSchema = z.object({
  name: z.string().trim().min(2, 'A név legalább 2 karakter legyen.').max(100),
  email: z.string().trim().toLowerCase().email('Érvénytelen email cím.'),
  birthDate: z.coerce.date(),
  role: z.enum(['ADMIN', 'USER']).default('USER'),
});

// Admin-only: creates a user account. The ID and temp password are always
// server-generated — never accepted from the client — per spec.
async function createUser(req, res) {
  const { name, email, birthDate, role } = req.body;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new ApiError(409, 'Ezzel az email címmel már létezik felhasználó.');

  const roleRow = await prisma.role.findUnique({ where: { name: role } });
  if (!roleRow) throw new ApiError(400, 'Ismeretlen szerepkör.');

  const publicId = await generateUniquePublicId();
  const tempPassword = generateTempPassword();
  const passwordHash = await hashPassword(tempPassword);

  const user = await prisma.user.create({
    data: {
      name,
      email,
      birthDate,
      publicId,
      passwordHash,
      tempPasswordPlain: tempPassword,
      mustChangePassword: true,
      roleId: roleRow.id,
    },
    include: { role: true },
  });

  res.status(201).json({
    id: user.id,
    publicId: user.publicId,
    name: user.name,
    email: user.email,
    role: user.role.name,
    tempPassword, // returned once at creation time for the admin to hand to the user
    createdAt: user.createdAt,
  });
}

// Admin-only listing. tempPasswordPlain is included as `tempPassword` only
// while it's still set (i.e. until the user completes their first login).
async function listUsers(_req, res) {
  const users = await prisma.user.findMany({
    include: { role: true, _count: { select: { votes: true } } },
    orderBy: { createdAt: 'desc' },
  });

  res.json(
    users.map((u) => ({
      id: u.id,
      publicId: u.publicId,
      name: u.name,
      email: u.email,
      role: u.role.name,
      tempPassword: u.tempPasswordPlain,
      mustChangePassword: u.mustChangePassword,
      voteCount: u._count.votes,
      createdAt: u.createdAt,
    })),
  );
}

module.exports = { createUserSchema, createUser, listUsers };
