import { CashFlowDirection } from '@prisma/client';
import { CashFlowMappingWritesService } from './cash-flow-mapping-writes.service';

const AT = new Date('2027-01-12T03:05:00.000Z');

const makeRow = (code: string) => ({
  id: 'row-1',
  direction: CashFlowDirection.OUTFLOW,
  contraAccountId: 'a-331',
  sampleEntryId: null,
  reportLineId: `rl-${code}`,
  isExcluded: false,
  isSeeded: false,
  updatedAt: AT,
  contraAccount: { id: 'a-331', code: '331', name: 'Phải trả' },
  sampleEntry: null,
  reportLine: { id: `rl-${code}`, code, name: `Chỉ tiêu ${code}` },
  updatedBy: { name: 'KTT' },
});

const INPUT = {
  direction: 'OUT',
  contraAccountId: 'a-331',
  sampleEntryId: null,
  indicatorId: 'rl-07',
  isExcluded: false,
} as const;

/** What the caller saved is what they are told, whatever another user does right after. */
describe('CashFlowMappingWritesService answers the row it wrote', () => {
  const context = { actorId: 'me', companyId: 'c-1' };
  const tx = {
    cashFlowMapping: {
      findUnique: jest.fn().mockResolvedValue(makeRow('02')),
      create: jest.fn().mockResolvedValue(makeRow('07')),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findUniqueOrThrow: jest.fn().mockResolvedValue(makeRow('07')),
    },
  };
  const prisma = {
    serializable: (work: (client: typeof tx) => Promise<unknown>) => work(tx),
    // Another user deleted the row as soon as the transaction ended.
    cashFlowMapping: { findUnique: jest.fn().mockResolvedValue(null) },
  };
  const facts = {
    read: jest.fn().mockResolvedValue({
      direction: 'OUT',
      account: { code: '331', companyName: null, isActive: true, isKept: false },
      entry: null,
      indicator: { code: '07', isTotal: false },
      isExcluded: false,
      isTaken: false,
    }),
  };
  const service = new CashFlowMappingWritesService(
    prisma as never,
    { record: jest.fn() } as never,
    {} as never,
    facts as never,
  );

  it('H27 on "Thêm dòng"', async () => {
    const saved = await service.create(INPUT, context as never);

    expect(saved.indicator?.code).toBe('07');
  });

  it('H29 on "Sửa"', async () => {
    const saved = await service.update(
      'row-1',
      { ...INPUT, expectedUpdatedAt: AT.toISOString() },
      context as never,
    );

    expect(saved.indicator?.code).toBe('07');
  });
});
