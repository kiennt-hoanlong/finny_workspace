import { EPeriodLockConditionCode } from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { ScheduledJobsService } from '../src/common/jobs/scheduled-jobs.service';
import { registerAt } from './support/actors';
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

const PERIOD_OVERDUE = 'CONTROL_PERIOD_LOCK_OVERDUE';
const FS_OVERDUE = 'CONTROL_FS_ISSUE_OVERDUE';

/** 08:15 on a Monday in Vietnam, as UTC. */
const mondayAt0815 = (day: string): Date => new Date(`${day}T01:15:00Z`);

/**
 * FIN-02 QT-86, QT-87 e: the weekly reminders run by the scheduled jobs on a set clock ("giờ giả").
 * The books of the company hold the year 2027 with its periods of January and February.
 */
describe('FIN-02 weekly reminders of periods and statements', () => {
  let app: ITestApp;
  let jobs: ScheduledJobsService;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let ceoId: string;

  const noticesOf = (kind: string) =>
    app.prisma.notificationOutbox.findMany({ where: { kind }, orderBy: { createdAt: 'asc' } });

  beforeAll(async () => {
    app = await startApp();
    jobs = app.get(ScheduledJobsService);
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    ceoId = (await registerAt(app, books.company, [CompanyRole.CEO])).user.id;
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  it('H31: on Monday 01/03/2027 the CEO is told January is 9 days overdue, with its draft', async () => {
    await journalApi(app.api, books.accountant).create(entryOf(books, consultingLines(books)));

    await jobs.runDueJobs(mondayAt0815('2027-03-01'));

    const notices = await noticesOf(PERIOD_OVERDUE);
    const january = notices.find(
      ({ payload }) => (payload as { period?: string }).period === '2027-01',
    );
    expect(january?.recipientUserIds).toEqual([ceoId]);
    expect(january?.payload).toMatchObject({
      overdueDays: 9,
      deadline: '2027-02-20',
      unmet: [EPeriodLockConditionCode.NoDraftEntries],
    });
  });

  it('H44: a legal entity with no chief accountant named is told so as the condition not met', async () => {
    await app.prisma.company.update({
      where: { id: books.company.id },
      data: { chiefAccountantId: null },
    });

    await jobs.runDueJobs(mondayAt0815('2027-03-01'));

    const [january] = await noticesOf(PERIOD_OVERDUE);
    expect(january?.recipientUserIds).toEqual([ceoId]);
    expect(january?.payload).toMatchObject({
      period: '2027-01',
      unmet: [EPeriodLockConditionCode.ChiefAccountantNamed],
    });
  });

  it('E12: nothing before the deadline; 2 days after it', async () => {
    await jobs.runDueJobs(mondayAt0815('2027-02-15'));
    const before = await noticesOf(PERIOD_OVERDUE);
    await jobs.runDueJobs(mondayAt0815('2027-02-22'));

    expect(before).toHaveLength(0);
    expect((await noticesOf(PERIOD_OVERDUE)).map(({ payload }) => payload)).toEqual([
      expect.objectContaining({ period: '2027-01', overdueDays: 2 }),
    ]);
  });

  it('E14: a run missed at 08:15 is made up once; two processes the same week tell once', async () => {
    const at1000 = new Date('2027-03-01T03:00:00Z');

    await Promise.all([jobs.runDueJobs(at1000), jobs.runDueJobs(at1000)]);
    await jobs.runDueJobs(new Date('2027-03-03T03:00:00Z'));

    const periods = (await noticesOf(PERIOD_OVERDUE)).map(
      ({ payload }) => (payload as { period?: string }).period,
    );
    expect(periods.sort()).toEqual(['2027-01']);
  });

  it('E17, H32: a catch-up period and year are never reminded; a later year past its days is', async () => {
    const catchUp = await app.prisma.fiscalYear.create({
      data: {
        companyId: books.company.id,
        year: 2026,
        startDate: new Date('2026-01-01T00:00:00Z'),
        endDate: new Date('2026-12-31T00:00:00Z'),
      },
    });
    await app.prisma.accountingPeriod.create({
      data: {
        companyId: books.company.id,
        fiscalYearId: catchUp.id,
        number: 12,
        startDate: new Date('2026-12-01T00:00:00Z'),
        endDate: new Date('2026-12-31T00:00:00Z'),
      },
    });

    await jobs.runDueJobs(mondayAt0815('2028-04-03'));

    const periods = (await noticesOf(PERIOD_OVERDUE)).map(
      ({ payload }) => (payload as { period?: string }).period,
    );
    expect(periods).not.toContain('2026-12');
    expect((await noticesOf(FS_OVERDUE)).map(({ payload }) => payload)).toEqual([
      expect.objectContaining({ year: 2027, days: 90, yearEndDate: '2027-12-31' }),
    ]);
  });

  it('E16: the year is not reminded on day 87 of the 90', async () => {
    await jobs.runDueJobs(mondayAt0815('2028-03-27'));

    expect(await noticesOf(FS_OVERDUE)).toHaveLength(0);
  });
});
