import { EProductStatus, EUserRole, normalizeEmail } from '@finny/shared';
import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

const SAMPLE_PRODUCT_COUNT = 12;

/** Demo catalogue for local / dev use, only into an empty table. */
async function seedSampleProducts(): Promise<void> {
  if (process.env.SEED_SAMPLE_PRODUCTS !== 'true' || (await prisma.product.count()) > 0) {
    return;
  }
  const start = Date.now();
  await prisma.product.createMany({
    data: Array.from({ length: SAMPLE_PRODUCT_COUNT }, (_, index) => ({
      name: `Sample product ${index + 1}`,
      price: 10 + index,
      status: index % 3 === 0 ? EProductStatus.Draft : EProductStatus.Active,
      // Distinct timestamps keep the newest-first order stable: product 1 comes first.
      createdAt: new Date(start - index * 1000),
    })),
  });
}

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
  await seedSampleProducts();
}

main()
  .catch((error: unknown) => {
    process.stderr.write(`${String(error)}\n`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
