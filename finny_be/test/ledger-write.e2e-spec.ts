import { EApiErrorCode, EAuditAction, EAuditObjectType, EAuditSource } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { composeSystemAuditContext } from '../src/common/decorators/audit-context.decorator';
import { IAuditEntry } from '../src/modules/audit-log/audit-log.service';
import { LedgerWriteService } from '../src/modules/journal/ledger-write.service';
import { createCompany } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';

const audit = composeSystemAuditContext(EAuditSource.Schedule);

const pause = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });

/** A promise somebody else settles. */
const createGate = () => {
  let open = (): void => undefined;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { open: () => open(), opened };
};

/**
 * FIN-13 D-01: one write at a time in the books of a company. Run against the real database, where
 * the waiting, the deadlocks and the limits are.
 */
describe('LedgerWriteService (e2e)', () => {
  let app: ITestApp;
  let ledger: LedgerWriteService;
  let first: string;
  let second: string;

  beforeAll(async () => {
    app = await startApp();
    ledger = app.get(LedgerWriteService);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    first = (await createCompany(app)).id;
    second = (await createCompany(app)).id;
  });

  afterAll(() => app.close());

  const lineOf = (companyId: string): IAuditEntry => ({
    action: EAuditAction.Create,
    objectType: EAuditObjectType.MisaExport,
    companyId,
    after: { companyId },
  });

  /** Reads the number, waits, then writes the next one: wrong as soon as two of them overlap. */
  const takeNumber = (companyId: string) =>
    ledger.run(companyId, { audit }, async (tx) => {
      const where = { companyId };
      const { lastMisaExportNo } = await tx.ledgerState.findUniqueOrThrow({ where });
      await pause(20);
      const next = lastMisaExportNo + 1;
      await tx.ledgerState.update({ where, data: { lastMisaExportNo: next } });
      return { result: next, auditEntries: [lineOf(companyId)] };
    });

  it('lets the writes of one company in one at a time', async () => {
    const numbers = await Promise.all(Array.from({ length: 6 }, () => takeNumber(first)));

    expect([...numbers].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    expect(await app.prisma.auditLog.count({ where: { companyId: first } })).toBe(6);
  });

  it('does not make a company wait for another', async () => {
    const gate = createGate();
    const isInside = createGate();
    const slow = ledger.run(first, { audit }, async () => {
      isInside.open();
      await gate.opened;
      return { result: 'slow', auditEntries: [] };
    });
    await isInside.opened;

    // Would wait for ever if it did: the first write ends only after this one.
    expect(await takeNumber(second)).toBe(1);

    gate.open();
    expect(await slow).toBe('slow');
  });

  it('adds the row of a company that has none, once', async () => {
    expect(await app.prisma.ledgerState.count()).toBe(0);

    const numbers = await Promise.all([takeNumber(first), takeNumber(first)]);

    expect([...numbers].sort()).toEqual([1, 2]);
    expect(await app.prisma.ledgerState.findMany({ select: { companyId: true } })).toEqual([
      { companyId: first },
    ]);
  });

  it('answers LEDGER_BUSY, and saves nothing, when the books or the log stay locked', async () => {
    await takeNumber(first);
    const gate = createGate();
    const isHeld = createGate();
    const holder = app.prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT 1 FROM "ledger_states" WHERE "companyId" = ${first} FOR UPDATE`;
        await tx.$queryRaw`SELECT 1 FROM "audit_log_head" FOR UPDATE`;
        isHeld.open();
        await gate.opened;
      },
      { timeout: 20_000 },
    );
    await isHeld.opened;

    const replies = await Promise.allSettled([takeNumber(first), takeNumber(second)]);
    gate.open();
    await holder;

    replies.forEach((reply) => {
      expect(reply).toMatchObject({
        status: 'rejected',
        reason: { status: 409, code: EApiErrorCode.LedgerBusy },
      });
    });
    expect(
      await app.prisma.ledgerState.findMany({
        select: { companyId: true, lastMisaExportNo: true },
      }),
    ).toEqual([{ companyId: first, lastMisaExportNo: 1 }]);
    expect(await app.prisma.auditLog.count()).toBe(1);
  }, 20_000);

  it('answers LEDGER_BUSY when the work runs past its time', async () => {
    const late = ledger.run(first, { audit, timeoutMs: 100 }, async (tx) => {
      await tx.company.update({ where: { id: first }, data: { name: 'Too late' } });
      await pause(300);
      return { result: null, auditEntries: [lineOf(first)] };
    });

    await expect(late).rejects.toMatchObject({ code: EApiErrorCode.LedgerBusy });
    const company = await app.prisma.company.findUniqueOrThrow({ where: { id: first } });
    expect(company.name).not.toBe('Too late');
  });

  it.each<[string, (tx: Prisma.TransactionClient, id: string) => Promise<unknown>]>([
    ['raw SQL', (tx, id) => tx.$queryRaw`SELECT 1 FROM "companies" WHERE "id" = ${id} FOR UPDATE`],
    ['a query', (tx, id) => tx.company.update({ where: { id }, data: { address: 'Hà Nội' } })],
  ])(
    'runs the work again after a deadlock on %s',
    async (_case, lock) => {
      // Their rows first: adding one touches the company, and the two would not cross as planned.
      await Promise.all([takeNumber(first), takeNumber(second)]);
      let runs = 0;
      const lockBoth = (companyId: string, ids: [string, string]) =>
        ledger.run(companyId, { audit }, async (tx) => {
          runs += 1;
          await lock(tx, ids[0]);
          await pause(150);
          await lock(tx, ids[1]);
          return { result: companyId, auditEntries: [lineOf(companyId)] };
        });

      const done = await Promise.all([
        lockBoth(first, [first, second]),
        lockBoth(second, [second, first]),
      ]);

      expect(done).toEqual([first, second]);
      expect(runs).toBeGreaterThan(2);
      // Two to take the numbers, two for this: the run that was broken off left no line.
      expect(await app.prisma.auditLog.count()).toBe(4);
    },
    20_000,
  );

  it('leaves nothing behind when the work refuses', async () => {
    const refused = ledger.run(first, { audit }, async (tx) => {
      await tx.company.update({ where: { id: first }, data: { name: 'Refused' } });
      throw new Error('Not allowed');
    });

    await expect(refused).rejects.toThrow('Not allowed');
    const company = await app.prisma.company.findUniqueOrThrow({ where: { id: first } });
    expect(company.name).not.toBe('Refused');
    expect(await app.prisma.auditLog.count()).toBe(0);
  });
});
