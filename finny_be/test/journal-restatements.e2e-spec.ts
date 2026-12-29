import {
  EApiErrorCode,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EPermissionAction,
  IJournalEntryInput,
} from '@finny/shared';
import { Account, CompanyRole } from '@prisma/client';
import { toDateColumn } from '../src/database/date-column';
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
  registerClerk,
} from './support/journal-books';
import { amendedOf, correctionsApi } from './support/journal-corrections';
import {
  issuesRefusalSchema,
  postedJournalEntrySchema,
  savedJournalEntrySchema,
} from './support/journal-schemas';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;
const { RestatedYearNotIssued } = EJournalIssueCode;

const RENT_NOT_BOOKED = 'Sai sót trọng yếu năm 2027: thiếu chi phí thuê văn phòng';

/**
 * FIN-13 UC 4.4, step 6 and 6i: an entry that corrects a material error of a year through 4211 waits
 * for the statements of that year. How its description begins tells it from any other entry on 4211.
 */
describe('Journal entries: correcting a material error of a year (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let api: ReturnType<typeof journalApi>;
  let corrections: ReturnType<typeof correctionsApi>;
  /** 4211, of the years before, and 4212, of this one. */
  let profit: Record<'before' | 'current', Account>;

  const addProfit = (code: string) =>
    app.prisma.account.create({
      data: { code, name: `Tài khoản ${code}`, level: 1, type: 'EQUITY', balanceNature: 'BOTH' },
    });

  /** Nợ 4211 / Có 331 50.000.000, found in January 2028. */
  const correctionOf = (description: string): IJournalEntryInput =>
    entryOf(
      books,
      [
        lineOf(profit.before, { debit: 50_000_000 }),
        lineOf(
          books.accounts.payable,
          { credit: 50_000_000 },
          { partnerId: books.partners.songHong.id },
        ),
      ],
      { postingDate: '2028-01-10', documentDate: '2028-01-10', description },
    );

  const createDraft = async (body: IJournalEntryInput) => {
    const reply = await api.create(body);
    expect(reply.status).toBe(201);
    return savedJournalEntrySchema.parse(reply.data);
  };

  const postDraft = async (body: IJournalEntryInput) => {
    const { entry } = await createDraft(body);
    const reply = await api.post(entry.id, entry.version);
    expect(reply.status).toBe(200);
    return postedJournalEntrySchema.parse(reply.data).entry;
  };

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    const { id: fiscalYearId } = await app.prisma.fiscalYear.create({
      data: {
        companyId: books.company.id,
        year: 2028,
        startDate: toDateColumn('2028-01-01'),
        endDate: toDateColumn('2028-12-31'),
      },
    });
    await app.prisma.accountingPeriod.create({
      data: {
        companyId: books.company.id,
        fiscalYearId,
        number: 1,
        startDate: toDateColumn('2028-01-01'),
        endDate: toDateColumn('2028-01-31'),
      },
    });
    profit = { before: await addProfit('4211'), current: await addProfit('4212') };
    const clerk = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
      View,
      Create,
      Update,
      Delete,
      Post,
      AmendPosted,
    ]);
    api = journalApi(app.api, clerk);
    corrections = correctionsApi(app.api, clerk);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  it('is saved with a warning, and posted once the statements of the year are issued', async () => {
    const issue = { code: RestatedYearNotIssued, params: { fiscalYear: 2027 } };
    const { entry, issues } = await createDraft(correctionOf(RENT_NOT_BOOKED));
    expect(issues).toEqual([{ ...issue, severity: EJournalIssueSeverity.Warning }]);

    const refused = await api.post(entry.id, entry.version);
    expect(refused.status).toBe(422);
    expect(issuesRefusalSchema.parse(refused.body)).toMatchObject({
      code: EApiErrorCode.JournalEntryPostBlocked,
      details: [{ ...issue, severity: EJournalIssueSeverity.Error }],
    });

    await app.prisma.fiscalYear.update({
      where: { id: books.year.id },
      data: { fsIssuedOn: toDateColumn('2028-01-05') },
    });
    const posted = await api.post(entry.id, entry.version);
    expect(posted.status).toBe(200);
    expect(postedJournalEntrySchema.parse(posted.data).entry.status).toBe(
      EJournalEntryStatus.Posted,
    );
  });

  it('is not asked of the entry that moves 4212 to 4211, nor of a year before Finny', async () => {
    const amount = 120_000_000;
    const carried = await postDraft({
      ...correctionOf('Kết chuyển lãi năm 2027'),
      lines: [lineOf(profit.current, { debit: amount }), lineOf(profit.before, { credit: amount })],
    });
    expect(carried.status).toBe(EJournalEntryStatus.Posted);

    // The first year of the company in Finny is 2027: no one can fill in the date of 2026.
    const older = await postDraft(correctionOf('Sai sót trọng yếu năm 2026'));
    expect(older.status).toBe(EJournalEntryStatus.Posted);
  });

  it('refuses an amendment that makes one of an entry in the books', async () => {
    const entry = await postDraft(correctionOf('Điều chỉnh chi phí thuê văn phòng'));

    const reply = await corrections.amend(entry.id, {
      version: entry.version,
      reason: 'Sửa diễn giải',
      entry: amendedOf(entry, correctionOf(RENT_NOT_BOOKED).lines, {
        description: RENT_NOT_BOOKED,
      }),
    });

    expect(reply.status).toBe(422);
    expect(issuesRefusalSchema.parse(reply.body).details).toEqual([
      {
        code: RestatedYearNotIssued,
        severity: EJournalIssueSeverity.Error,
        params: { fiscalYear: 2027 },
      },
    ]);
  });
});
