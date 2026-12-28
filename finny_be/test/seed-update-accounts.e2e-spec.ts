import {
  EAccountPostingBlock,
  EAccountTermSplit,
  EAccountType,
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  EBalanceNature,
  ECatalogStatus,
  EJournalIssueCode,
  EManualControlLevel,
} from '@finny/shared';
import { Account, Prisma } from '@prisma/client';
import { lockRow } from '../src/database/row-lock';
import { accountAttributesStep } from '../src/modules/seed-update/steps/account-attributes.step';
import { accountChartStep } from '../src/modules/seed-update/steps/account-chart.step';
import {
  DEFAULT_ATTRIBUTES,
  SEEDED_ATTRIBUTES,
  SEEDED_NATURES,
} from '../src/testing/report-attributes.fixtures';
import { IGroup, openSession, setUpGroup } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  addJournalCatalogues,
  dropJournalCatalogues,
  entryOf,
  IJournalBooks,
  IJournalCatalogues,
  journalApi,
  lineOf,
  openJournalBooks,
} from './support/journal-books';
import { savedJournalEntrySchema } from './support/journal-schemas';
import { holdRows, runInOrder } from './support/overlap';
import { accountSchema, mentionsSchema, recordHistoryEntrySchema } from './support/schemas';
import { runMigrations, SEED_MIGRATIONS } from './support/seed-catalogs';
import { findSetupLines, ISeedUpdateCommand, RUNNER, startSeedUpdate } from './support/seed-update';

/** US-13 bước 1a, 1b: what `node dist/seed-update.js` does to the seeded chart of accounts. */
describe('The seed update of the chart of accounts (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let command: ISeedUpdateCommand;

  const byCode = (code: string) => app.prisma.account.findFirstOrThrow({ where: { code } });
  const readChart = () => app.prisma.account.findMany({ orderBy: { code: 'asc' } });
  const addChild = async (parentCode: string, code: string, data: Partial<Account> = {}) => {
    const parent = await byCode(parentCode);
    return app.prisma.account.create({
      data: {
        code,
        name: `Tài khoản con ${code}`,
        parentId: parent.id,
        level: parent.level + 1,
        type: parent.type,
        balanceNature: parent.balanceNature,
        ...data,
      },
    });
  };

  beforeAll(async () => {
    app = await startApp();
    command = await startSeedUpdate();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    runMigrations([SEED_MIGRATIONS.accounts]);
    group = await setUpGroup(app);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await command.close();
    await app.close();
  });

  describe('bước 1a, account-attributes', () => {
    it('H02 looks without writing, then gives the 33 accounts the values of the file', async () => {
      const before = await readChart();
      const looked = await command.look(accountAttributesStep);

      expect(looked).toMatchObject({ status: 'DONE', kept: [], upToDate: [], missing: [] });
      expect(looked.changed).toHaveLength(33);
      expect(await readChart()).toEqual(before);
      expect(await findSetupLines(app.prisma)).toEqual([]);

      const applied = await command.apply(accountAttributesStep);

      expect(applied.changed).toEqual(looked.changed);
      const after = await readChart();
      expect(
        after.map(({ code, termSplit, balanceBySubAccount, dueDateSource }) => [
          code,
          { termSplit, balanceBySubAccount, dueDateSource },
        ]),
      ).toEqual(before.map(({ code }) => [code, SEEDED_ATTRIBUTES[code] ?? DEFAULT_ATTRIBUTES]));
      const lines = await findSetupLines(app.prisma);
      expect(lines).toHaveLength(33);
      const deposits = await byCode('1281');
      expect(lines.find(({ objectId }) => objectId === deposits.id)).toEqual({
        action: EAuditAction.Update,
        objectType: EAuditObjectType.Account,
        objectId: deposits.id,
        companyId: null,
        actorId: null,
        before: DEFAULT_ATTRIBUTES,
        after: SEEDED_ATTRIBUTES['1281'],
      });
    });

    it('E02 the accounts users added under them follow, at any depth and company', async () => {
      const companyId = group.hoanLong.id;
      await addChild('131', '1311');
      await addChild('1388', '13881', { companyId });
      await addChild('13881', '138811', { companyId });

      const { changed } = await command.apply(accountAttributesStep);

      expect(await byCode('1311')).toMatchObject(SEEDED_ATTRIBUTES['131'] ?? {});
      expect(await byCode('13881')).toMatchObject(SEEDED_ATTRIBUTES['1388'] ?? {});
      expect(await byCode('138811')).toMatchObject(SEEDED_ATTRIBUTES['1388'] ?? {});
      expect(changed).toHaveLength(36);
      expect(changed).toEqual(
        expect.arrayContaining([
          expect.stringMatching(/^Tài khoản 1311, /),
          expect.stringMatching(`^Tài khoản 13881 \\(riêng của ${group.hoanLong.name}\\), `),
          expect.stringMatching(`^Tài khoản 138811 \\(riêng của ${group.hoanLong.name}\\), `),
        ]),
      );
    });

    it('US-01 E58 a form opened before the command is refused, naming nobody', async () => {
      const session = await openSession(app, group.people.chiefAccountant.email, {
        ip: '203.0.113.204',
        companyId: group.hoanLong.id,
      });
      const read = await byCode('1281');
      await command.apply(accountAttributesStep);
      const changed = await byCode('1281');

      const reply = await app.api.patch(`/accounts/${read.id}`, {
        ...session,
        ip: '203.0.113.204',
        body: { name: 'Tiền gửi', expectedUpdatedAt: read.updatedAt.toISOString() },
      });

      const line = await app.prisma.auditLog.findFirstOrThrow({
        where: { objectType: EAuditObjectType.Account, objectId: read.id },
        orderBy: { seq: 'desc' },
      });
      expect(mentionsSchema.parse(reply.body)).toMatchObject({
        code: EApiErrorCode.AccountChanged,
        mentions: ['1281', '', '', line.occurredAt.toISOString()],
      });
      expect(await byCode('1281')).toEqual(changed);
    });

    it('E03 an account edited, or stopped, has them too and keeps the rest', async () => {
      const edited = await app.prisma.account.update({
        where: { id: (await byCode('1282')).id },
        data: { name: 'Trái phiếu', manualControlLevel: EManualControlLevel.Blocked },
      });
      const stopped = await app.prisma.account.update({
        where: { id: (await byCode('1283')).id },
        data: { status: ECatalogStatus.Inactive },
      });

      await command.apply(accountAttributesStep);

      expect(await byCode('1282')).toEqual({
        ...edited,
        ...SEEDED_ATTRIBUTES['1282'],
        updatedAt: expect.any(Date) as Date,
      });
      expect(await byCode('1283')).toEqual({
        ...stopped,
        ...SEEDED_ATTRIBUTES['1283'],
        updatedAt: expect.any(Date) as Date,
      });
    });

    it('E04 leaves an account that holds neither value, and says what it holds', async () => {
      await app.prisma.account.updateMany({
        where: { code: '1282' },
        data: { termSplit: EAccountTermSplit.SplitWithCashEquivalent },
      });
      const before = await byCode('1282');

      const { changed, kept } = await command.apply(accountAttributesStep);

      expect(await byCode('1282')).toEqual(before);
      expect(kept).toEqual([expect.stringContaining('Kỳ hạn: Tách, có Tương đương tiền')]);
      expect(changed).toHaveLength(32);
    });

    it('E05 changes and logs nothing the second time', async () => {
      await command.apply(accountAttributesStep);
      const before = await readChart();

      const again = await command.apply(accountAttributesStep);

      expect(again).toMatchObject({ status: 'DONE', changed: [], kept: [] });
      expect(again.upToDate).toHaveLength(33);
      expect(await readChart()).toEqual(before);
      expect(await findSetupLines(app.prisma)).toHaveLength(33);
    });
  });

  describe('bước 1b, account-chart-23-12', () => {
    const NEW_CODES = ['5112', '5118', '215121', '215122'];
    const natureOf = async (code: string) => (await byCode(code)).balanceNature;
    const readNatures = async () =>
      Object.fromEntries(
        await Promise.all(
          Object.keys(SEEDED_NATURES).map(async (code) => [code, await natureOf(code)] as const),
        ),
      );

    it('H04, E10 looks without writing, then changes four balances and adds four accounts', async () => {
      const before = await readChart();
      const looked = await command.look(accountChartStep);

      expect(looked).toMatchObject({ status: 'DONE', kept: [], upToDate: [], missing: [] });
      expect(looked.changed).toHaveLength(8);
      expect(looked.notes).toEqual([
        'Kiểm trùng số hiệu: 5112, 5118, 215121, 215122 chưa trùng tài khoản nào',
      ]);
      expect(await readChart()).toEqual(before);

      const applied = await command.apply(accountChartStep);

      expect(applied.changed).toEqual(looked.changed);
      expect(await readNatures()).toEqual(SEEDED_NATURES);
      const standard = { companyId: null, isStandard: true, status: ECatalogStatus.Active };
      const revenue = {
        ...standard,
        parentId: (await byCode('511')).id,
        level: 2,
        type: EAccountType.Revenue,
        balanceNature: EBalanceNature.Credit,
        manualControlLevel: EManualControlLevel.Sensitive,
      };
      expect(await byCode('5112')).toMatchObject({ ...revenue, name: 'Doanh thu bán thành phẩm' });
      expect(await byCode('5118')).toMatchObject({ ...revenue, name: 'Doanh thu khác' });
      const livestock = {
        ...standard,
        parentId: (await byCode('21512')).id,
        level: 4,
        type: EAccountType.Asset,
        manualControlLevel: EManualControlLevel.Free,
      };
      expect(await byCode('215121')).toMatchObject({
        ...livestock,
        balanceNature: EBalanceNature.Debit,
      });
      expect(await byCode('215122')).toMatchObject({
        ...livestock,
        balanceNature: EBalanceNature.Credit,
      });
      expect(await app.prisma.account.count({ where: { isStandard: true } })).toBe(199);
      const lines = await findSetupLines(app.prisma);
      expect(lines.map(({ action }) => action)).toEqual([
        ...Array.from({ length: 4 }, () => EAuditAction.Update),
        ...Array.from({ length: 4 }, () => EAuditAction.Create),
      ]);
      expect(lines.at(-1)).toMatchObject({
        objectId: (await byCode('215122')).id,
        before: null,
        after: { code: '215122', name: 'Giá trị khấu hao lũy kế' },
      });
    });

    it('H04 names who ran the command in the history of an account', async () => {
      await command.apply(accountChartStep);
      const session = await openSession(app, group.people.chiefAccountant.email, {
        ip: '203.0.113.202',
        companyId: group.hoanLong.id,
      });
      const { id } = await byCode('5112');

      const history = await app.api.get(`/accounts/${id}/history`, { token: session.token });

      expect(recordHistoryEntrySchema.array().parse(history.data)).toMatchObject([
        { actorName: RUNNER },
      ]);
    });

    it('H04 21512 is no longer posted to, on the screen of the chart', async () => {
      await command.apply(accountChartStep);
      const session = await openSession(app, group.people.chiefAccountant.email, {
        ip: '203.0.113.201',
        companyId: group.hoanLong.id,
      });
      const reply = await app.api.get('/accounts', { token: session.token });
      const chart = accountSchema.array().parse(reply.data);
      const isPostable = (code: string) => chart.find((row) => row.code === code)?.isPostable;

      expect(['21512', '215121', '215122', '5112'].map(isPostable)).toEqual([
        false,
        true,
        true,
        true,
      ]);
    });

    it('E15 changes nothing the second time', async () => {
      await command.apply(accountChartStep);
      const before = await readChart();

      const again = await command.apply(accountChartStep);

      expect(again).toMatchObject({ status: 'DONE', changed: [], kept: [], missing: [] });
      expect(again.upToDate).toHaveLength(8);
      expect(await readChart()).toEqual(before);
      expect(await findSetupLines(app.prisma)).toHaveLength(8);
    });

    it('E11, E12 keeps what a user set, and the accounts they added below', async () => {
      await app.prisma.account.updateMany({
        where: { code: { in: ['1381', '3387'] } },
        data: { balanceNature: EBalanceNature.Credit },
      });
      const child = await addChild('1383', '13831');

      const { changed, kept, upToDate, notes } = await command.apply(accountChartStep);

      expect(await readNatures()).toEqual({ ...SEEDED_NATURES, '1381': EBalanceNature.Credit });
      expect(kept).toEqual(['Tài khoản 1381 đã được sửa, đang có Tính chất số dư: Dư Có']);
      expect(upToDate).toEqual(['Tài khoản 3387, Tính chất số dư: Dư Có']);
      expect(changed).toHaveLength(6);
      expect(await byCode('13831')).toEqual(child);
      expect(notes).toContainEqual(expect.stringMatching(/dưới 1383 .*13831 Lưỡng tính$/));
    });

    it('E09 keeps a shared account a user added as 5112, and adds the other three', async () => {
      const theirs = await addChild('511', '5112', {
        name: 'Doanh thu thành phẩm nội bộ',
        manualControlLevel: EManualControlLevel.Free,
      });
      const kept = [
        'Tài khoản 5112: đã có tài khoản dùng chung người dùng tự thêm, tên "Doanh thu thành phẩm nội bộ", giữ nguyên mọi ô',
      ];

      expect(await command.look(accountChartStep)).toMatchObject({ status: 'DONE', kept });
      expect(await command.apply(accountChartStep)).toMatchObject({ status: 'DONE', kept });

      expect(await byCode('5112')).toEqual(theirs);
      expect(await app.prisma.account.count({ where: { code: { in: NEW_CODES } } })).toBe(4);
      expect(await readNatures()).toEqual(SEEDED_NATURES);
    });

    it('R09, R10 writes nothing at all while a company has one of the codes', async () => {
      await addChild('511', '5118', { companyId: group.hoanLong.id });
      await addChild('21512', '215121', { companyId: group.mindra.id });
      await addChild('511', '5112');
      const before = await readChart();

      for (const outcome of [
        await command.look(accountChartStep),
        await command.apply(accountChartStep),
      ]) {
        expect(outcome).toMatchObject({ status: 'BLOCKED', changed: [] });
        expect(outcome.kept).toEqual([expect.stringMatching(/^Tài khoản 5112: /)]);
        expect(outcome.blocked).toEqual([
          expect.stringContaining(`số hiệu 5118 trùng tài khoản riêng của ${group.hoanLong.name}`),
          expect.stringContaining(`số hiệu 215121 trùng tài khoản riêng của ${group.mindra.name}`),
        ]);
      }
      expect(await readChart()).toEqual(before);
      expect(await findSetupLines(app.prisma)).toEqual([]);
    });

    it('E49 a new account is no looser than 21512 as a user left it', async () => {
      const tightened = {
        requiresProject: true,
        manualControlLevel: EManualControlLevel.Blocked,
      };
      await app.prisma.account.updateMany({ where: { code: '21512' }, data: tightened });

      await command.apply(accountChartStep);

      expect(await byCode('215121')).toMatchObject(tightened);
      expect(await byCode('215122')).toMatchObject(tightened);
    });

    it('E16 adds nothing under 21512 out of use, and does the rest', async () => {
      await app.prisma.account.updateMany({
        where: { code: '21512' },
        data: { status: ECatalogStatus.Inactive },
      });

      const { status, changed, pending } = await command.apply(accountChartStep);

      expect(status).toBe('DONE');
      expect(changed).toHaveLength(6);
      expect(pending).toEqual([
        'Không thêm tài khoản 215121: tài khoản cấp trên 21512 đang Ngừng dùng',
        'Không thêm tài khoản 215122: tài khoản cấp trên 21512 đang Ngừng dùng',
      ]);
      const added = await app.prisma.account.findMany({ where: { code: { in: NEW_CODES } } });
      expect(added.map(({ code }) => code).sort()).toEqual(['5112', '5118']);
    });

    it('R13 gives up on 21512 held too long, writes nothing, and may be run again', async () => {
      const { id } = await byCode('21512');
      const before = await readChart();
      const letGo = await holdRows(app, (tx) => lockRow(tx, 'accounts', id));

      const refused = await command.apply(accountChartStep);
      await letGo();

      expect(refused.status).toBe('FAILED');
      expect(refused.error).toMatch(/^sổ đang bận/);
      expect(await readChart()).toEqual(before);
      expect(await findSetupLines(app.prisma)).toEqual([]);

      expect(await command.apply(accountChartStep)).toMatchObject({ status: 'DONE' });
      expect(await app.prisma.account.count({ where: { code: { in: NEW_CODES } } })).toBe(4);
    }, 30_000);
  });

  describe('bước 1b, with entries on 21512', () => {
    const AMOUNT = 30_000_000;
    let catalogues: IJournalCatalogues;
    let books: IJournalBooks;

    const post = async () =>
      journalApi(app.api, books.accountant).create({
        ...entryOf(books, [
          lineOf(await byCode('21512'), { debit: AMOUNT }),
          lineOf(
            books.accounts.payable,
            { credit: AMOUNT },
            { partnerId: books.partners.songHong.id },
          ),
        ]),
        post: true,
      });
    const debitOn = async (code: string): Promise<number> => {
      const { _sum } = await app.prisma.journalEntryLine.aggregate({
        where: { accountId: (await byCode(code)).id, journalEntry: { status: 'POSTED' } },
        _sum: { debit: true },
      });
      return Number(_sum.debit ?? 0);
    };
    /** Refused for 21512 itself: it has children now. */
    const expectNotPosted = (reply: IReply): void => {
      expect(JSON.stringify(reply.body)).toContain(EJournalIssueCode.LineAccountNotPostable);
      expect(JSON.stringify(reply.body)).toContain(EAccountPostingBlock.NotLeaf);
    };
    const NOTE =
      'Tài khoản 21512 đã có bút toán: số đã ghi ở lại 21512, bút toán mới phải chọn tài khoản con 215121, 215122';

    beforeAll(async () => {
      catalogues = await addJournalCatalogues(app);
    });

    beforeEach(async () => {
      await resetDatabase(app.prisma);
      books = await openJournalBooks(app, catalogues);
      runMigrations([SEED_MIGRATIONS.accounts]);
    });

    afterAll(async () => {
      await resetDatabase(app.prisma);
      await dropJournalCatalogues(app, catalogues);
    });

    it('E13 leaves them there, says so, and takes no new one', async () => {
      const posted = savedJournalEntrySchema.parse((await post()).data);
      expect(posted.postResult).toMatchObject({ posted: true });

      expect((await command.look(accountChartStep)).notes).toContain(NOTE);
      const { status, notes } = await command.apply(accountChartStep);

      expect([status, notes.includes(NOTE)]).toEqual(['DONE', true]);
      expect(await debitOn('21512')).toBe(AMOUNT);
      expect(await debitOn('215121')).toBe(0);
      expectNotPosted(await post());
      expect(await debitOn('21512')).toBe(AMOUNT);
    });

    const holdLog = (tx: Prisma.TransactionClient) =>
      tx.$queryRaw`SELECT "id" FROM "audit_log_head" FOR UPDATE`;

    it('E14 waits for a posting under way, and sees the entry it leaves', async () => {
      const [posted, applied] = await runInOrder(app, holdLog, post, () =>
        command.apply(accountChartStep),
      );

      expect(savedJournalEntrySchema.parse(posted.data).postResult).toMatchObject({ posted: true });
      expect(applied.status).toBe('DONE');
      expect(applied.notes).toContain(NOTE);
      expect(await debitOn('21512')).toBe(AMOUNT);
    });

    it('E14 lets no entry in on 21512 once it has the two children', async () => {
      const [applied, posted] = await runInOrder(
        app,
        holdLog,
        () => command.apply(accountChartStep),
        post,
      );

      expect(applied.status).toBe('DONE');
      expectNotPosted(posted);
      expect(await debitOn('21512')).toBe(0);
    });
  });
});
