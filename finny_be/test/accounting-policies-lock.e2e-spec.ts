import {
  EAccountingPolicyKey,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
  IAccountingPolicyYear,
} from '@finny/shared';
import { CompanyRole, Prisma } from '@prisma/client';
import { toDateColumn } from '../src/database/date-column';
import { allow, openSession } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  addJournalCatalogues,
  consultingLines,
  dropJournalCatalogues,
  entryOf,
  IJournalBooks,
  IJournalCatalogues,
  journalApi,
  openJournalBooks,
} from './support/journal-books';
import { savedJournalEntrySchema } from './support/journal-schemas';
import { holdRows, waitForBlocked } from './support/overlap';
import { mentionsSchema } from './support/schemas';

const IP = '203.0.113.161';
const { Fin02 } = EAuditModule;
const { View, ChangePolicy } = EPermissionAction;
const { ToolAllocationMaxMonths } = EAccountingPolicyKey;
const RACE_ROUNDS = 10;

/** FIN-02 QT-36 a, 5b: an applied year with an entry on the books keeps its choices. */
describe('Accounting policies and the entries of their year (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let ktt: { token: string; companyId: string };
  let regulationId: string;

  const read = async (fiscalYearId = books.year.id) =>
    (await app.api.get(`/accounting-policies/${fiscalYearId}`, ktt)).data as IAccountingPolicyYear;
  const apply = (fiscalYearId = books.year.id, body: object = {}): Promise<IReply> =>
    app.api.post(`/accounting-policies/${fiscalYearId}/apply`, { ...ktt, ip: IP, body });
  const choiceOf = async (fiscalYearId?: string) =>
    (await read(fiscalYearId)).choices.find(({ key }) => key === ToolAllocationMaxMonths);
  const valueOf = async (fiscalYearId?: string) => (await choiceOf(fiscalYearId))?.value;
  const versionOf = async (fiscalYearId?: string) => (await choiceOf(fiscalYearId))?.updatedAt;
  /** Made from the choice as it is now, unless a version read before is given. */
  const edit = async (
    value = '24',
    fiscalYearId = books.year.id,
    version?: string | null,
  ): Promise<IReply> =>
    app.api.patch(`/accounting-policies/${fiscalYearId}/${ToolAllocationMaxMonths}`, {
      ...ktt,
      ip: IP,
      body: {
        value,
        legalBasis: 'Quy chế riêng',
        regulationId,
        reason: 'Dùng không quá 2 năm',
        expectedUpdatedAt: version ?? (await versionOf(fiscalYearId)),
      },
    });
  const saveDraft = async () => {
    const reply = await journalApi(app.api, books.accountant).create(
      entryOf(books, consultingLines(books)),
    );
    return savedJournalEntrySchema.parse(reply.data).entry;
  };
  const post = async () => {
    const draft = await saveDraft();
    const reply = await journalApi(app.api, books.accountant).post(draft.id, draft.version);
    expect(reply.status).toBe(200);
  };
  const openYear = async (year: number) =>
    (
      await app.prisma.fiscalYear.create({
        data: {
          companyId: books.company.id,
          year,
          startDate: toDateColumn(`${year}-01-01`),
          endDate: toDateColumn(`${year}-12-31`),
        },
      })
    ).id;

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    await allow(app, CompanyRole.CHIEF_ACCOUNTANT, [
      [Fin02, View],
      [Fin02, ChangePolicy],
    ]);
    const { email } = await app.prisma.user.findUniqueOrThrow({
      where: { id: books.chiefAccountantId },
    });
    const session = await openSession(app, email, { ip: IP, companyId: books.company.id });
    ktt = { token: session.token, companyId: books.company.id };
    regulationId = (
      await app.prisma.accountingRegulation.create({
        data: {
          companyId: books.company.id,
          documentNo: '01/2027/QC-HL',
          issuedOn: toDateColumn('2026-12-01'),
          appliesFrom: toDateColumn('2027-01-01'),
          topic: 'OTHER',
          content: 'Phân bổ công cụ',
        },
      })
    ).id;
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  it('H30, E70, R41: a year with an entry still applies, then no choice of it changes', async () => {
    await post();
    expect((await read()).choices.some(({ isLocked }) => isLocked)).toBe(false);

    const applied = await apply();
    const refused = await edit();

    expect(applied.status).toBe(200);
    expect((applied.data as IAccountingPolicyYear).choices.every(({ isLocked }) => isLocked)).toBe(
      true,
    );
    expect(refused.status).toBe(409);
    expect(mentionsSchema.parse(refused.body)).toMatchObject({
      code: EApiErrorCode.PolicyYearLocked,
      mentions: ['2027', '2028'],
    });
    expect(await valueOf()).toBe('36');
  });

  it('E71, E72: a draft, or an entry of another year, locks nothing', async () => {
    await saveDraft();
    await apply();
    expect((await edit('24')).status).toBe(200);
    const next = await openYear(2028);
    await apply(next);
    await post();

    expect((await edit('30')).code).toBe(EApiErrorCode.PolicyYearLocked);
    expect((await edit('30', next)).status).toBe(200);
    expect(await valueOf(next)).toBe('30');
  });

  it('US-16 R08: a locked year is told before a choice saved since it was read', async () => {
    await apply();
    const version = await versionOf();
    expect((await edit('24')).status).toBe(200);
    await post();

    expect((await edit('30', books.year.id, version)).code).toBe(EApiErrorCode.PolicyYearLocked);
    expect(await valueOf()).toBe('24');
  });

  it('E71: an entry cancelled since leaves the year free', async () => {
    await apply();
    await post();
    await app.prisma.$executeRaw`ALTER TABLE "journal_entries" DISABLE TRIGGER USER`;
    await app.prisma.journalEntry.updateMany({
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        cancelledById: books.accountant.userId,
        cancelReason: 'Nhập trùng',
      },
    });
    await app.prisma.$executeRaw`ALTER TABLE "journal_entries" ENABLE TRIGGER USER`;

    expect((await edit()).status).toBe(200);
  });

  describe('E83: an entry being posted', () => {
    /** Every posting ends by writing the log: held here, it has done all the rest. */
    const holdPostings = (tx: Prisma.TransactionClient) =>
      tx.$queryRaw`SELECT "id" FROM "audit_log_head" FOR UPDATE`;

    it('is waited for, then seen', async () => {
      await apply();
      const draft = await saveDraft();
      const letGo = await holdRows(app, holdPostings);
      const posting = journalApi(app.api, books.accountant).post(draft.id, draft.version);
      await waitForBlocked(app, 1);
      const editing = edit();
      await waitForBlocked(app, 2);
      await letGo();

      expect((await posting).status).toBe(200);
      expect((await editing).code).toBe(EApiErrorCode.PolicyYearLocked);
      expect(await valueOf()).toBe('36');
    });

    it('and given up lets the choice change', async () => {
      await apply();
      const giveUp = await holdRows(
        app,
        (tx) =>
          tx.$queryRaw`SELECT "id" FROM "accounting_periods" WHERE "id" = ${books.january.id} FOR SHARE`,
      );
      const editing = edit();
      await waitForBlocked(app, 1);
      await giveUp();

      expect((await editing).status).toBe(200);
      expect(await valueOf()).toBe('24');
    });
  });

  it('E84: an edit and the first posting at once both end, and the entry always goes in', async () => {
    for (let round = 0; round < RACE_ROUNDS; round += 1) {
      await app.prisma.accountingPolicyChoice.deleteMany();
      await app.prisma.$executeRaw`ALTER TABLE "journal_entries" DISABLE TRIGGER USER`;
      await app.prisma
        .$executeRaw`UPDATE "journal_entries" SET "status" = 'CANCELLED', "cancelledAt" = now(), "cancelledById" = ${books.accountant.userId}, "cancelReason" = 'x' WHERE "status" = 'POSTED'`;
      await app.prisma.$executeRaw`ALTER TABLE "journal_entries" ENABLE TRIGGER USER`;
      await apply();
      const draft = await saveDraft();
      const version = await versionOf();
      const pause = new Promise((resolve) => {
        setTimeout(resolve, round * 5);
      });

      const [posted, edited] = await Promise.all([
        journalApi(app.api, books.accountant).post(draft.id, draft.version),
        pause.then(() => edit('24', books.year.id, version)),
      ]);

      expect(posted.status).toBe(200);
      expect([200, 409]).toContain(edited.status);
      expect(edited.status === 200 || edited.code === EApiErrorCode.PolicyYearLocked).toBe(true);
      expect(await valueOf()).toBe(edited.status === 200 ? '24' : '36');
      expect((await edit('30')).code).toBe(EApiErrorCode.PolicyYearLocked);
    }
  });

  it('R46: a period held too long answers LEDGER_BUSY, and the edit goes through afterwards', async () => {
    await apply();
    const letGo = await holdRows(
      app,
      (tx) =>
        tx.$queryRaw`SELECT "id" FROM "accounting_periods" WHERE "id" = ${books.february.id} FOR SHARE`,
    );

    const busy = await edit();
    await letGo();

    expect([busy.status, busy.code]).toEqual([409, EApiErrorCode.LedgerBusy]);
    expect(await valueOf()).toBe('36');
    expect((await edit()).status).toBe(200);
  });
});
