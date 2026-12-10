import { EUserRole, normalizeEmail } from '@finny/shared';
import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  // Stored the way a login looks it up.
  const email = normalizeEmail(process.env.SEED_ADMIN_EMAIL ?? 'admin@finny.local');
  const password = process.env.SEED_ADMIN_PASSWORD ?? 'Admin@12345';

  await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name: 'Admin',
      passwordHash: await argon2.hash(password),
      role: EUserRole.Admin,
      emailVerifiedAt: new Date(),
    },
  });
}

main()
  .catch((error: unknown) => {
    process.stderr.write(`${String(error)}\n`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
