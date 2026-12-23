import { PrismaClient } from '@prisma/client';
import { resetDatabase } from './support/database';
import { MISA_LOOKUP_SEED, runMigration, seedMisaLookup } from './support/misa-accounts';

const ROWS = 118;
const FILLED = 90;

describe('FIN-02 UC 4.6: the seeded lookup of old MISA accounts (QT-27 a, QT-30 b, c)', () => {
  const prisma = new PrismaClient();

  const finnyCodeOf = async (code: string): Promise<string | null> => {
    const row = await prisma.misaAccount.findUniqueOrThrow({
      where: { code },
      select: { finnyAccount: { select: { code: true } } },
    });
    return row.finnyAccount?.code ?? null;
  };

  beforeEach(async () => {
    await resetDatabase(prisma);
    seedMisaLookup();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('H14 gives 118 rows, 90 with a shared account, 28 without, edited by nobody', async () => {
    const rows = await prisma.misaAccount.findMany({
      include: { finnyAccount: { select: { companyId: true } } },
    });

    expect(rows).toHaveLength(ROWS);
    const filled = rows.filter(({ finnyAccountId }) => finnyAccountId !== null);
    expect(filled).toHaveLength(FILLED);
    expect(filled.every(({ finnyAccount }) => finnyAccount?.companyId === null)).toBe(true);
    expect(rows.every((row) => row.editedById === null && row.editedAt === null)).toBe(true);
    expect(rows.find(({ code }) => code === '3385')?.name).toBe('Bảo hiểm thất nghiệp');
  });

  it('H14 points each row of the spec to its account, 6422 to none (issue #66)', async () => {
    const codes = ['3385', '1122', '4111', '13881', '154', '1361', '334', '229', '5118', '6422'];

    const found = await Promise.all(codes.map(finnyCodeOf));

    expect(found).toEqual(['3386', '1122', '4111', '113', '154', '1361', null, null, null, null]);
    // The account of the same number is in the chart all the same.
    expect(await prisma.account.count({ where: { code: '6422', companyId: null } })).toBe(1);
  });

  it('QT-27 a refuses a second row of the same code', async () => {
    expect(() => runMigration(MISA_LOOKUP_SEED)).toThrow();
    expect(await prisma.misaAccount.count()).toBe(ROWS);
  });

  it('keeps who edited a row and when together', async () => {
    await expect(
      prisma.misaAccount.update({ where: { code: '5118' }, data: { editedAt: new Date() } }),
    ).rejects.toThrow('misa_accounts_edit_check');
  });
});
