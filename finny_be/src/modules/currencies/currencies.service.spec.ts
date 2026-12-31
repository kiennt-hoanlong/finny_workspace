import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { RecordVersionsService } from '../access-control/record-versions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { CurrenciesService } from './currencies.service';

/** Every list of rows the model Currency has: what may use a currency (4.13 2k, 2d, QT-02 a). */
const RELATIONS = (
  Prisma.dmmf.datamodel.models.find(({ name }) => name === 'Currency')?.fields ?? []
)
  .filter(({ kind, isList }) => kind === 'object' && isList)
  .map(({ name }) => name);

type TUses = { OR: Record<string, { some: object }>[] };

describe('CurrenciesService: "đã được dùng" of a currency', () => {
  const findUnique = jest.fn();
  const findMany = jest.fn();
  const service = new CurrenciesService(
    { currency: { findUnique, findMany } } as unknown as PrismaService,
    {} as AuditLogService,
    {} as RecordVersionsService,
  );
  const USD = {
    code: 'USD',
    name: 'Đô la Mỹ',
    decimals: 2,
    isBase: false,
    status: 'ACTIVE',
    updatedAt: new Date(),
  };
  /** Finds USD only by a relation the query asks about, as the database does. */
  const useIn = (used: string | null): void => {
    findUnique.mockResolvedValue(USD);
    findMany.mockImplementation(({ where }: { where?: TUses }) =>
      Promise.resolve(!where || where.OR.some((use) => used !== null && used in use) ? [USD] : []),
    );
  };

  it('H03, H05: used nowhere', async () => {
    useIn(null);

    expect((await service.findOne('USD')).isUsed).toBe(false);
    expect((await service.findAll()).map(({ isUsed }) => isUsed)).toEqual([false]);
  });

  it.each(RELATIONS)('R105, R106: one row of %s is a use', async (relation) => {
    useIn(relation);

    expect((await service.findOne('USD')).isUsed).toBe(true);
    expect((await service.findAll()).map(({ isUsed }) => isUsed)).toEqual([true]);
  });

  it('asks whether a row exists and counts none', async () => {
    useIn(null);

    await service.findAll();
    await service.findOne('USD');

    expect(JSON.stringify([findUnique.mock.calls, findMany.mock.calls])).not.toContain('_count');
  });
});
