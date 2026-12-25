import { EApiErrorCode, EAuditAction, EAuditObjectType, ECatalogStatus } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { toSeedSampleEntryLines } from '../src/modules/sample-entries/sample-entry-seed.rules';
import { readNewSeedRows } from '../src/modules/seed-update/seed-files';
import { sampleEntriesStep } from '../src/modules/seed-update/steps/sample-entries.step';
import { ISession, openSession, setUpGroup } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { sampleEntrySchema } from './support/catalog-schemas';
import { resetDatabase } from './support/database';
import { runInOrder } from './support/overlap';
import { runMigrations, SEED_MIGRATIONS } from './support/seed-catalogs';
import { findSetupLines, ISeedUpdateCommand, startSeedUpdate } from './support/seed-update';

const LINE_SELECT = {
  lineNo: true,
  debitAccount: { select: { code: true } },
  creditAccount: { select: { code: true } },
  description: true,
} satisfies Prisma.SampleEntryLineSelect;

/** US-13 bước 3: what `node dist/seed-update.js` does to the seeded sample entries. */
describe('The seed update of the sample entries (e2e)', () => {
  let app: ITestApp;
  let command: ISeedUpdateCommand;

  const accountId = async (code: string) =>
    (await app.prisma.account.findFirstOrThrow({ where: { code } })).id;
  const readEntries = () =>
    app.prisma.sampleEntry.findMany({
      orderBy: { code: 'asc' },
      include: { lines: { orderBy: { lineNo: 'asc' } } },
    });
  /** "3341/1121, diễn giải" of each line. */
  const linesOf = async (code: string): Promise<string[]> => {
    const { lines } = await app.prisma.sampleEntry.findUniqueOrThrow({
      where: { code },
      select: { lines: { select: LINE_SELECT, orderBy: { lineNo: 'asc' } } },
    });
    return lines.map(
      ({ debitAccount, creditAccount, description }) =>
        `${debitAccount.code}/${creditAccount.code}${description === null ? '' : `, ${description}`}`,
    );
  };
  const editLine = async (
    code: string,
    lineNo: number,
    { debit, credit, description }: { debit?: string; credit?: string; description?: string },
  ) => {
    const { id } = await app.prisma.sampleEntry.findUniqueOrThrow({ where: { code } });
    await app.prisma.sampleEntryLine.update({
      where: { sampleEntryId_lineNo: { sampleEntryId: id, lineNo } },
      data: {
        ...(debit !== undefined && { debitAccountId: await accountId(debit) }),
        ...(credit !== undefined && { creditAccountId: await accountId(credit) }),
        ...(description !== undefined && { description }),
      },
    });
  };

  beforeAll(async () => {
    app = await startApp();
    command = await startSeedUpdate();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    runMigrations([SEED_MIGRATIONS.accounts, SEED_MIGRATIONS.sampleEntries]);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await command.close();
    await app.close();
  });

  it('H12 looks without writing, then leaves the lines of the file', async () => {
    const before = await readEntries();
    const looked = await command.look(sampleEntriesStep);

    expect(looked).toMatchObject({
      status: 'DONE',
      kept: [],
      upToDate: [],
      missing: [],
      notes: [],
    });
    expect(looked.changed).toHaveLength(29);
    expect(await readEntries()).toEqual(before);

    const applied = await command.apply(sampleEntriesStep);

    expect(applied.changed).toEqual(looked.changed);
    const rows = await app.prisma.sampleEntryLine.findMany({
      select: { ...LINE_SELECT, sampleEntry: { select: { code: true } } },
    });
    expect(
      rows
        .map((row) => ({
          code: row.sampleEntry.code,
          lineNo: row.lineNo,
          debitCode: row.debitAccount.code,
          creditCode: row.creditAccount.code,
          description: row.description,
        }))
        .sort((a, b) => a.code.localeCompare(b.code) || a.lineNo - b.lineNo),
    ).toEqual(toSeedSampleEntryLines(readNewSeedRows('nap-san-nghiep-vu-mau.csv')));
    expect(rows).toHaveLength(87);
    expect(await app.prisma.sampleEntry.count()).toBe(56);

    const lines = await findSetupLines(app.prisma);
    expect(lines).toHaveLength(24);
    const salary = await app.prisma.sampleEntry.findUniqueOrThrow({ where: { code: 'NV005' } });
    expect(lines.find(({ objectId }) => objectId === salary.id)).toMatchObject({
      action: EAuditAction.Update,
      objectType: EAuditObjectType.SampleEntry,
      companyId: null,
      before: { lines: [{ debitAccountId: await accountId('334') }] },
      after: { lines: [{ debitAccountId: await accountId('3341') }] },
    });
  });

  it('E34 changes nothing the second time, nor an entry a user added', async () => {
    await command.apply(sampleEntriesStep);
    const own = await app.prisma.sampleEntry.create({
      data: {
        code: 'NV104',
        name: 'Rút tiền',
        lines: {
          create: {
            lineNo: 1,
            debitAccountId: await accountId('6421'),
            creditAccountId: await accountId('112'),
          },
        },
      },
    });
    const before = await readEntries();

    const again = await command.apply(sampleEntriesStep);

    expect(again).toMatchObject({ status: 'DONE', changed: [], kept: [], missing: [] });
    expect(again.upToDate).toHaveLength(29);
    expect(await readEntries()).toEqual(before);
    expect(await linesOf(own.code)).toEqual(['6421/112']);
    expect(await findSetupLines(app.prisma)).toHaveLength(24);
  });

  it('E30, E31, E32 keeps the lines a user edited whole, and changes a stopped entry', async () => {
    await editLine('NV005', 1, { credit: '1121' });
    await editLine('NV001', 1, { credit: '3348' });
    await editLine('NV051', 1, { description: 'Của Kế toán trưởng' });
    await app.prisma.sampleEntry.update({
      where: { code: 'NV042' },
      data: { status: ECatalogStatus.Inactive },
    });

    const { changed, kept } = await command.apply(sampleEntriesStep);

    expect(kept).toHaveLength(3);
    expect(changed).toHaveLength(26);
    expect(await linesOf('NV005')).toEqual(['334/1121']);
    expect(await linesOf('NV001')).toEqual(['6421/3348']);
    expect(await linesOf('NV051')).toEqual([
      '112/2281, Của Kế toán trưởng',
      '1121/515, Khi nhận lại nhiều hơn vốn góp',
      '635/2281, Khi nhận lại ít hơn vốn góp',
    ]);
    expect(await linesOf('NV042')).toEqual(['331/1111']);
    expect(
      await app.prisma.sampleEntry.findUniqueOrThrow({ where: { code: 'NV042' } }),
    ).toMatchObject({ status: ECatalogStatus.Inactive });
  });

  it('E33 names a line a user deleted, and changes the others of the entry', async () => {
    const { id } = await app.prisma.sampleEntry.findUniqueOrThrow({ where: { code: 'NV006' } });
    await app.prisma.sampleEntryLine.delete({
      where: { sampleEntryId_lineNo: { sampleEntryId: id, lineNo: 3 } },
    });

    const { status, missing } = await command.apply(sampleEntriesStep);

    expect([status, missing]).toEqual(['DONE', ['Nghiệp vụ mẫu NV006 dòng 3']]);
    expect(await linesOf('NV006')).toEqual(['3383/1121', '3384/1121']);
  });

  it('R17, E51 leaves the lines of 1121 out of use or with a child, and changes the others', async () => {
    await app.prisma.account.updateMany({
      where: { code: '1121' },
      data: { status: ECatalogStatus.Inactive },
    });
    await app.prisma.account.create({
      data: {
        code: '11111',
        name: 'Quỹ văn phòng',
        parentId: await accountId('1111'),
        level: 3,
        type: 'ASSET',
      },
    });

    const { changed, pending } = await command.apply(sampleEntriesStep);

    expect(pending).toContain(
      'Nghiệp vụ mẫu NV005 dòng 1 không đổi: tài khoản 1121 đang Ngừng dùng',
    );
    expect(pending).toContain(
      'Nghiệp vụ mẫu NV044 dòng 1 không đổi: tài khoản 1111 đã có tài khoản con dùng chung',
    );
    expect(changed.length + pending.length).toBe(29);
    expect(await linesOf('NV005')).toEqual(['334/112']);
    expect(await linesOf('NV001')).toEqual(['6421/3341']);
    expect(await linesOf('NV044')).toEqual(['141/111']);
  });

  describe('E45 with a user saving the same entry', () => {
    let session: ISession;

    beforeEach(async () => {
      const group = await setUpGroup(app);
      session = await openSession(app, group.people.chiefAccountant.email, {
        ip: '203.0.113.203',
        companyId: group.hoanLong.id,
      });
    });

    /** "Lưu" of a form opened now: NV005 credited to 1111. */
    const openForm = async (): Promise<() => Promise<IReply>> => {
      const { id } = await app.prisma.sampleEntry.findUniqueOrThrow({ where: { code: 'NV005' } });
      const reply = await app.api.get('/sample-entries', session);
      const entry = z
        .array(sampleEntrySchema)
        .parse(reply.data)
        .find((row) => row.id === id);
      if (!entry) throw new Error('NV005 is not listed');
      const creditAccountId = await accountId('1111');
      return () =>
        app.api.patch(`/sample-entries/${id}`, {
          ...session,
          body: {
            code: entry.code,
            name: entry.name,
            voucherTypeId: entry.voucherType?.id ?? null,
            expenseItemId: entry.expenseItem?.id ?? null,
            description: entry.description,
            keywords: entry.keywords,
            lines: entry.lines.map((line) => ({
              lineNo: line.lineNo,
              debitAccountId: line.debitAccount.id,
              creditAccountId,
              amountMethod: line.amountMethod,
              description: line.description,
            })),
            expectedUpdatedAt: entry.updatedAt,
          },
        });
    };
    const holdLog = (tx: Prisma.TransactionClient) =>
      tx.$queryRaw`SELECT "id" FROM "audit_log_head" FOR UPDATE`;

    it('the user first: the step waits, then keeps their line', async () => {
      const save = await openForm();

      const [saved, applied] = await runInOrder(app, holdLog, save, () =>
        command.apply(sampleEntriesStep),
      );

      expect(saved.status).toBe(200);
      expect(applied).toMatchObject({ status: 'DONE' });
      expect(applied.kept).toEqual([expect.stringMatching(/^Nghiệp vụ mẫu NV005 dòng 1 /)]);
      expect(applied.changed).toHaveLength(28);
      expect(await linesOf('NV005')).toEqual(['334/1111']);
    });

    it('the step first: the save is refused, and the line is whole', async () => {
      const save = await openForm();

      const [applied, saved] = await runInOrder(
        app,
        holdLog,
        () => command.apply(sampleEntriesStep),
        save,
      );

      expect(applied.changed).toHaveLength(29);
      expect(saved.status).toBe(409);
      expect(saved.body).toMatchObject({ code: EApiErrorCode.SampleEntryChanged });
      expect(await linesOf('NV005')).toEqual(['3341/1121']);
    });
  });
});
