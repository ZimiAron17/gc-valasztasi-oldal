const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
require('dotenv').config();

const prisma = new PrismaClient();

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGITS = '0123456789';

function randomFrom(alphabet, length) {
  let out = '';
  for (let i = 0; i < length; i++) out += alphabet[crypto.randomInt(alphabet.length)];
  return out;
}

function generatePublicId() {
  return `${randomFrom(LETTERS, 2)}${randomFrom(DIGITS, 3)}-${randomFrom(DIGITS, 3)}`;
}

// Seeds the two roles (ADMIN/USER) and creates the first admin account from
// ADMIN_* env vars, if one doesn't already exist. Run with: npm run seed
async function main() {
  const adminRole = await prisma.role.upsert({
    where: { name: 'ADMIN' },
    update: {},
    create: { name: 'ADMIN' },
  });
  await prisma.role.upsert({
    where: { name: 'USER' },
    update: {},
    create: { name: 'USER' },
  });

  const email = (process.env.ADMIN_EMAIL || 'admin@example.com').toLowerCase();
  const name = process.env.ADMIN_NAME || 'Admin';
  const birthDate = new Date(process.env.ADMIN_BIRTHDATE || '1990-01-01');
  const password = process.env.ADMIN_PASSWORD || 'ChangeMe123!';
  const saltRounds = Number(process.env.BCRYPT_SALT_ROUNDS || 12);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Az admin felhasználó már létezik: ${email}`);
    return;
  }

  const passwordHash = await bcrypt.hash(password, saltRounds);
  const admin = await prisma.user.create({
    data: {
      name,
      email,
      birthDate,
      publicId: generatePublicId(),
      passwordHash,
      // The seeded admin sets their own known password, so no forced change
      // is needed the way there is for admin-created regular users.
      mustChangePassword: false,
      roleId: adminRole.id,
    },
  });

  console.log(`Admin felhasználó létrehozva: ${admin.email} (jelszó: ${password}, azonosító: ${admin.publicId})`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
