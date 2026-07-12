const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { env } = require('../config/env');

const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']);

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const dest = path.join(process.cwd(), env.uploadDir, 'logos');
    ensureDir(dest);
    cb(null, dest);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

function fileFilter(_req, file, cb) {
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    cb(new Error('Csak PNG, JPEG, WEBP vagy SVG kép tölthető fel.'));
    return;
  }
  cb(null, true);
}

const limits = { fileSize: env.maxUploadSizeMb * 1024 * 1024 };

const uploadPartyLogo = multer({ storage, fileFilter, limits }).single('partyLogo');

module.exports = { uploadPartyLogo };
