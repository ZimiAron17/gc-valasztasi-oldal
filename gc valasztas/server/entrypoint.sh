#!/bin/sh
set -e

echo "Rebuilding bcrypt..."
npm rebuild bcrypt --build-from-source 2>/dev/null || true

DB_PATH="/app/prisma/database/dev.db"
DB_DIR="/app/prisma/database"

echo "Setting up database directory..."
mkdir -p "$DB_DIR"

if [ ! -f "$DB_PATH" ]; then
  echo "Creating new database..."
  touch "$DB_PATH"
fi

TABLE_COUNT=$(sqlite3 "$DB_PATH" "SELECT count(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_prisma%';" 2>/dev/null || echo 0)

if [ "$TABLE_COUNT" -eq 0 ]; then
  echo "Initializing database schema..."
  sqlite3 "$DB_PATH" < /app/init.sql
  echo "Database initialized"
else
  echo "Database already initialized with $TABLE_COUNT tables"
fi

echo "Generating Prisma client..."
npx prisma generate 2>/dev/null || true

echo "Seeding admin user..."
npm run seed 2>/dev/null || true

echo "Starting application..."
exec npm start
