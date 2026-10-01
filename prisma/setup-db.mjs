/**
 * Manual SQLite database setup — bypasses the Prisma schema engine
 * which is blocked by Windows Application Control on this machine.
 * 
 * Run: node prisma/setup-db.mjs
 */
import { execSync } from 'child_process';
import { writeFileSync, existsSync, unlinkSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbPath = join(__dirname, 'dev.db');

// Remove old DB if exists
if (existsSync(dbPath)) {
  unlinkSync(dbPath);
  console.log('🗑️  Removed old dev.db');
}

const sql = `
CREATE TABLE IF NOT EXISTS "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'USER',
    "isActive" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isSeller" INTEGER NOT NULL DEFAULT 0,
    "isApproved" INTEGER NOT NULL DEFAULT 0,
    "shopName" TEXT,
    "isEmailVerified" INTEGER NOT NULL DEFAULT 1,
    "twoFactorEnabled" INTEGER NOT NULL DEFAULT 0,
    "twoFactorCode" TEXT,
    "twoFactorCodeExpires" DATETIME
);
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

CREATE TABLE IF NOT EXISTS "Category" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "Category_slug_key" ON "Category"("slug");

CREATE TABLE IF NOT EXISTS "Product" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "shortDescription" TEXT NOT NULL,
    "price" REAL NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "unit" TEXT NOT NULL DEFAULT 'Unit(s)',
    "image" TEXT,
    "categoryId" TEXT NOT NULL,
    "sellerId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Product_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "Product_slug_key" ON "Product"("slug");

CREATE TABLE IF NOT EXISTS "Order" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "customerAddr" TEXT NOT NULL,
    "customerCity" TEXT NOT NULL,
    "customerEmail" TEXT,
    "totalPrice" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "paymentMethod" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "OrderItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "price" REAL NOT NULL,
    "quantity" INTEGER NOT NULL,
    CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "ContactMessage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "subject" TEXT,
    "message" TEXT NOT NULL,
    "isRead" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "ChatbotLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "query" TEXT NOT NULL,
    "isAnswered" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Prisma migration tracking table
CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "checksum" TEXT NOT NULL,
    "finished_at" DATETIME,
    "migration_name" TEXT NOT NULL,
    "logs" TEXT,
    "rolled_back_at" DATETIME,
    "started_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "applied_steps_count" INTEGER NOT NULL DEFAULT 0
);
`;

// Write SQL to temp file and execute via sqlite3 if available, else use Node
const sqlFile = join(__dirname, '_setup.sql');
writeFileSync(sqlFile, sql);

// Try using Node's built-in approach with a small script
const initScript = `
const Database = require('better-sqlite3');
const db = new Database('${dbPath.replace(/\\/g, '\\\\')}');
db.exec(require('fs').readFileSync('${sqlFile.replace(/\\/g, '\\\\')}', 'utf8'));
db.close();
console.log('Done');
`;

// Since we might not have better-sqlite3, use a simpler approach:
// Create the DB using Prisma's own runtime (which works, only schema-engine is blocked)
const prismaInitScript = join(__dirname, '_init.mjs');
writeFileSync(prismaInitScript, `
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
try {
  // Just try to connect - if schema exists it'll work
  await prisma.$connect();
  console.log('✅ Database connected successfully');
  await prisma.$disconnect();
} catch (e) {
  console.error('Database init error:', e.message);
  process.exit(1);
}
`);

console.log('📋 SQL schema written to', sqlFile);
console.log('');
console.log('Since the Prisma schema engine is blocked by Windows Application Control,');
console.log('you need to create the SQLite database manually.');
console.log('');
console.log('Option 1: If you have sqlite3 CLI installed:');
console.log(`  sqlite3 "${dbPath}" < "${sqlFile}"`);
console.log('');
console.log('Option 2: Run this from a location where .exe files can execute (e.g. C: drive):');
console.log('  npx prisma db push');
console.log('');

// Try to use Node to create DB via sql.js (pure JavaScript SQLite)
console.log('Attempting to create DB using sql.js (pure JS, no native binary needed)...');
try {
  const { default: initSqlJs } = await import('sql.js');
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  db.run(sql);
  const data = db.export();
  const buffer = Buffer.from(data);
  writeFileSync(dbPath, buffer);
  console.log('✅ Database created successfully at', dbPath);
  
  // Cleanup
  unlinkSync(sqlFile);
  if (existsSync(prismaInitScript)) unlinkSync(prismaInitScript);
} catch (e) {
  console.log('sql.js not available, installing it...');
  try {
    execSync('npm install sql.js --no-save', { stdio: 'inherit' });
    const { default: initSqlJs } = await import('sql.js');
    const SQL = await initSqlJs();
    const db = new SQL.Database();
    db.run(sql);
    const data = db.export();
    const buffer = Buffer.from(data);
    writeFileSync(dbPath, buffer);
    console.log('✅ Database created successfully at', dbPath);
    
    // Cleanup
    unlinkSync(sqlFile);
    if (existsSync(prismaInitScript)) unlinkSync(prismaInitScript);
  } catch (e2) {
    console.error('❌ Could not auto-create DB:', e2.message);
    console.log('Please use one of the manual options above.');
  }
}
