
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
