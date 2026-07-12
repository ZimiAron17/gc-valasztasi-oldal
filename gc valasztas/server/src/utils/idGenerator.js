const crypto = require('crypto');
const { prisma } = require('../lib/prisma');

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGITS = '0123456789';
const TEMP_PASSWORD_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%';

function randomFrom(alphabet, length) {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[crypto.randomInt(alphabet.length)];
  }
  return out;
}

// Format: AA000-000 (two uppercase letters, three digits, dash, three digits)
function generatePublicId() {
  return `${randomFrom(LETTERS, 2)}${randomFrom(DIGITS, 3)}-${randomFrom(DIGITS, 3)}`;
}

// Retries on the (very unlikely) chance of a collision with an existing user.
async function generateUniquePublicId() {
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = generatePublicId();
    const existing = await prisma.user.findUnique({ where: { publicId: candidate } });
    if (!existing) return candidate;
  }
  throw new Error('Nem sikerült egyedi felhasználói azonosítót generálni.');
}

function generateTempPassword(length = 12) {
  return randomFrom(TEMP_PASSWORD_CHARS, length);
}

module.exports = { generatePublicId, generateUniquePublicId, generateTempPassword };
