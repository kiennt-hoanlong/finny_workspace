import { EAuditAction, EAuditObjectType, EAuditSource } from '@finny/shared';
import { Prisma, VoucherType } from '@prisma/client';
import { composeSystemAuditContext } from '../src/common/decorators/audit-context.decorator';
import { AuditLogService } from '../src/modules/audit-log/audit-log.service';
import { ISeedUpdateStep } from '../src/modules/seed-update/seed-update-step';
import { SeedUpdateService } from '../src/modules/seed-update/seed-update.service';
import { SEED_UPDATE_STEPS } from '../src/modules/seed-update/seed-update.steps';
import { composeVoucherTypeEntry } from '../src/modules/voucher-types/voucher-type.errors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';

const RUNNER = 'Nguyễn Văn A';
const CHANGE = 'Loại chứng từ PCT, ô Mẫu tự thiết kế: Không -> Có';

/** US-12 nhóm 13: `node dist/seed-update.js`, through the function the command calls. */
describe('The update of the seeded data, run by hand (e2e)', () => {
  let app: ITestApp;
  let service: SeedUpdateService;
  /** As the migration of the voucher types leaves it: put back after each test. */
  let seeded: VoucherType;

  const readPct = () => app.prisma.voucherType.findUniqueOrThrow({ where: { id: seeded.id } });
  const setPct = (data: Partial<VoucherType>) =>
    app.prisma.voucherType.update({ where: { id: seeded.id }, data });
  const logLines = () =>
    app.prisma.auditLog.findMany({
      where: { objectType: EAuditObjectType.VoucherType, objectId: seeded.id },
      orderBy: { seq: 'asc' },
    });
  /** What the screen "Loại chứng từ" writes to the log when a person saves `after`. */
  const logEdit = (before: object, after: object) =>
    app.prisma.$transaction((tx) =>
      app
        .get(AuditLogService)
        .record(
          tx,
          composeSystemAuditContext(EAuditSource.User),
          composeVoucherTypeEntry(EAuditAction.Update, seeded.id, before, after),
        ),
    );
  const outcomeOf = async (runBy: string | null, steps?: readonly ISeedUpdateStep[]) => {
    const { steps: outcomes } = await service.run({ runBy }, steps);
    return outcomes.map(({ status, changed, kept, upToDate, missing }) => ({
      status,
      changed,
      kept,
      upToDate,
      missing,
    }));
  };
  const NOTHING = { status: 'DONE', changed: [], kept: [], upToDate: [], missing: [] };

  beforeAll(async () => {
    app = await startApp();
    service = app.get(SeedUpdateService);
    seeded = await app.prisma.voucherType.findUniqueOrThrow({ where: { code: 'PCT' } });
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    await setPct({ isCustomForm: false });
  });

  afterEach(async () => {
    const { code, name, isCustomForm } = seeded;
    await setPct({ code, name, isCustomForm });
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await app.close();
  });

  it('E90 only looks without a name: what would change, and nothing written', async () => {
    const before = await readPct();

    expect(await outcomeOf(null)).toEqual([{ ...NOTHING, changed: [CHANGE] }]);

    expect(await readPct()).toEqual(before);
    expect(await app.prisma.auditLog.count()).toBe(0);
  });

  it('E92, E61 writes once, with a line naming who ran it; the second run changes nothing', async () => {
    expect(await outcomeOf(RUNNER)).toEqual([{ ...NOTHING, changed: [CHANGE] }]);

    const written = await readPct();
    expect(written.isCustomForm).toBe(true);
    const lines = await logLines();
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({
      action: EAuditAction.Update,
      source: EAuditSource.Setup,
      runBy: RUNNER,
      actorId: null,
      companyId: null,
      before: { isCustomForm: false },
      after: { isCustomForm: true },
    });

    expect(await outcomeOf(RUNNER)).toEqual([
      { ...NOTHING, upToDate: ['Loại chứng từ PCT, ô Mẫu tự thiết kế đã là Có'] },
    ]);
    expect(await readPct()).toEqual(written);
    expect(await logLines()).toHaveLength(1);
  });

  it('E62 finds no PCT, adds none', async () => {
    await setPct({ code: 'KHAC' });
    const count = await app.prisma.voucherType.count();

    expect(await outcomeOf(RUNNER)).toEqual([{ ...NOTHING, missing: ['Loại chứng từ PCT'] }]);

    expect(await app.prisma.voucherType.count()).toBe(count);
    expect((await readPct()).isCustomForm).toBe(false);
  });

  it('finds PCT whatever its case', async () => {
    await setPct({ code: 'pct' });

    expect(await outcomeOf(RUNNER)).toEqual([
      { ...NOTHING, changed: [CHANGE.replace('PCT', 'pct')] },
    ]);
  });

  it('E91 keeps the name a user gave it, and changes the field nobody set', async () => {
    await setPct({ name: 'Ủy nhiệm chi nội bộ' });
    await logEdit({ name: seeded.name }, { name: 'Ủy nhiệm chi nội bộ' });

    expect(await outcomeOf(RUNNER)).toEqual([{ ...NOTHING, changed: [CHANGE] }]);

    expect(await readPct()).toMatchObject({ name: 'Ủy nhiệm chi nội bộ', isCustomForm: true });
  });

  it('E91 leaves a PCT a user switched on already', async () => {
    await setPct({ isCustomForm: true });
    await logEdit({ isCustomForm: false }, { isCustomForm: true });

    expect(await outcomeOf(RUNNER)).toEqual([
      { ...NOTHING, upToDate: ['Loại chứng từ PCT, ô Mẫu tự thiết kế đã là Có'] },
    ]);
    expect(await logLines()).toHaveLength(1);
  });

  it('keeps a PCT a user switched off: the log says someone set it', async () => {
    await logEdit({ isCustomForm: true }, { isCustomForm: false });

    expect(await outcomeOf(RUNNER)).toEqual([
      {
        ...NOTHING,
        kept: [
          'Loại chứng từ PCT, ô Mẫu tự thiết kế: người dùng đã tự đặt là Không (theo nhật ký)',
        ],
      },
    ]);
    expect((await readPct()).isCustomForm).toBe(false);
    expect(await logLines()).toHaveLength(1);
  });

  it('R53 undoes a step that fails half way, keeps the one before it and runs none after', async () => {
    const failing: ISeedUpdateStep = {
      name: 'failing',
      title: 'Bước thử lỗi',
      plan: () =>
        Promise.resolve({
          changes: [
            {
              text: 'đổi tên',
              write: async (tx: Prisma.TransactionClient) => {
                await tx.voucherType.update({ where: { id: seeded.id }, data: { name: 'X' } });
              },
              entry: composeVoucherTypeEntry(
                EAuditAction.Update,
                seeded.id,
                { name: seeded.name },
                { name: 'X' },
              ),
            },
            {
              text: 'hỏng',
              write: () => Promise.reject(new Error('mất kết nối')),
              entry: composeVoucherTypeEntry(EAuditAction.Update, seeded.id, {}, {}),
            },
          ],
          kept: [],
          upToDate: [],
          missing: [],
        }),
    };

    const { steps } = await service.run({ runBy: RUNNER }, [
      ...SEED_UPDATE_STEPS,
      failing,
      ...SEED_UPDATE_STEPS,
    ]);

    expect(steps.map(({ status, error }) => [status, error])).toEqual([
      ['DONE', null],
      ['FAILED', 'mất kết nối'],
      ['NOT_RUN', null],
    ]);
    expect(await readPct()).toMatchObject({ name: seeded.name, isCustomForm: true });
    expect(await logLines()).toHaveLength(1);
  });
});
