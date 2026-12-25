import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  EReportLineMethod,
  EReportSign,
  EReportTemplate,
  EReportTerm,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { toSeedReportLineAccounts } from '../src/modules/report-lines/report-line-seed.rules';
import { readNewSeedRows } from '../src/modules/seed-update/seed-files';
import { ISeedUpdateStep } from '../src/modules/seed-update/seed-update-step';
import { accountAttributesStep } from '../src/modules/seed-update/steps/account-attributes.step';
import { accountChartStep } from '../src/modules/seed-update/steps/account-chart.step';
import { reportLinesStep } from '../src/modules/seed-update/steps/report-lines.step';
import { openSession, setUpGroup } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { reportLineAccountSchema, reportLineSchema } from './support/catalog-schemas';
import { resetDatabase } from './support/database';
import { seedCatalogs } from './support/seed-catalogs';
import { findSetupLines, ISeedUpdateCommand, startSeedUpdate } from './support/seed-update';

const { B01, B02 } = EReportTemplate;
const { DebitBalance, DebitBalanceByObject, DebitTurnover } = EReportLineMethod;
const ROW_SELECT = {
  id: true,
  reportLine: { select: { template: true, code: true } },
  account: { select: { code: true } },
  method: true,
  contraAccount: { select: { code: true } },
  sign: true,
  term: true,
  isSeeded: true,
  updatedAt: true,
} satisfies Prisma.ReportLineAccountSelect;

/** US-13 bước 2: what `node dist/seed-update.js` does to the lines of the reports. */
describe('The seed update of the report lines (e2e)', () => {
  let app: ITestApp;
  let command: ISeedUpdateCommand;

  const lineOf = (template: EReportTemplate, code: string) =>
    app.prisma.reportLine.findUniqueOrThrow({ where: { template_code: { template, code } } });
  const readRows = () =>
    app.prisma.reportLineAccount.findMany({ select: ROW_SELECT, orderBy: { id: 'asc' } });
  const rowsOf = async (template: EReportTemplate, code: string, account: string) =>
    (await readRows()).filter(
      (row) =>
        row.reportLine.template === template &&
        row.reportLine.code === code &&
        row.account?.code === account,
    );
  const seededRow = async (template: EReportTemplate, code: string, account: string) => {
    const [row] = await rowsOf(template, code, account);
    if (!row) throw new Error(`${template} ${code} ${account} is not there`);
    return row;
  };
  /** A row a user adds on the screen. */
  const addRow = async (
    code: string,
    account: string,
    method: EReportLineMethod,
    term: EReportTerm,
  ) =>
    app.prisma.reportLineAccount.create({
      data: {
        reportLineId: (await lineOf(B01, code)).id,
        accountId: (await app.prisma.account.findFirstOrThrow({ where: { code: account } })).id,
        method,
        sign: EReportSign.Plus,
        term,
      },
    });
  /** The rows as the file writes them, whatever their order. */
  const readSeededRows = async () =>
    (await readRows())
      .filter(({ isSeeded }) => isSeeded)
      .map((row) =>
        JSON.stringify([
          row.reportLine.template,
          row.reportLine.code,
          row.account?.code ?? null,
          row.method,
          row.contraAccount?.code ?? null,
          row.sign,
          row.term,
        ]),
      )
      .sort();

  /** The lines of the statements outlive `resetDatabase`: 411 is put back as other files need it. */
  const putLineBack = () =>
    app.prisma.reportLine.update({
      where: { template_code: { template: B01, code: '411' } },
      data: { isTotal: true, formula: '411a + 411b' },
    });

  beforeAll(async () => {
    app = await startApp();
    command = await startSeedUpdate();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    seedCatalogs();
  });

  afterEach(async () => {
    await putLineBack();
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await command.close();
    await app.close();
  });

  it('H09 looks without writing, then leaves the 164 rows of the file', async () => {
    const before = await readRows();
    const looked = await command.look(reportLinesStep);

    expect(looked).toMatchObject({ status: 'DONE', kept: [], upToDate: [], missing: [] });
    expect(looked.changed).toHaveLength(22);
    expect(await readRows()).toEqual(before);
    expect((await lineOf(B01, '411')).isTotal).toBe(true);

    const applied = await command.apply(reportLinesStep);

    expect(applied.changed).toEqual(looked.changed);
    const seeded = await readSeededRows();
    expect(seeded).toHaveLength(164);
    expect(seeded).toEqual(
      toSeedReportLineAccounts(readNewSeedRows('nap-san-dong-gan-chi-tieu.csv'))
        .map((row) =>
          JSON.stringify([
            row.template,
            row.code,
            row.accountCode,
            row.method,
            row.contraAccountCode,
            row.sign,
            row.term,
          ]),
        )
        .sort(),
    );
    expect(await lineOf(B01, '411')).toMatchObject({ isTotal: false, formula: null });
    for (const code of ['411a', '411b']) {
      expect(await lineOf(B01, code)).toMatchObject({ parentId: (await lineOf(B01, '411')).id });
    }

    const lines = await findSetupLines(app.prisma);
    expect(lines).toHaveLength(22);
    expect(lines[0]).toMatchObject({
      action: EAuditAction.Update,
      objectType: EAuditObjectType.ReportLine,
      objectId: (await lineOf(B01, '411')).id,
      companyId: null,
      before: { template: B01, code: '411', isTotal: true, formula: '411a + 411b' },
      after: { template: B01, code: '411', isTotal: false, formula: null },
    });
    const moved = await seededRow(B01, '165', '2288');
    expect(lines.find(({ objectId }) => objectId === moved.id)).toMatchObject({
      action: EAuditAction.Update,
      objectType: EAuditObjectType.ReportLineAccount,
      before: { reportLineCode: '125' },
      after: { reportLineCode: '165' },
    });
    expect(lines.filter(({ action }) => action === EAuditAction.Create)).toHaveLength(9);
  });

  it('E28 changes nothing the second time', async () => {
    await command.apply(reportLinesStep);
    const before = await readRows();

    const again = await command.apply(reportLinesStep);

    expect(again).toMatchObject({ status: 'DONE', changed: [], kept: [], missing: [] });
    expect(again.upToDate).toHaveLength(22);
    expect(await readRows()).toEqual(before);
    expect(await findSetupLines(app.prisma)).toHaveLength(22);
  });

  it('E24, E25 keeps a row a user edited, and leaves one they made right', async () => {
    const receivable = await seededRow(B01, '131', '131');
    const bond = await seededRow(B01, '123', '1282');
    await app.prisma.reportLineAccount.update({
      where: { id: receivable.id },
      data: { method: DebitTurnover },
    });
    await app.prisma.reportLineAccount.update({
      where: { id: bond.id },
      data: { term: EReportTerm.Short },
    });
    const [edited, fixed] = [
      await seededRow(B01, '131', '131'),
      await seededRow(B01, '123', '1282'),
    ];

    const { changed, kept, upToDate } = await command.apply(reportLinesStep);

    expect(kept).toEqual([expect.stringMatching(/^Dòng gắn 131 ở chỉ tiêu 131 .*Phát sinh Nợ/)]);
    expect(upToDate).toEqual([expect.stringMatching(/^Dòng gắn 1282 ở chỉ tiêu 123 /)]);
    expect(changed).toHaveLength(20);
    expect(await seededRow(B01, '131', '131')).toEqual(edited);
    expect(await seededRow(B01, '123', '1282')).toEqual(fixed);
  });

  it('E52 changes nothing of a row whose account a user changed, and prints it', async () => {
    const row = await seededRow(B01, '125', '2288');
    const { id } = await app.prisma.account.findFirstOrThrow({ where: { code: '2281' } });
    await app.prisma.reportLineAccount.update({ where: { id: row.id }, data: { accountId: id } });
    const theirs = await seededRow(B01, '125', '2281');

    const { changed, kept, missing } = await command.apply(reportLinesStep);

    expect(kept).toEqual([expect.stringMatching(/^Dòng gắn 2288 .*đang có: tài khoản 2281, /)]);
    expect([changed.length, missing]).toEqual([21, []]);
    expect(await seededRow(B01, '125', '2281')).toEqual(theirs);
    expect(await rowsOf(B01, '165', '2288')).toEqual([]);
  });

  it('E26, E27 adds and moves no row beside one a user added, and prints them', async () => {
    const theirs = await addRow('215', '3388', DebitBalanceByObject, EReportTerm.Long);
    await addRow('163', '1383', DebitBalance, EReportTerm.None);

    const { changed, kept } = await command.apply(reportLinesStep);

    expect(kept).toHaveLength(2);
    expect(changed).toHaveLength(20);
    expect(await rowsOf(B01, '215', '3388')).toMatchObject([{ id: theirs.id, isSeeded: false }]);
    expect(await rowsOf(B01, '163', '1383')).toMatchObject([{ isSeeded: false }]);
    expect(await rowsOf(B01, '135', '1383')).toMatchObject([{ isSeeded: true }]);
  });

  it('E50 adds and changes the rows of an account out of use too (Open questions 8)', async () => {
    await app.prisma.account.updateMany({
      where: { code: { in: ['1282', '1121'] } },
      data: { status: 'INACTIVE' },
    });

    expect(await command.apply(reportLinesStep)).toMatchObject({ status: 'DONE', notes: [] });

    expect(await readSeededRows()).toHaveLength(164);
  });

  it('E29 gives line 24 of B02 six contra accounts, and leaves the one it had', async () => {
    const [before] = await rowsOf(B02, '24', '635');

    await command.apply(reportLinesStep);

    const rows = await rowsOf(B02, '24', '635');
    expect(rows.map(({ contraAccount }) => contraAccount?.code).sort()).toEqual(
      ['1111', '1121', '242', '335', '3388', '3411'].sort(),
    );
    expect(rows.find(({ contraAccount }) => contraAccount?.code === '335')).toEqual(before);
  });

  it('R12 undoes the line and the rows written before a failure, and does all of it after', async () => {
    const before = await readRows();
    const failing: ISeedUpdateStep = {
      ...reportLinesStep,
      plan: async (tx, run) => {
        const plan = await reportLinesStep.plan(tx, run);
        const changes = plan.changes.map((change, index) =>
          index === 6
            ? { ...change, write: () => Promise.reject(new Error('mất kết nối')) }
            : change,
        );
        return { ...plan, changes };
      },
    };

    expect(await command.apply(failing)).toMatchObject({ status: 'FAILED', error: 'mất kết nối' });

    expect(await readRows()).toEqual(before);
    expect(await lineOf(B01, '411')).toMatchObject({ isTotal: true, formula: '411a + 411b' });
    expect(await findSetupLines(app.prisma)).toEqual([]);

    expect((await command.apply(reportLinesStep)).changed).toHaveLength(22);
  });

  describe('on the screen, after the steps of the accounts', () => {
    let session: { token: string; companyId: string };

    beforeEach(async () => {
      const group = await setUpGroup(app);
      session = await openSession(app, group.people.chiefAccountant.email, {
        ip: '203.0.113.202',
        companyId: group.hoanLong.id,
      });
      for (const step of [accountAttributesStep, accountChartStep, reportLinesStep]) {
        expect(await command.apply(step)).toMatchObject({ status: 'DONE' });
      }
    });

    it('H10 411 takes rows, and 28 lines of B01, B02 have none', async () => {
      const readLines = async (template: EReportTemplate) =>
        z
          .array(reportLineSchema)
          .parse((await app.api.get(`/report-lines?template=${template}`, session)).data);
      const lines = [...(await readLines(B01)), ...(await readLines(B02))];

      expect(lines.find(({ code }) => code === '411')).toMatchObject({
        isTotal: false,
        isAssignable: true,
        accountCount: 1,
      });
      const empty = lines.filter(({ isTotal, accountCount }) => !isTotal && accountCount === 0);
      expect(empty).toHaveLength(28);
      expect(empty.map(({ code }) => code)).toContain('125');
      expect(empty.map(({ code }) => code)).not.toContain('165');
    });

    it('H11, E23 saves each of the 143 preloaded rows again, none refused by 5b or 5e', async () => {
      const rows = await app.prisma.reportLineAccount.findMany({
        where: { isSeeded: true, reportLine: { template: { in: [B01, B02] } } },
      });
      expect(rows).toHaveLength(143);

      const refused: unknown[] = [];
      for (const { id, reportLineId, updatedAt, ...row } of rows) {
        const reply = await app.api.patch(`/report-lines/${reportLineId}/accounts/${id}`, {
          ...session,
          body: {
            accountId: row.accountId,
            method: row.method,
            contraAccountId: row.contraAccountId,
            sign: row.sign,
            term: row.term,
            expectedUpdatedAt: updatedAt.toISOString(),
          },
        });
        if (reply.status !== 200) refused.push([row, reply.body]);
      }

      expect(refused).toEqual([]);
    }, 120_000);

    it('E45 a form opened before the update is refused, not saved over it', async () => {
      const { id } = await seededRow(B01, '131', '131');
      const row = await app.prisma.reportLineAccount.findUniqueOrThrow({ where: { id } });

      const reply = await app.api.patch(`/report-lines/${row.reportLineId}/accounts/${id}`, {
        ...session,
        body: {
          accountId: row.accountId,
          method: EReportLineMethod.DebitBalanceByPartner,
          contraAccountId: null,
          sign: row.sign,
          term: row.term,
          expectedUpdatedAt: row.createdAt.toISOString(),
        },
      });

      expect(reply.status).toBe(409);
      expect(reply.body).toMatchObject({ code: EApiErrorCode.ReportLineAccountChanged });
      const list = await app.api.get(`/report-lines/${row.reportLineId}/accounts`, session);
      expect(z.array(reportLineAccountSchema).parse(list.data)).toContainEqual(
        expect.objectContaining({ id, method: DebitBalanceByObject }),
      );
    });
  });
});
