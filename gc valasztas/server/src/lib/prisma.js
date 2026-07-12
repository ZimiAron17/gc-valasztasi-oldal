const { PrismaClient } = require('@prisma/client');

// Reuse a single PrismaClient instance across module reloads in dev
// (node --watch) to avoid exhausting the SQLite connection.
const prisma = global.__prisma || new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
  global.__prisma = prisma;
}

module.exports = { prisma };
