import { calendarDateOf } from '../src/common/rules/calendar';
import { IGroup, openSession, setUpGroup } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { accountingOverviewSchema } from './support/schemas';

const IP = '203.0.113.130';

/** The first and the last day of the month `offset` months from the one of `today`. */
const monthAt = (today: string, offset: number): { startDate: Date; endDate: Date } => {
  const [year = 0, month = 0] = today.split('-').map(Number);
  return {
    startDate: new Date(Date.UTC(year, month - 1 + offset, 1)),
    endDate: new Date(Date.UTC(year, month + offset, 0)),
  };
};

const dayOf = (date: Date): string => date.toISOString().slice(0, 10);

describe('FIN-13 UC 4.7 bước 12: the "Kế toán" page', () => {
  let app: ITestApp;
  let group: IGroup;
  const today = calendarDateOf(new Date());

  const addPeriods = async (companyId: string, offsets: readonly number[], rest: object = {}) => {
    const year = await app.prisma.fiscalYear.upsert({
      where: { companyId_year: { companyId, year: 2026 } },
      update: {},
      create: {
        companyId,
        year: 2026,
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-12-31'),
      },
    });
    const taken = await app.prisma.accountingPeriod.count({ where: { fiscalYearId: year.id } });
    const periods = [];
    for (const [index, offset] of offsets.entries()) {
      periods.push(
        await app.prisma.accountingPeriod.create({
          data: {
            companyId,
            fiscalYearId: year.id,
            number: taken + index + 1,
            ...monthAt(today, offset),
            ...rest,
          },
        }),
      );
    }
    return periods;
  };

  const read = async (email: string, companyId?: string) => {
    const session = await openSession(app, email, { ip: IP, companyId });
    return app.api.get('/accounting/overview', { token: session.token });
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
  });

  afterAll(() => app.close());

  it('gives the periods of the working company from its first one on Finny, newest first', async () => {
    const { mindra, hoanLong, people } = group;
    await app.prisma.company.update({
      where: { id: mindra.id },
      data: { firstPeriodStart: new Date('2025-07-01') },
    });
    await addPeriods(mindra.id, [-2], { isPreLocked: true, status: 'LOCKED' });
    const [previous] = await addPeriods(mindra.id, [-1], { status: 'LOCKED' });
    const [current, next] = await addPeriods(mindra.id, [0, 1]);
    await addPeriods(hoanLong.id, [0]);

    const reply = await read(people.chiefAccountant.email, mindra.id);

    expect(reply.status).toBe(200);
    const overview = accountingOverviewSchema.parse(reply.data);
    expect(overview.periods).toEqual(
      [next, current, previous].map((period) => ({
        id: period?.id,
        fiscalYear: 2026,
        startDate: dayOf(period?.startDate ?? new Date(0)),
        endDate: dayOf(period?.endDate ?? new Date(0)),
        isLocked: period?.id === previous?.id,
      })),
    );
    expect(overview.currentPeriodId).toBe(current?.id);
    expect(overview.catchUp).toEqual({ from: '2025-07-01', to: '2026-12-31' });
  });

  it('answers a company without periods, with every count at 0', async () => {
    const reply = await read(group.people.directorMindra.email, group.mindra.id);

    expect(accountingOverviewSchema.parse(reply.data)).toEqual({
      periods: [],
      currentPeriodId: null,
      draftCount: 0,
      reconciliation: { lastRun: null, openDiscrepancyCount: 0 },
      catchUp: null,
      payrollImportCount: 0,
      entryImportCount: 0,
    });
  });

  it('refuses whoever has no View on FIN-13 at the working company', async () => {
    const reply = await read(group.people.hrHead.email);

    expect(reply.status).toBe(403);
  });

  it('refuses whoever holds the administrator role (mục 2.1)', async () => {
    const reply = await read(group.people.administrator.email);

    expect(reply.status).toBe(403);
  });
});
