import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { EAuditAction, EAuditObjectType, EAuditSource } from '@finny/shared';
import { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Prisma, VoucherType } from '@prisma/client';
import { composeSystemAuditContext } from '../src/common/decorators/audit-context.decorator';
import { PermissionSyncService } from '../src/modules/access-control/permission-sync.service';
import { AuditLogService } from '../src/modules/audit-log/audit-log.service';
import { readNewSeedRows } from '../src/modules/seed-update/seed-files';
import { SeedUpdateCommandModule } from '../src/modules/seed-update/seed-update-command.module';
import { EMPTY_PLAN, ISeedUpdateStep } from '../src/modules/seed-update/seed-update-step';
import { SeedUpdateService } from '../src/modules/seed-update/seed-update.service';
import { pctCustomFormStep } from '../src/modules/seed-update/steps/pct-custom-form.step';
import { composeVoucherTypeEntry } from '../src/modules/voucher-types/voucher-type.errors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';

const runScript = promisify(execFile);
const RUNNER = 'Nguyễn Văn A';
/** The step this file checks row by row; the ones of US-13 have a file each. */
const PCT_STEPS = [pctCustomFormStep];
const CHANGE = 'Loại chứng từ PCT, ô Mẫu tự thiết kế: Không -> Có';

/** US-12 nhóm 13: `node dist/seed-update.js`, through the function the command calls. */
describe('The update of the seeded data, run by hand (e2e)', () => {
  let app: ITestApp;
  /** What the command starts, beside the application that answers people. */
  let command: INestApplicationContext;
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
  const outcomeOf = async (runBy: string | null) => {
    const { steps: outcomes } = await service.run({ runBy }, PCT_STEPS);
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
    command = await NestFactory.createApplicationContext(SeedUpdateCommandModule, {
      logger: false,
    });
    service = command.get(SeedUpdateService);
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
    await command.close();
    await app.close();
  });

  it('E90 starts nothing else: an import of partners that waits stays as it is', async () => {
    const waiting = await app.prisma.partnerImport.create({
      data: {
        fileName: 'doi-tac.xlsx',
        totalRows: 1,
        lastRowNumber: 2,
        rows: { create: { rowNumber: 2, cells: { name: 'Công ty TNHH Bình Minh' } } },
      },
      include: { rows: true },
    });
    // A start of the backend puts the order back.
    const { code } = await app.prisma.permission.findFirstOrThrow({ select: { code: true } });
    await app.prisma.permission.update({ where: { code }, data: { sortOrder: -1 } });

    // The script itself: what it starts is what is asked here. Whatever that sets going ends with it.
    const { stdout } = await runScript(process.execPath, [
      '-r',
      'ts-node/register/transpile-only',
      join(__dirname, '../src/seed-update.ts'),
    ]);

    expect(stdout).toContain('CHẠY THỬ');
    expect(stdout).toContain(`Sẽ đổi: ${CHANGE}`);
    expect(
      await app.prisma.partnerImport.findUniqueOrThrow({
        where: { id: waiting.id },
        include: { rows: true },
      }),
    ).toEqual(waiting);
    expect(await app.prisma.partner.count()).toBe(0);
    expect(await app.prisma.permission.findUniqueOrThrow({ where: { code } })).toMatchObject({
      sortOrder: -1,
    });
    await app.get(PermissionSyncService).sync();
  }, 60_000);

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

  it('R55 keeps a PCT switched on, then off again', async () => {
    await setPct({ isCustomForm: true });
    await logEdit({ isCustomForm: false }, { isCustomForm: true });
    await setPct({ isCustomForm: false });
    await logEdit({ isCustomForm: true }, { isCustomForm: false });

    expect(await outcomeOf(RUNNER)).toEqual([
      expect.objectContaining({ status: 'DONE', changed: [], kept: [expect.any(String)] }),
    ]);
    expect((await readPct()).isCustomForm).toBe(false);
    expect(await logLines()).toHaveLength(2);
  });

  it('R53 undoes a step that fails half way, keeps the one before it and runs none after', async () => {
    const failing: ISeedUpdateStep = {
      name: 'failing',
      title: 'Bước thử lỗi',
      plan: () =>
        Promise.resolve({
          ...EMPTY_PLAN,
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
        }),
    };

    const { steps } = await service.run({ runBy: RUNNER }, [...PCT_STEPS, failing, ...PCT_STEPS]);

    expect(steps.map(({ status, error }) => [status, error])).toEqual([
      ['DONE', null],
      ['FAILED', 'mất kết nối'],
      ['NOT_RUN', null],
    ]);
    expect(await readPct()).toMatchObject({ name: seeded.name, isCustomForm: true });
    expect(await logLines()).toHaveLength(1);
  });

  it('US-13 a blocked step writes nothing of what it found, and the step after it runs', async () => {
    const write = jest.fn(() => Promise.resolve());
    const blocked: ISeedUpdateStep = {
      name: 'blocked',
      title: 'Bước bị dừng',
      plan: () =>
        Promise.resolve({
          ...EMPTY_PLAN,
          changes: [
            {
              text: 'đổi tên',
              write,
              entry: composeVoucherTypeEntry(EAuditAction.Update, seeded.id, {}, {}),
            },
          ],
          notes: ['xem lại'],
          blocked: ['trùng số hiệu'],
        }),
    };

    const { steps } = await service.run({ runBy: RUNNER }, [blocked, ...PCT_STEPS]);

    expect(steps[0]).toMatchObject({
      status: 'BLOCKED',
      changed: [],
      notes: ['xem lại'],
      blocked: ['trùng số hiệu'],
    });
    expect(steps[1]).toMatchObject({ status: 'DONE', changed: [CHANGE] });
    expect(write).not.toHaveBeenCalled();
    expect(await app.prisma.auditLog.count()).toBe(1);
  });

  it('US-13 R11 a step whose file is missing names it, and the steps after it do not run', async () => {
    const lacking: ISeedUpdateStep = {
      name: 'lacking',
      title: 'Bước thiếu tệp',
      plan: () => {
        readNewSeedRows('nap-san-khong-co.csv');
        return Promise.resolve(EMPTY_PLAN);
      },
    };

    const { steps } = await service.run({ runBy: RUNNER }, [...PCT_STEPS, lacking, ...PCT_STEPS]);

    expect(steps.map(({ status, error }) => [status, error])).toEqual([
      ['DONE', null],
      ['FAILED', 'Thiếu tệp nạp sẵn prisma/seed-data/2026-12-23/nap-san-khong-co.csv'],
      ['NOT_RUN', null],
    ]);
    expect((await readPct()).isCustomForm).toBe(true);
  });
});
