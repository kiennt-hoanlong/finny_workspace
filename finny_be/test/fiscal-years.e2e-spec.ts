import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyStatus,
  ELockStatus,
  EPermissionAction,
  UPLOAD_FILE_MAX_BYTES,
} from '@finny/shared';
import {
  AccountingPolicyKey,
  CompanyRole,
  OutboxStatus,
  PeriodLockAction,
  Prisma,
} from '@prisma/client';
import { addDays, calendarDateOf } from '../src/common/rules/calendar';
import { RetentionJobService } from '../src/modules/scheduler/retention-job.service';
import {
  allow,
  IGroup,
  ISession,
  openSession,
  PASSWORD,
  registerAt,
  setUpGroup,
  waitFor,
} from './support/actors';
import { IReply, uploadFile } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { UNREAL_DAYS } from './support/days';
import { BLANK_PDF, composePdf } from './support/documents';
import { holdRows, runInOrder, waitForBlocked } from './support/overlap';
import { runDetailSchema, runPageSchema } from './support/reconciliation';
import {
  accountingPeriodSchema,
  fiscalYearDefaultsSchema,
  uploadedFileSchema,
  fiscalYearSchema,
  mentionsSchema,
} from './support/schemas';

const IP = '203.0.113.130';
const NOTICE_KIND = 'CONTROL_FS_ISSUED_ON_FILLED';
const { Fin02 } = EAuditModule;
const { View, Create, Update } = EPermissionAction;

const day = (date: string): Date => new Date(`${date}T00:00:00Z`);
const calendarYear = (year: number) => ({
  year,
  startDate: `${year}-01-01`,
  endDate: `${year}-12-31`,
});

describe('FIN-02 UC 4.3: fiscal years and periods', () => {
  let app: ITestApp;
  let group: IGroup;
  /** Kế toán trưởng working in Hoàn Long: every FIN-02 cell and the role of QT-14.1 a. */
  let ktt: ISession;
  /** A second chief accountant session, for requests sent together. */
  let ktt2: ISession;
  /** Kế toán trưởng working in Mindra. */
  let kttMd: ISession;

  const open = (session: ISession, body: object): Promise<IReply> =>
    app.api.post('/fiscal-years', { ...session, ip: IP, body });
  const opened = async (session: ISession, body: object) => {
    const reply = await open(session, body);
    if (reply.status !== 201) {
      throw new Error(`opening a year answered ${reply.status}: ${JSON.stringify(reply.body)}`);
    }
    return fiscalYearSchema.parse(reply.data);
  };
  const edit = (session: ISession, id: string, body: object): Promise<IReply> =>
    app.api.patch(`/fiscal-years/${id}`, { ...session, ip: IP, body });
  const remove = (session: ISession, id: string, expectedUpdatedAt: string): Promise<IReply> =>
    app.api.delete(
      `/fiscal-years/${id}?expectedUpdatedAt=${encodeURIComponent(expectedUpdatedAt)}`,
      { ...session, ip: IP },
    );
  const list = async (session: ISession, query = '') => {
    const reply = await app.api.get(`/fiscal-years${query}`, { token: session.token });
    return fiscalYearSchema.array().parse(reply.data);
  };
  const periodsOf = async (session: ISession, id: string) => {
    const reply = await app.api.get(`/fiscal-years/${id}/periods`, { token: session.token });
    return accountingPeriodSchema.array().parse(reply.data);
  };
  const upload = (session: ISession, fileName: string, bytes: Buffer): Promise<IReply> =>
    uploadFile(app.baseUrl, session, '/fiscal-years/attachments/upload', fileName, bytes);
  const uploaded = async (session: ISession, fileName: string, bytes: Buffer) => ({
    id: uploadedFileSchema.parse((await upload(session, fileName, bytes)).data).storedFileId,
  });
  /** The answer to a download of the tax notice; the body is a file, not JSON. */
  const downloadStatus = async (session: ISession, id: string): Promise<number> => {
    const response = await fetch(`${app.baseUrl}/fiscal-years/${id}/files/tax-notice`, {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    await response.arrayBuffer();
    return response.status;
  };
  const mentionsOf = (reply: IReply) => mentionsSchema.parse(reply.body).mentions;
  const lines = (action: EAuditAction) =>
    app.prisma.auditLog.findMany({
      where: { action, objectType: EAuditObjectType.FiscalYear },
    });
  const firstPeriodMoves = () =>
    app.prisma.auditLog.findMany({
      where: { action: EAuditAction.Update, objectType: EAuditObjectType.Company, module: Fin02 },
      select: { before: true, after: true },
    });
  const rejections = () =>
    app.prisma.auditLog.count({ where: { action: EAuditAction.Rejected, module: Fin02 } });
  const firstPeriodOf = async (companyId: string) =>
    (await app.prisma.company.findUniqueOrThrow({ where: { id: companyId } })).firstPeriodStart;
  const noticeRecipients = async () =>
    (
      await app.prisma.notificationOutbox.findMany({
        where: { kind: NOTICE_KIND },
        select: { recipientUserIds: true },
      })
    ).flatMap((row) => row.recipientUserIds);

  /** A period with one line of lock history, written straight: locking belongs to a later story. */
  const lockOnce = async (fiscalYearId: string, number: number): Promise<void> => {
    const period = await app.prisma.accountingPeriod.findFirstOrThrow({
      where: { fiscalYearId, number },
    });
    await app.prisma.periodLockEvent.create({
      data: { periodId: period.id, action: PeriodLockAction.LOCK, actorId: ktt.userId },
    });
  };

  /** Someone at Hoàn Long whose only FIN-02 cells are View and `cells`. */
  const registerWith = async (
    role: CompanyRole,
    cells: readonly EPermissionAction[],
  ): Promise<ISession> => {
    await app.prisma.rolePermission.deleteMany({
      where: { role, permissionCode: { startsWith: `${Fin02}.` } },
    });
    await allow(
      app,
      role,
      [View, ...cells].map((action): [EAuditModule, EPermissionAction] => [Fin02, action]),
    );
    const actor = await registerAt(app, group.hoanLong, [role]);
    return { token: actor.accessToken, companyId: actor.companyId, userId: actor.user.id };
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    const { chiefAccountant } = group.people;
    ktt = await openSession(app, chiefAccountant.email, { ip: IP, companyId: group.hoanLong.id });
    ktt2 = await openSession(app, chiefAccountant.email, { ip: IP, companyId: group.hoanLong.id });
    kttMd = await openSession(app, chiefAccountant.email, { ip: IP, companyId: group.mindra.id });
  });

  afterEach(() =>
    waitFor(
      async () =>
        (await app.prisma.notificationOutbox.count({ where: { status: OutboxStatus.PENDING } })) ===
        0,
    ),
  );

  afterAll(() => app.close());

  describe('a day that does not exist (US-02 R57, R58)', () => {
    const FIELDS = ['startDate', 'endDate', 'taxNoticeDate', 'fsIssuedOn'];

    it('opens no year with one, nor without its two dates', async () => {
      const wrong = FIELDS.flatMap((field) => UNREAL_DAYS.map((day) => ({ [field]: day })));
      const empty = ['startDate', 'endDate'].flatMap((field) => [
        { [field]: null },
        { [field]: '' },
      ]);
      for (const over of [...wrong, ...empty, { taxNoticeDate: '' }, { fsIssuedOn: '' }]) {
        const reply = await open(ktt, { ...calendarYear(2025), ...over });
        expect([over, reply.status]).toEqual([over, 400]);
      }
      expect(await list(ktt)).toEqual([]);
    });

    it('leaves the saved dates as they were, which only an empty one clears', async () => {
      const year = await opened(ktt, { ...calendarYear(2025), taxNoticeDate: '2025-07-15' });
      const wrong = FIELDS.flatMap((field) => UNREAL_DAYS.map((day) => ({ [field]: day })));
      for (const over of [...wrong, { startDate: '' }, { endDate: '' }]) {
        const reply = await edit(ktt, year.id, { expectedUpdatedAt: year.updatedAt, ...over });
        expect([over, reply.status]).toEqual([over, 400]);
      }
      expect(await list(ktt)).toEqual([year]);

      const cleared = await edit(ktt, year.id, {
        expectedUpdatedAt: year.updatedAt,
        taxNoticeDate: null,
      });
      expect(fiscalYearSchema.parse(cleared.data).taxNoticeDate).toBeNull();
    });
  });

  describe('opening a year (luồng chính)', () => {
    it('H01, H02 the form opens with the current year; the first year locks the periods before the first one', async () => {
      const defaults = fiscalYearDefaultsSchema.parse(
        (await app.api.get('/fiscal-years/defaults', { token: ktt.token })).data,
      );
      const today = calendarDateOf(new Date());

      const year = await opened(ktt, { ...calendarYear(2025), firstPeriodStart: '2025-07-01' });
      const periods = await periodsOf(ktt, year.id);

      expect(defaults).toEqual({
        isFirstYear: true,
        year: Number(today.slice(0, 4)),
        startDate: `${today.slice(0, 4)}-01-01`,
        endDate: `${today.slice(0, 4)}-12-31`,
        canChooseFirstPeriod: true,
      });
      expect(year).toMatchObject({
        year: 2025,
        status: ELockStatus.Open,
        periodCount: 12,
        lockedPeriodCount: 6,
        isFirstYear: true,
        firstPeriodStart: '2025-07-01',
        areDatesLocked: false,
      });
      expect(
        periods.map(({ number, status, isPreLocked, lockedByName }) => [
          number,
          status,
          isPreLocked,
          lockedByName,
        ]),
      ).toEqual([
        ...[1, 2, 3, 4, 5, 6].map((number) => [number, ELockStatus.Locked, true, null]),
        ...[7, 8, 9, 10, 11, 12].map((number) => [number, ELockStatus.Open, false, null]),
      ]);
      expect(await firstPeriodOf(group.hoanLong.id)).toEqual(day('2025-07-01'));
      expect(await lines(EAuditAction.Create)).toHaveLength(1);
    });

    it('H03, H04 the next year follows the last one; the list is newest first and filters by status', async () => {
      await opened(ktt, calendarYear(2025));
      const defaults = fiscalYearDefaultsSchema.parse(
        (await app.api.get('/fiscal-years/defaults', { token: ktt.token })).data,
      );
      const next = await opened(ktt, calendarYear(2026));
      await app.prisma.fiscalYear.update({
        where: { id: next.id },
        data: { status: ELockStatus.Locked },
      });
      const periods = await periodsOf(ktt, next.id);

      expect(defaults).toMatchObject({ isFirstYear: false, ...calendarYear(2026) });
      expect(next).toMatchObject({ isFirstYear: false, firstPeriodStart: null, periodCount: 12 });
      expect(periods[0]).toMatchObject({ startDate: '2026-01-01', endDate: '2026-01-31' });
      expect(periods[11]).toMatchObject({ startDate: '2026-12-01', endDate: '2026-12-31' });
      expect((await list(ktt)).map(({ year }) => year)).toEqual([2026, 2025]);
      expect((await list(ktt, '?status=LOCKED')).map(({ year }) => year)).toEqual([2026]);
      expect((await list(ktt, '?status=OPEN')).map(({ year }) => year)).toEqual([2025]);
      expect(await list(kttMd)).toEqual([]);
    });

    it('H06, H14, E10 an unusual first year is saved only once confirmed', async () => {
      const almostFifteen = { year: 2027, startDate: '2026-10-15', endDate: '2027-12-31' };

      const asked = await open(kttMd, almostFifteen);
      const year = await opened(kttMd, { ...almostFifteen, isUnusualFirstYearConfirmed: true });

      expect(asked.code).toBe(EApiErrorCode.FirstFiscalYearConfirmationRequired);
      expect(year.periodCount).toBe(15);

      const midMonth = await opened(ktt, {
        year: 2028,
        startDate: '2027-11-15',
        endDate: '2028-12-31',
        isUnusualFirstYearConfirmed: true,
      });
      const periods = await periodsOf(ktt, midMonth.id);

      expect(periods).toHaveLength(14);
      expect(periods[0]).toMatchObject({ startDate: '2027-11-15', endDate: '2027-11-30' });
    });

    it('R01 to R04, R06 refuse a year in the order of the flow chart, with what the message quotes', async () => {
      await opened(ktt, calendarYear(2025));
      await opened(ktt, calendarYear(2026));

      const taken = await open(ktt, calendarYear(2026));
      const notContiguous = await open(ktt, { ...calendarYear(2027), startDate: '2027-01-02' });
      const beforeFirst = await open(ktt, calendarYear(2024));
      const mismatch = await open(ktt, {
        year: 2027,
        startDate: '2027-01-01',
        endDate: '2028-12-31',
      });
      const notTwelve = await open(ktt, { ...calendarYear(2027), endDate: '2027-11-30' });

      expect([
        taken.code,
        notContiguous.code,
        beforeFirst.code,
        mismatch.code,
        notTwelve.code,
      ]).toEqual([
        EApiErrorCode.FiscalYearTaken,
        EApiErrorCode.FiscalYearStartNotContiguous,
        EApiErrorCode.FiscalYearBeforeFirst,
        EApiErrorCode.FiscalYearEndMismatch,
        EApiErrorCode.FiscalYearNotTwelveMonths,
      ]);
      expect(mentionsOf(taken)).toEqual([group.hoanLong.name, '2026']);
      expect(mentionsOf(notContiguous)).toEqual(['2027-01-01', '2026']);
      expect(mentionsOf(beforeFirst)).toEqual([group.hoanLong.name, '2025', '2024']);
      expect(mentionsOf(mismatch)).toEqual(['2027', '2028-12-31']);
      expect(mentionsOf(notTwelve)).toEqual(['2027-12-31']);
      expect(await app.prisma.fiscalYear.count()).toBe(2);
      expect(await lines(EAuditAction.Create)).toHaveLength(2);
    });

    it('E43 tells every field that is wrong at once, the first one on top', async () => {
      await opened(ktt, calendarYear(2027));

      const reply = await open(ktt, {
        year: 2030,
        startDate: '2028-04-01',
        endDate: '2029-03-31',
      });

      expect(reply.status).toBe(409);
      expect(reply.code).toBe(EApiErrorCode.FiscalYearEndMismatch);
      expect(mentionsOf(reply)).toEqual(['2030', '2029-03-31']);
      expect(reply.body).toMatchObject({
        fieldErrors: [
          {
            field: 'year',
            code: EApiErrorCode.FiscalYearEndMismatch,
            mentions: ['2030', '2029-03-31'],
          },
          {
            field: 'startDate',
            code: EApiErrorCode.FiscalYearStartNotContiguous,
            mentions: ['2028-01-01', '2027'],
          },
        ],
      });
    });

    it('US-02 E43 tells the dates, the first period and the issue date at once, nothing written', async () => {
      const reply = await open(ktt, {
        year: 2025,
        startDate: '2025-01-01',
        endDate: '2025-08-31',
        firstPeriodStart: '2025-07-15',
        fsIssuedOn: addDays(calendarDateOf(new Date()), 1),
      });

      expect(reply.status).toBe(409);
      expect(reply.code).toBe(EApiErrorCode.FirstFiscalYearEndNotQuarter);
      expect(reply.body).toMatchObject({
        fieldErrors: [
          { field: 'endDate', code: EApiErrorCode.FirstFiscalYearEndNotQuarter },
          { field: 'firstPeriodStart', code: EApiErrorCode.FirstPeriodOutsideYear },
          { field: 'fsIssuedOn', code: EApiErrorCode.FsIssuedOnInvalid },
        ],
      });
      expect(await app.prisma.fiscalYear.count()).toBe(0);
      expect(await app.prisma.accountingPeriod.count()).toBe(0);
      expect(await lines(EAuditAction.Create)).toHaveLength(0);
    });

    it('US-02 R59 tells a wrong end and an issue date taken off at once, the year as it was', async () => {
      const year = await opened(ktt, { ...calendarYear(2025), fsIssuedOn: '2026-02-01' });

      const reply = await edit(ktt, year.id, {
        expectedUpdatedAt: year.updatedAt,
        endDate: '2025-08-31',
        fsIssuedOn: null,
      });

      expect(reply.status).toBe(409);
      expect(reply.body).toMatchObject({
        fieldErrors: [
          { field: 'endDate', code: EApiErrorCode.FirstFiscalYearEndNotQuarter },
          { field: 'fsIssuedOn', code: EApiErrorCode.FsIssuedOnCannotClear },
        ],
      });
      const kept = await app.prisma.fiscalYear.findUniqueOrThrow({ where: { id: year.id } });
      expect(kept).toMatchObject({ endDate: day('2025-12-31'), fsIssuedOn: day('2026-02-01') });
      expect(await lines(EAuditAction.Update)).toHaveLength(0);
    });

    it('R05 (5e) a later year that does not start on the first day of a quarter is refused', async () => {
      await app.prisma.fiscalYear.create({
        data: {
          companyId: group.mindra.id,
          year: 2027,
          startDate: day('2026-05-16'),
          endDate: day('2027-05-15'),
        },
      });

      const reply = await open(kttMd, {
        year: 2028,
        startDate: '2027-05-16',
        endDate: '2028-05-15',
      });

      expect(reply.code).toBe(EApiErrorCode.FiscalYearStartNotQuarter);
      expect(await app.prisma.fiscalYear.count()).toBe(1);
    });

    it('R07, R08, R09, R13 refuse a first year too long, too short, not ending a quarter, ending before it starts', async () => {
      const tooLong = await open(kttMd, {
        year: 2028,
        startDate: '2027-01-01',
        endDate: '2028-03-31',
      });
      const tooShort = await open(kttMd, {
        year: 2027,
        startDate: '2027-10-04',
        endDate: '2027-12-31',
      });
      const notQuarter = await open(kttMd, { ...calendarYear(2027), endDate: '2027-11-30' });
      const backwards = await open(kttMd, { ...calendarYear(2026), startDate: '2026-12-31' });

      expect([tooLong.code, tooShort.code, notQuarter.code, backwards.code]).toEqual([
        EApiErrorCode.FirstFiscalYearTooLong,
        EApiErrorCode.FirstFiscalYearTooShort,
        EApiErrorCode.FirstFiscalYearEndNotQuarter,
        EApiErrorCode.FiscalYearEndNotAfterStart,
      ]);
      expect(mentionsOf(tooShort)).toEqual(['2028-12-31']);
      expect(mentionsOf(notQuarter)).toEqual(['2027-12-31']);
      expect(await app.prisma.fiscalYear.count()).toBe(0);
    });

    it('E03 two requests for the same year: one is saved, the other meets 5a', async () => {
      await opened(ktt, calendarYear(2025));

      const replies = await Promise.all([
        open(ktt, calendarYear(2026)),
        open(ktt2, calendarYear(2026)),
      ]);

      expect(replies.map(({ status }) => status).sort()).toEqual([201, 409]);
      expect(replies.map(({ code }) => code).filter((code) => code !== undefined)).toEqual([
        EApiErrorCode.FiscalYearTaken,
      ]);
      expect(await app.prisma.fiscalYear.count({ where: { year: 2026 } })).toBe(1);
      expect(
        await app.prisma.accountingPeriod.count({ where: { fiscalYear: { year: 2026 } } }),
      ).toBe(12);
    });

    it('E04 deleting the last year while the next one is opened: the years left always follow one another', async () => {
      await opened(ktt, calendarYear(2025));
      const last = await opened(ktt, calendarYear(2026));

      const [removed, added] = await Promise.all([
        remove(ktt, last.id, last.updatedAt),
        open(ktt2, calendarYear(2027)),
      ]);

      const years = (await list(ktt)).map(({ year }) => year);
      if (removed.status === 204) {
        expect(added.code).toBe(EApiErrorCode.FiscalYearStartNotContiguous);
        expect(years).toEqual([2025]);
      } else {
        expect(removed.code).toBe(EApiErrorCode.FiscalYearBetweenYears);
        expect(added.status).toBe(201);
        expect(years).toEqual([2027, 2026, 2025]);
      }
    });
  });

  describe('the first period kept on Finny (QT-14.1)', () => {
    it('H13, R29 only the chief accountant chooses another period than the first', async () => {
      const kt = await registerWith(CompanyRole.ACCOUNTANT, [Create, Update]);
      const defaults = fiscalYearDefaultsSchema.parse(
        (await app.api.get('/fiscal-years/defaults', { token: kt.token })).data,
      );

      const refused = await open(kt, { ...calendarYear(2025), firstPeriodStart: '2025-07-01' });
      const outside = await open(ktt, { ...calendarYear(2025), firstPeriodStart: '2025-07-15' });
      const year = await opened(kt, calendarYear(2025));

      expect(defaults.canChooseFirstPeriod).toBe(false);
      expect(refused.status).toBe(403);
      expect(refused.code).toBe(EApiErrorCode.FirstPeriodChiefAccountantOnly);
      expect(outside.code).toBe(EApiErrorCode.FirstPeriodOutsideYear);
      expect(year).toMatchObject({ firstPeriodStart: '2025-01-01', lockedPeriodCount: 0 });
    });
  });

  describe('the first period on an edit (QT-14.1 a, Bảng 4.3 row 11)', () => {
    it('C3 without the role the saved period is not moved, not even back to the first; new dates put it there', async () => {
      const kt = await registerWith(CompanyRole.ACCOUNTANT, [Create, Update]);
      const year = await opened(ktt, { ...calendarYear(2025), firstPeriodStart: '2025-07-01' });
      const body = { expectedUpdatedAt: year.updatedAt };

      const backToFirst = await edit(kt, year.id, { ...body, firstPeriodStart: '2025-01-01' });
      const untouched = await firstPeriodOf(group.hoanLong.id);
      const sameValue = await edit(kt, year.id, {
        ...body,
        firstPeriodStart: '2025-07-01',
        taxNoticeNo: '12/TB-HL',
      });
      const kept = await firstPeriodOf(group.hoanLong.id);
      const moved = await edit(kt, year.id, {
        expectedUpdatedAt: fiscalYearSchema.parse(sameValue.data).updatedAt,
        ...calendarYear(2026),
      });

      expect(backToFirst.status).toBe(403);
      expect(backToFirst.code).toBe(EApiErrorCode.FirstPeriodChiefAccountantOnly);
      expect(untouched).toEqual(day('2025-07-01'));
      expect(sameValue.status).toBe(200);
      expect(kept).toEqual(day('2025-07-01'));
      expect(fiscalYearSchema.parse(moved.data)).toMatchObject({
        year: 2026,
        firstPeriodStart: '2026-01-01',
        lockedPeriodCount: 0,
      });
    });
  });

  describe('editing a year (luồng sửa 1, 2)', () => {
    it('H07 a new first period makes the periods of the first year anew and is logged with both values', async () => {
      const year = await opened(ktt, { ...calendarYear(2025), firstPeriodStart: '2025-07-01' });

      const reply = await edit(ktt, year.id, {
        expectedUpdatedAt: year.updatedAt,
        firstPeriodStart: '2025-04-01',
        taxNoticeNo: '12/TB-HL',
      });

      expect(reply.status).toBe(200);
      expect(fiscalYearSchema.parse(reply.data)).toMatchObject({
        firstPeriodStart: '2025-04-01',
        lockedPeriodCount: 3,
        taxNoticeNo: '12/TB-HL',
      });
      expect(await firstPeriodOf(group.hoanLong.id)).toEqual(day('2025-04-01'));
      const [line] = await lines(EAuditAction.Update);
      expect(line?.before).toMatchObject({ firstPeriodStart: '2025-07-01', taxNoticeNo: null });
      expect(line?.after).toMatchObject({ firstPeriodStart: '2025-04-01' });
    });

    it('H08 a new year moves every period and puts the first period back to the first of the year', async () => {
      const year = await opened(kttMd, { ...calendarYear(2027), firstPeriodStart: '2027-07-01' });

      const reply = await edit(kttMd, year.id, {
        expectedUpdatedAt: year.updatedAt,
        ...calendarYear(2028),
      });
      const periods = await periodsOf(kttMd, year.id);

      expect(fiscalYearSchema.parse(reply.data)).toMatchObject({
        year: 2028,
        firstPeriodStart: '2028-01-01',
        lockedPeriodCount: 0,
      });
      expect(periods.map(({ startDate }) => startDate.slice(0, 4))).toEqual(
        Array.from({ length: 12 }, () => '2028'),
      );
    });

    it('R14, R15 a year that no longer meets the next or the previous one is refused', async () => {
      const first = await opened(ktt, calendarYear(2025));
      const second = await opened(ktt, calendarYear(2026));

      const gapWithNext = await edit(ktt, first.id, {
        expectedUpdatedAt: first.updatedAt,
        endDate: '2025-09-30',
      });
      const gapWithPrevious = await edit(ktt, second.id, {
        expectedUpdatedAt: second.updatedAt,
        startDate: '2026-04-01',
      });

      expect(gapWithNext.code).toBe(EApiErrorCode.FiscalYearGapWithNext);
      expect(mentionsOf(gapWithNext)).toEqual(['2025', '2026']);
      expect(gapWithPrevious.code).toBe(EApiErrorCode.FiscalYearGapWithPrevious);
      expect(mentionsOf(gapWithPrevious)).toEqual(['2026', '2025']);
      expect(await app.prisma.accountingPeriod.count()).toBe(24);
    });

    it('H15, R30 a period locked once locks the year, its dates and the first period, not the tax notice', async () => {
      const year = await opened(ktt, { ...calendarYear(2025), firstPeriodStart: '2025-07-01' });
      await lockOnce(year.id, 7);
      const [locked] = await list(ktt);
      const expectedUpdatedAt = year.updatedAt;

      const newEnd = await edit(ktt, year.id, {
        expectedUpdatedAt,
        year: 2026,
        endDate: '2026-03-31',
        isUnusualFirstYearConfirmed: true,
      });
      const newFirstPeriod = await edit(ktt, year.id, {
        expectedUpdatedAt,
        firstPeriodStart: '2025-04-01',
      });
      const newNotice = await edit(ktt, year.id, { expectedUpdatedAt, taxNoticeNo: '12/TB-HL' });

      expect(locked).toMatchObject({ areDatesLocked: true, isFirstPeriodLocked: true });
      expect(newEnd.code).toBe(EApiErrorCode.FiscalYearFieldLocked);
      expect(newFirstPeriod.code).toBe(EApiErrorCode.FiscalYearFieldLocked);
      expect(newNotice.status).toBe(200);
      expect(await firstPeriodOf(group.hoanLong.id)).toEqual(day('2025-07-01'));
      expect(await app.prisma.periodLockEvent.count()).toBe(1);
    });

    it('E13 a year someone else saved or deleted since the form read it is not overwritten', async () => {
      const year = await opened(ktt, calendarYear(2025));
      const body = { expectedUpdatedAt: year.updatedAt, taxNoticeNo: '12/TB-HL' };

      const [first, second] = await Promise.all([
        edit(ktt, year.id, body),
        edit(ktt2, year.id, { ...body, taxNoticeNo: '13/TB-HL' }),
      ]);
      const saved = [first, second].find(({ status }) => status === 200);
      const lost = [first, second].find(({ status }) => status !== 200);
      const fresh = fiscalYearSchema.parse(saved?.data);
      await remove(ktt, year.id, fresh.updatedAt);
      const afterDelete = await edit(ktt2, year.id, {
        ...body,
        expectedUpdatedAt: fresh.updatedAt,
      });

      const editor = group.people.chiefAccountant;
      // They hold both accounting roles: the first in the order of FIN-01 QT-24 a is named.
      const role = CompanyRole.ACCOUNTANT;
      const isoMoment = expect.stringMatching(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
      ) as string;

      expect(lost?.code).toBe(EApiErrorCode.FiscalYearChanged);
      expect(lost && mentionsOf(lost)).toEqual(['2025', editor.name, role, isoMoment]);
      expect(afterDelete.code).toBe(EApiErrorCode.FiscalYearRemoved);
      expect(mentionsOf(afterDelete)).toEqual(['2025', editor.name, role, isoMoment]);

      const unknown = await edit(ktt, '00000000-0000-4000-8000-000000000000', body);
      expect(unknown.status).toBe(404);
    });
  });

  describe('files (Bảng 4.3 rows 9, 12)', () => {
    it('H05 a notice is uploaded, attached by its uploader once, and downloaded as a file', async () => {
      const bytes = composePdf(['(thong bao che do ke toan)']);
      const file = await uploaded(ktt, 'thong-bao.pdf', bytes);

      const year = await opened(ktt, {
        ...calendarYear(2025),
        taxNoticeNo: '12/TB-HL',
        taxNoticeDate: '2025-07-15',
        taxNoticeFileId: file.id,
      });
      const again = await open(ktt, { ...calendarYear(2026), taxNoticeFileId: file.id });
      const download = await fetch(`${app.baseUrl}/fiscal-years/${year.id}/files/tax-notice`, {
        headers: { Authorization: `Bearer ${ktt.token}` },
      });
      const missing = await app.api.get(`/fiscal-years/${year.id}/files/statements`, {
        token: ktt.token,
      });

      expect(year).toMatchObject({
        taxNoticeNo: '12/TB-HL',
        taxNoticeDate: '2025-07-15',
        taxNoticeFile: { id: file.id, fileName: 'thong-bao.pdf', sizeBytes: bytes.length },
      });
      expect(again.code).toBe(EApiErrorCode.FiscalYearFileNotAttachable);
      expect(download.status).toBe(200);
      expect(download.headers.get('content-disposition')).toContain('attachment');
      expect(Buffer.from(await download.arrayBuffer()).equals(bytes)).toBe(true);
      expect(missing.status).toBe(404);
    });

    it('C4 the file of a year of another company is not found', async () => {
      const file = await uploaded(kttMd, 'thong-bao.pdf', BLANK_PDF);
      const year = await opened(kttMd, { ...calendarYear(2027), taxNoticeFileId: file.id });

      const own = await downloadStatus(kttMd, year.id);
      const other = await app.api.get(`/fiscal-years/${year.id}/files/tax-notice`, {
        token: ktt.token,
      });

      expect(own).toBe(200);
      expect(other.status).toBe(404);
    });

    it('C1, C4 the 02:00 job removes only a file no record ever took', async () => {
      const [held, takenOff, ofDeletedYear, neverAttached] = await Promise.all(
        ['giu.pdf', 'da-go.pdf', 'nam-da-xoa.pdf', 'bo-quen.pdf'].map((name) =>
          uploaded(ktt, name, composePdf([`(${name})`])),
        ),
      );
      const first = await opened(ktt, { ...calendarYear(2025), taxNoticeFileId: takenOff?.id });
      const swapped = fiscalYearSchema.parse(
        (
          await edit(ktt, first.id, {
            expectedUpdatedAt: first.updatedAt,
            taxNoticeFileId: null,
          })
        ).data,
      );
      await edit(ktt, first.id, {
        expectedUpdatedAt: swapped.updatedAt,
        taxNoticeFileId: held?.id,
      });
      const last = await opened(ktt, { ...calendarYear(2026), taxNoticeFileId: ofDeletedYear?.id });
      await remove(ktt, last.id, last.updatedAt);
      const again = await open(ktt, { ...calendarYear(2026), taxNoticeFileId: takenOff?.id });

      await app.get(RetentionJobService).run(new Date(Date.now() + 2 * 24 * 60 * 60 * 1000));

      const left = await app.prisma.storedFile.findMany({ select: { id: true } });
      expect(again.code).toBe(EApiErrorCode.FiscalYearFileNotAttachable);
      expect(left.map(({ id }) => id).sort()).toEqual(
        [held?.id, takenOff?.id, ofDeletedYear?.id].sort(),
      );
      expect(left.map(({ id }) => id)).not.toContain(neverAttached?.id);
      expect(await downloadStatus(ktt, first.id)).toBe(200);
    });

    it('a file someone else uploaded is not attached', async () => {
      const file = await uploaded(ktt, 'thong-bao.pdf', BLANK_PDF);
      const kt = await registerWith(CompanyRole.ACCOUNTANT, [Create, Update]);

      const reply = await open(kt, { ...calendarYear(2025), taxNoticeFileId: file.id });

      expect(reply.code).toBe(EApiErrorCode.FiscalYearFileNotAttachable);
      expect(await app.prisma.fiscalYear.count()).toBe(0);
    });

    it('E06, R10 (5g) 20 MB is kept; one byte more is refused by its own code and nothing is kept', async () => {
      const missing = UPLOAD_FILE_MAX_BYTES - composePdf([`<< /X () >>`]).length;
      // The offset of the table takes 7 digits more than in the small file.
      const largest = composePdf([`<< /X (${'a'.repeat(missing - 5)}) >>`]);
      expect(largest).toHaveLength(UPLOAD_FILE_MAX_BYTES);
      const atLimit = await upload(ktt, 'vua-du.pdf', largest);
      const overLimit = await upload(ktt, 'qua-lon.pdf', Buffer.alloc(UPLOAD_FILE_MAX_BYTES + 1));

      expect(atLimit.status).toBe(201);
      expect(overLimit.status).toBe(413);
      expect(overLimit.code).toBe(EApiErrorCode.UploadFileTooLarge);
      expect(await app.prisma.storedFile.count()).toBe(1);
    });

    it('R24 an upload needs Tạo or Sửa: a viewer is refused and it is logged', async () => {
      const viewer = await registerWith(CompanyRole.MANAGER, []);

      const reply = await upload(viewer, 'a.pdf', BLANK_PDF);

      expect(reply.status).toBe(403);
      expect(await rejections()).toBe(1);
      expect(await app.prisma.storedFile.count()).toBe(0);
    });

    it('a file uploaded for a cash source is not taken by a year (FIN-13 model: a purpose a route)', async () => {
      const other = await uploadFile(
        app.baseUrl,
        ktt,
        '/cash-sources/attachments/upload',
        'a.pdf',
        BLANK_PDF,
      );
      const file = { id: uploadedFileSchema.parse(other.data).storedFileId };

      const reply = await open(ktt, { ...calendarYear(2025), taxNoticeFileId: file.id });

      expect(reply.code).toBe(EApiErrorCode.FiscalYearFileNotAttachable);
      expect(await app.prisma.fiscalYear.count()).toBe(0);
    });
  });

  describe('the issue date of the annual statements (luồng sửa 3)', () => {
    const tomorrow = () => addDays(calendarDateOf(new Date()), 1);

    it('H09 a first date with its file is saved and the CEO of the company is told', async () => {
      const kt = await registerWith(CompanyRole.ACCOUNTANT, [Create, Update]);
      const year = await opened(ktt, calendarYear(2025));
      const file = await uploaded(kt, 'bctc-2025.pdf', BLANK_PDF);

      const reply = await edit(kt, year.id, {
        expectedUpdatedAt: year.updatedAt,
        fsIssuedOn: '2026-01-01',
        fsFileId: file.id,
      });

      expect(reply.status).toBe(200);
      expect(fiscalYearSchema.parse(reply.data)).toMatchObject({
        fsIssuedOn: '2026-01-01',
        fsFile: { id: file.id },
      });
      expect(await noticeRecipients()).toEqual([group.people.ceoHoanLong.id]);
      expect(await lines(EAuditAction.Update)).toHaveLength(1);
      await waitFor(() =>
        app.outbox.some(({ text }) =>
          text.includes(
            `vừa điền ngày phát hành báo cáo tài chính năm 2025 của ${group.hoanLong.name}`,
          ),
        ),
      );
    });

    it('H10, R16, R17 without a file the date is saved; a date not after the year or in the future is not', async () => {
      const year = await opened(ktt, calendarYear(2025));
      const body = { expectedUpdatedAt: year.updatedAt };

      const lastDay = await edit(ktt, year.id, { ...body, fsIssuedOn: '2025-12-31' });
      const future = await edit(ktt, year.id, { ...body, fsIssuedOn: tomorrow() });
      const noNotice = await noticeRecipients();
      const saved = await edit(ktt, year.id, { ...body, fsIssuedOn: calendarDateOf(new Date()) });

      expect([lastDay.code, future.code]).toEqual([
        EApiErrorCode.FsIssuedOnInvalid,
        EApiErrorCode.FsIssuedOnInvalid,
      ]);
      expect(noNotice).toEqual([]);
      expect(fiscalYearSchema.parse(saved.data)).toMatchObject({ fsFile: null });
      expect(await noticeRecipients()).toHaveLength(1);
    });

    it('R19, R20, 3c, H16 a date once filled is never cleared, changes only through the CEO; its first file is saved at once, with no second notice', async () => {
      const year = await opened(ktt, calendarYear(2025));
      const filled = fiscalYearSchema.parse(
        (
          await edit(ktt, year.id, {
            expectedUpdatedAt: year.updatedAt,
            fsIssuedOn: '2026-01-01',
          })
        ).data,
      );
      const file = await uploaded(ktt, 'bctc-2025.pdf', BLANK_PDF);
      const body = { expectedUpdatedAt: filled.updatedAt };

      const cleared = await edit(ktt, year.id, { ...body, fsIssuedOn: null });
      const changed = await edit(ktt, year.id, { ...body, fsIssuedOn: '2026-01-02' });
      const fileWithNewDate = await edit(ktt, year.id, {
        ...body,
        fsIssuedOn: '2026-01-02',
        fsFileId: file.id,
      });
      const untouched = await app.prisma.fiscalYear.findUniqueOrThrow({ where: { id: year.id } });
      const same = await edit(ktt, year.id, { ...body, fsIssuedOn: '2026-01-01' });
      const withFile = await edit(ktt, year.id, {
        expectedUpdatedAt: fiscalYearSchema.parse(same.data).updatedAt,
        fsFileId: file.id,
      });
      const attached = fiscalYearSchema.parse(withFile.data);
      const other = await uploaded(ktt, 'bctc-2025-moi.pdf', composePdf(['(moi)']));
      const replaced = await edit(ktt, year.id, {
        expectedUpdatedAt: attached.updatedAt,
        fsFileId: other.id,
      });
      const taken = await edit(ktt, year.id, {
        expectedUpdatedAt: attached.updatedAt,
        fsFileId: null,
      });

      expect(cleared.code).toBe(EApiErrorCode.FsIssuedOnCannotClear);
      expect(changed.code).toBe(EApiErrorCode.FsIssueChangeNeedsApproval);
      expect(fileWithNewDate.code).toBe(EApiErrorCode.FsIssueChangeNeedsApproval);
      expect(untouched).toMatchObject({ fsIssuedOn: day('2026-01-01'), fsFileId: null });
      expect(same.status).toBe(200);
      expect(attached).toMatchObject({ fsIssuedOn: '2026-01-01', fsFile: { id: file.id } });
      expect([replaced.code, taken.code]).toEqual([
        EApiErrorCode.FsIssueChangeNeedsApproval,
        EApiErrorCode.FiscalYearFieldLocked,
      ]);
      expect(await app.prisma.approvalRequest.count()).toBe(0);
      expect(await lines(EAuditAction.Update)).toHaveLength(2);
      expect(await noticeRecipients()).toHaveLength(1);
      expect(
        (await app.prisma.fiscalYear.findUniqueOrThrow({ where: { id: year.id } })).fsIssuedOn,
      ).toEqual(day('2026-01-01'));
    });
  });

  describe('a filled issue date or its file through the CEO (ngoại lệ 3c, QT-87 c)', () => {
    it('H27, H28, R32: the change waits with the old values in force; confirmed, the old file stays as replaced', async () => {
      const year = await opened(ktt, calendarYear(2025));
      const file = await uploaded(ktt, 'bctc-2025.pdf', BLANK_PDF);
      const filled = fiscalYearSchema.parse(
        (
          await edit(ktt, year.id, {
            expectedUpdatedAt: year.updatedAt,
            fsIssuedOn: '2026-01-01',
            fsFileId: file.id,
          })
        ).data,
      );
      const next = await uploaded(ktt, 'bctc-2025-v2.pdf', composePdf(['(moi)']));

      const sent = await edit(ktt, year.id, {
        expectedUpdatedAt: filled.updatedAt,
        fsIssuedOn: '2026-01-05',
        fsFileId: next.id,
        approvalReason: 'Nộp lại báo cáo tài chính',
      });
      const waiting = fiscalYearSchema.parse(sent.data);
      const second = await edit(ktt, year.id, {
        expectedUpdatedAt: waiting.updatedAt,
        fsIssuedOn: '2026-01-06',
        approvalReason: 'Lần hai',
      });
      const request = await app.prisma.approvalRequest.findFirstOrThrow();
      const tgd = await openSession(app, group.people.ceoHoanLong.email, {
        ip: IP,
        companyId: group.hoanLong.id,
      });
      const approved = await app.api.post(`/approvals/${request.id}/approve`, {
        ...tgd,
        ip: IP,
        confirmPassword: PASSWORD,
      });
      const after = (await list(ktt)).find(({ id }) => id === year.id);
      const download = await fetch(
        `${app.baseUrl}/fiscal-years/${year.id}/replaced-files/${file.id}`,
        { headers: { Authorization: `Bearer ${ktt.token}` } },
      );
      await download.arrayBuffer();

      expect(waiting).toMatchObject({
        fsIssuedOn: '2026-01-01',
        fsFile: { id: file.id },
        pendingStatementsChange: {
          fsIssuedOn: '2026-01-05',
          fsFile: { id: next.id },
          canWithdraw: true,
        },
      });
      expect(mentionsSchema.parse(second.body).code).toBe(EApiErrorCode.ApprovalAlreadyPending);
      expect(approved.status).toBe(200);
      expect(after).toMatchObject({
        fsIssuedOn: '2026-01-05',
        fsFile: { id: next.id },
        pendingStatementsChange: null,
        replacedFsFiles: [{ id: file.id }],
      });
      expect(download.status).toBe(200);
    });

    it('R33, R34 (QT-93 f): the whole year is locked while the change waits, free once withdrawn', async () => {
      const year = await opened(ktt, calendarYear(2025));
      const filled = fiscalYearSchema.parse(
        (await edit(ktt, year.id, { expectedUpdatedAt: year.updatedAt, fsIssuedOn: '2026-01-01' }))
          .data,
      );
      const waiting = fiscalYearSchema.parse(
        (
          await edit(ktt, year.id, {
            expectedUpdatedAt: filled.updatedAt,
            fsIssuedOn: '2026-01-05',
            approvalReason: 'Nộp lại',
          })
        ).data,
      );
      const notice = { expectedUpdatedAt: waiting.updatedAt, taxNoticeNo: '12/TB-HL' };

      const edited = await edit(ktt, year.id, notice);
      const removed = await remove(ktt, year.id, waiting.updatedAt);

      expect([edited.status, removed.status]).toEqual([409, 409]);
      expect([edited.code, removed.code]).toEqual([
        EApiErrorCode.ApprovalTargetLocked,
        EApiErrorCode.ApprovalTargetLocked,
      ]);
      expect(mentionsOf(edited)).toEqual(['FISCAL_YEAR', '2025', 'UPDATE']);
      expect(mentionsOf(removed)).toEqual(['FISCAL_YEAR', '2025', 'DELETE']);
      expect((await list(ktt)).find(({ id }) => id === year.id)?.taxNoticeNo).toBeNull();

      const request = await app.prisma.approvalRequest.findFirstOrThrow();
      await app.api.post(`/approvals/${request.id}/withdraw`, { ...ktt, ip: IP });
      expect((await edit(ktt, year.id, notice)).status).toBe(200);
    });

    describe('sent while someone else writes the year', () => {
      /** Every write ends with the log: held here, both have read the year and written their part. */
      const holdLog = (tx: Prisma.TransactionClient) =>
        tx.$queryRaw`SELECT "id" FROM "audit_log_head" FOR UPDATE`;
      const filledYear = async () => {
        const year = await opened(ktt, calendarYear(2025));
        const reply = await edit(ktt, year.id, {
          expectedUpdatedAt: year.updatedAt,
          fsIssuedOn: '2026-01-01',
        });
        return fiscalYearSchema.parse(reply.data);
      };
      type TYear = Awaited<ReturnType<typeof filledYear>>;
      const sendChange = (year: TYear) =>
        edit(ktt, year.id, {
          expectedUpdatedAt: year.updatedAt,
          fsIssuedOn: '2026-01-05',
          approvalReason: 'Nộp lại',
        });
      const editNotice = (year: TYear) =>
        edit(ktt2, year.id, { expectedUpdatedAt: year.updatedAt, taxNoticeNo: '12/TB-HL' });
      const removeYear = (year: TYear) => remove(ktt2, year.id, year.updatedAt);
      const stateOf = async ({ id }: TYear) => {
        const row = await app.prisma.fiscalYear.findUnique({ where: { id } });
        return {
          isThere: row !== null,
          taxNoticeNo: row?.taxNoticeNo ?? null,
          pending: await app.prisma.approvalRequest.count({
            where: { targetKey: id, status: 'PENDING' },
          }),
        };
      };

      it.each([
        ['an edit of another field', editNotice],
        ['a delete', removeYear],
      ])('before %s: the change waits, and the year stays as it was', async (_case, write) => {
        const year = await filledYear();

        const [sent, refused] = await runInOrder(
          app,
          holdLog,
          () => sendChange(year),
          () => write(year),
        );

        expect(sent.status).toBe(200);
        expect([refused.status, refused.code]).toEqual([409, EApiErrorCode.ApprovalTargetLocked]);
        expect(await stateOf(year)).toEqual({ isThere: true, taxNoticeNo: null, pending: 1 });
      });

      it('after an edit of another field: nothing waits', async () => {
        const year = await filledYear();

        const [edited, refused] = await runInOrder(
          app,
          holdLog,
          () => editNotice(year),
          () => sendChange(year),
        );

        expect(edited.status).toBe(200);
        expect([refused.status, refused.code]).toEqual([409, EApiErrorCode.FiscalYearChanged]);
        expect(await stateOf(year)).toEqual({ isThere: true, taxNoticeNo: '12/TB-HL', pending: 0 });
      });

      it('after a delete: nothing waits for a year that is gone', async () => {
        const year = await filledYear();

        const [removed, refused] = await runInOrder(
          app,
          holdLog,
          () => removeYear(year),
          () => sendChange(year),
        );

        expect(removed.status).toBe(204);
        expect(refused.code).toBe(EApiErrorCode.FiscalYearRemoved);
        expect(await stateOf(year)).toEqual({ isThere: false, taxNoticeNo: null, pending: 0 });
      });
    });

    it('H29, H30: refused or withdrawn, the year keeps its date', async () => {
      const year = await opened(ktt, calendarYear(2025));
      const filled = fiscalYearSchema.parse(
        (await edit(ktt, year.id, { expectedUpdatedAt: year.updatedAt, fsIssuedOn: '2026-01-01' }))
          .data,
      );
      await edit(ktt, year.id, {
        expectedUpdatedAt: filled.updatedAt,
        fsIssuedOn: '2026-01-05',
        approvalReason: 'Nộp lại',
      });
      const request = await app.prisma.approvalRequest.findFirstOrThrow();

      const withdrawn = await app.api.post(`/approvals/${request.id}/withdraw`, { ...ktt, ip: IP });

      expect(withdrawn.status).toBe(200);
      expect((await list(ktt)).find(({ id }) => id === year.id)).toMatchObject({
        fsIssuedOn: '2026-01-01',
        pendingStatementsChange: null,
      });
    });
  });

  describe('deleting a year (luồng sửa 4)', () => {
    it('H11, H12 an empty last year goes with its periods; the only year takes the first period of the company with it', async () => {
      const first = await opened(ktt, { ...calendarYear(2025), firstPeriodStart: '2025-07-01' });
      const last = await opened(ktt, calendarYear(2026));

      const lastGone = await remove(ktt, last.id, last.updatedAt);
      const keptFirstPeriod = await firstPeriodOf(group.hoanLong.id);
      const firstGone = await remove(ktt, first.id, first.updatedAt);

      expect([lastGone.status, firstGone.status]).toEqual([204, 204]);
      expect(keptFirstPeriod).toEqual(day('2025-07-01'));
      expect(await firstPeriodOf(group.hoanLong.id)).toBeNull();
      expect(await app.prisma.accountingPeriod.count()).toBe(0);
      expect(await lines(EAuditAction.Delete)).toHaveLength(2);
    });

    it('H17 (issue #15) the first year deleted, the next one becomes the first, all open, and takes a first period again', async () => {
      const first = await opened(ktt, { ...calendarYear(2025), firstPeriodStart: '2025-07-01' });
      const next = await opened(ktt, calendarYear(2026));

      const gone = await remove(ktt, first.id, first.updatedAt);
      const [heir] = await list(ktt);
      const periods = await periodsOf(ktt, next.id);
      const movedTo = await firstPeriodOf(group.hoanLong.id);
      const chosen = await edit(ktt, next.id, {
        expectedUpdatedAt: heir?.updatedAt,
        firstPeriodStart: '2026-07-01',
      });
      const rechosen = await periodsOf(ktt, next.id);

      expect(gone.status).toBe(204);
      expect(movedTo).toEqual(day('2026-01-01'));
      expect(heir).toMatchObject({
        year: 2026,
        isFirstYear: true,
        firstPeriodStart: '2026-01-01',
        lockedPeriodCount: 0,
      });
      expect(periods.map(({ status, isPreLocked }) => [status, isPreLocked])).toEqual(
        Array.from({ length: 12 }, () => [ELockStatus.Open, false]),
      );
      const [line] = await lines(EAuditAction.Delete);
      expect(line?.before).toMatchObject({ firstPeriodStart: '2025-07-01' });
      // The company has a line for each: the year opened, deleted, then the heir edited.
      expect(await firstPeriodMoves()).toEqual([
        { before: { firstPeriodStart: null }, after: { firstPeriodStart: '2025-07-01' } },
        { before: { firstPeriodStart: '2025-07-01' }, after: { firstPeriodStart: '2026-01-01' } },
        { before: { firstPeriodStart: '2026-01-01' }, after: { firstPeriodStart: '2026-07-01' } },
      ]);
      expect(fiscalYearSchema.parse(chosen.data)).toMatchObject({
        firstPeriodStart: '2026-07-01',
        lockedPeriodCount: 6,
      });
      expect(rechosen.map(({ isPreLocked }) => isPreLocked)).toEqual([
        ...Array.from({ length: 6 }, () => true),
        ...Array.from({ length: 6 }, () => false),
      ]);
      expect(await firstPeriodOf(group.hoanLong.id)).toEqual(day('2026-07-01'));
    });

    it('R21, R22 (4a) a policy choice or a lock history keeps the year', async () => {
      await opened(ktt, calendarYear(2025));
      const last = await opened(ktt, calendarYear(2026));
      await app.prisma.accountingPolicyChoice.create({
        data: {
          fiscalYearId: last.id,
          policyKey: AccountingPolicyKey.ACTUAL_EXCHANGE_RATE,
          value: 'X',
          legalBasis: 'Thông tư 99',
        },
      });

      const withChoice = await remove(ktt, last.id, last.updatedAt);
      await app.prisma.accountingPolicyChoice.deleteMany();
      await lockOnce(last.id, 3);
      const withHistory = await remove(ktt, last.id, last.updatedAt);

      expect(withChoice.code).toBe(EApiErrorCode.FiscalYearHasData);
      expect(mentionsOf(withChoice)).toEqual(['2026']);
      expect(withHistory.code).toBe(EApiErrorCode.FiscalYearHasData);
      expect(await app.prisma.fiscalYear.count()).toBe(2);
    });

    it('R23 (4b) a year between two others stays', async () => {
      await opened(ktt, calendarYear(2025));
      const middle = await opened(ktt, calendarYear(2026));
      await opened(ktt, calendarYear(2027));

      const reply = await remove(ktt, middle.id, middle.updatedAt);

      expect(reply.code).toBe(EApiErrorCode.FiscalYearBetweenYears);
      expect(await app.prisma.fiscalYear.count()).toBe(3);
    });
  });

  /** The reconciliations of the companies, the first one started first. */
  const runs = () =>
    app.prisma.balanceReconciliationRun.findMany({
      orderBy: { startedAt: 'asc' },
      select: { id: true, kind: true, status: true, periodId: true },
    });
  const periodAt = (fiscalYearId: string, number: number) =>
    app.prisma.accountingPeriod.findFirstOrThrow({ where: { fiscalYearId, number } });
  const askPreview = (periodId: string): Promise<IReply> =>
    app.api.get(`/accounting-periods/${periodId}/lock-preview`, ktt);
  /** "Khóa kỳ" opened on a period, then left: answers the period its reconciliation was run for. */
  const previewLock = async (year: { id: string }, number: number): Promise<string> => {
    const { id } = await periodAt(year.id, number);
    expect((await askPreview(id)).status).toBe(200);
    return id;
  };
  const askLock = (periodId: string): Promise<IReply> =>
    app.api.post(`/accounting-periods/${periodId}/lock`, { ...ktt, ip: IP, body: {} });
  /** The three edits QT-93 h refuses: the year with its dates, a date, the first period. */
  const lockedEdits = (year: { id: string; updatedAt: string }) => [
    () => edit(ktt, year.id, { expectedUpdatedAt: year.updatedAt, ...calendarYear(2028) }),
    () => edit(ktt, year.id, { expectedUpdatedAt: year.updatedAt, endDate: '2026-09-30' }),
    () => edit(ktt, year.id, { expectedUpdatedAt: year.updatedAt, firstPeriodStart: '2026-07-01' }),
  ];
  /** 4a and QT-93 h, with the year and its periods as they were. */
  const expectKept = async (year: { id: string; updatedAt: string }): Promise<void> => {
    const before = await app.prisma.accountingPeriod.findMany({ orderBy: { startDate: 'asc' } });

    const removed = await remove(ktt, year.id, year.updatedAt);
    expect([removed.status, removed.code]).toEqual([409, EApiErrorCode.FiscalYearHasData]);
    expect(mentionsOf(removed)).toEqual(['2026']);
    for (const send of lockedEdits(year)) {
      const edited = await send();
      expect([edited.status, edited.code]).toEqual([409, EApiErrorCode.FiscalYearFieldLocked]);
    }

    expect(await app.prisma.accountingPeriod.findMany({ orderBy: { startDate: 'asc' } })).toEqual(
      before,
    );
    const kept = await app.prisma.fiscalYear.findUniqueOrThrow({ where: { id: year.id } });
    expect(kept.updatedAt.toISOString()).toBe(year.updatedAt);
  };

  describe('a year whose "Khóa kỳ" dialog was only opened (US-02, QT-15 c, QT-16)', () => {
    it('H19 is deleted, its periods and their reconciliations with it', async () => {
      const year = await opened(ktt, calendarYear(2026));
      const periodId = await previewLock(year, 1);
      const [run] = await runs();
      expect(run?.periodId).toBe(periodId);

      const reply = await remove(ktt, year.id, year.updatedAt);

      expect(reply.status).toBe(204);
      expect(await app.prisma.fiscalYear.count()).toBe(0);
      expect(await app.prisma.accountingPeriod.count()).toBe(0);
      expect(await runs()).toEqual([]);
      const history = await app.api.get('/balance-reconciliation/runs', ktt);
      expect(runPageSchema.parse(history.body).data).toEqual([]);
      const detail = await app.api.get(`/balance-reconciliation/runs/${run?.id}`, ktt);
      expect(detail.status).toBe(404);
    });

    it('H20 takes new dates, its periods made anew; the reconciliation stays, of no period any more (QT-58)', async () => {
      const year = await opened(ktt, calendarYear(2026));
      await previewLock(year, 1);
      const [run] = await runs();

      const reply = await edit(ktt, year.id, {
        expectedUpdatedAt: year.updatedAt,
        ...calendarYear(2027),
      });

      expect(reply.status).toBe(200);
      expect(fiscalYearSchema.parse(reply.data)).toMatchObject({
        ...calendarYear(2027),
        periodCount: 12,
        areDatesLocked: false,
      });
      const periods = await periodsOf(ktt, year.id);
      expect(periods).toHaveLength(12);
      expect(periods[0]).toMatchObject({ startDate: '2027-01-01', endDate: '2027-01-31' });
      expect(await runs()).toEqual([{ ...run, periodId: null }]);
      const history = await app.api.get('/balance-reconciliation/runs', ktt);
      expect(runPageSchema.parse(history.body).data.map(({ id }) => id)).toEqual([run?.id]);
      const detail = await app.api.get(`/balance-reconciliation/runs/${run?.id}`, ktt);
      expect(runDetailSchema.parse(detail.data).id).toBe(run?.id);
    });

    it('H21 takes a new first period, those before it locked from the start', async () => {
      const year = await opened(ktt, calendarYear(2026));
      await previewLock(year, 1);

      const reply = await edit(ktt, year.id, {
        expectedUpdatedAt: year.updatedAt,
        firstPeriodStart: '2026-07-01',
      });

      expect(reply.status).toBe(200);
      expect(
        (await periodsOf(ktt, year.id)).map(({ status, isPreLocked }) => [status, isPreLocked]),
      ).toEqual([
        ...Array.from({ length: 6 }, () => [ELockStatus.Locked, true]),
        ...Array.from({ length: 6 }, () => [ELockStatus.Open, false]),
      ]);
      expect(await firstPeriodOf(group.hoanLong.id)).toEqual(day('2026-07-01'));
      expect((await runs()).map(({ periodId }) => periodId)).toEqual([null]);
    });

    it('E23 a reconciliation let go by an edit is not deleted with the year later', async () => {
      const year = await opened(ktt, calendarYear(2026));
      await previewLock(year, 1);
      const [run] = await runs();
      const edited = await edit(ktt, year.id, {
        expectedUpdatedAt: year.updatedAt,
        ...calendarYear(2027),
      });
      const moved = fiscalYearSchema.parse(edited.data);

      expect((await remove(ktt, moved.id, moved.updatedAt)).status).toBe(204);

      expect(await runs()).toEqual([{ ...run, periodId: null }]);
    });

    it.each([
      [
        'deleted',
        204,
        0,
        (year: { id: string; updatedAt: string }) => remove(ktt, year.id, year.updatedAt),
      ],
      [
        'given new dates',
        200,
        1,
        (year: { id: string; updatedAt: string }) =>
          edit(ktt, year.id, { expectedUpdatedAt: year.updatedAt, ...calendarYear(2027) }),
      ],
    ])('E18 is %s after a lock that was refused', async (_name, status, left, send) => {
      const year = await opened(ktt, calendarYear(2026));
      const refused = await askLock((await periodAt(year.id, 2)).id);
      expect(refused.code).toBe(EApiErrorCode.PeriodLockConditionsUnmet);
      expect(await app.prisma.periodLockEvent.count()).toBe(0);
      const [before] = await runs();
      expect(before?.periodId).not.toBeNull();

      expect((await send(year)).status).toBe(status);

      expect(await runs()).toEqual([{ ...before, periodId: null }].slice(0, left));
    });

    it('E19 only the reconciliations of its own periods go with it', async () => {
      const kept = await opened(ktt, calendarYear(2026));
      const gone = await opened(ktt, calendarYear(2027));
      const at = new Date('2026-12-01T16:00:00Z');
      await app.prisma.balanceReconciliationRun.create({
        data: {
          companyId: group.hoanLong.id,
          kind: 'NIGHTLY',
          status: 'DONE',
          scheduledFor: day('2026-12-01'),
          startedAt: at,
          finishedAt: at,
        },
      });
      await previewLock(kept, 1);
      await previewLock(kept, 2);
      const deletedWith = [await previewLock(gone, 1), await previewLock(gone, 2)];
      const before = await runs();
      expect(before).toHaveLength(5);

      const reply = await remove(ktt, gone.id, gone.updatedAt);

      expect(reply.status).toBe(204);
      expect(await runs()).toEqual(
        before.filter(({ periodId }) => !deletedWith.includes(periodId ?? '')),
      );
    });

    it('E22 a reconciliation that found or closed a line of another year stays, and so does the line', async () => {
      const kept = await opened(ktt, calendarYear(2026));
      const gone = await opened(ktt, calendarYear(2027));
      const account = await app.prisma.account.create({
        data: { code: '6427', name: 'Chi phí', level: 1, type: 'EXPENSE', balanceNature: 'DEBIT' },
      });
      const base = { companyId: group.hoanLong.id, accountId: account.id };
      const keptPeriodId = (await periodAt(kept.id, 1)).id;
      const olderRunId = (
        await app.prisma.balanceReconciliationRun.create({
          data: {
            companyId: group.hoanLong.id,
            kind: 'NIGHTLY',
            status: 'DONE',
            scheduledFor: day('2026-12-01'),
            startedAt: new Date('2026-12-01T16:00:00Z'),
          },
        })
      ).id;
      for (const number of [1, 2, 3]) {
        await previewLock(gone, number);
      }
      const before = await runs();
      const [, found, closing, plain] = before;
      if (!found || !closing || !plain) {
        throw new Error('three reconciliations of 2027 were expected');
      }
      const line = {
        ...base,
        periodId: keptPeriodId,
        mismatchedFields: ['DEBIT'],
        storedDebit: 1,
        recomputedDebit: 0,
        storedCredit: 0,
        recomputedCredit: 0,
        storedClosing: 1,
        recomputedClosing: 0,
      };
      await app.prisma.balanceDiscrepancy.createMany({
        data: [
          { ...line, runId: found.id, partyKey: 'found', status: 'OPEN' },
          {
            ...line,
            runId: olderRunId,
            partyKey: 'closed',
            status: 'RESOLVED',
            resolution: 'AUTO',
            resolvedAt: new Date(),
            closedByRunId: closing.id,
          },
        ],
      });
      const linesBefore = await app.prisma.balanceDiscrepancy.findMany({ orderBy: { id: 'asc' } });

      const reply = await remove(ktt, gone.id, gone.updatedAt);

      expect(reply.status).toBe(204);
      expect(await runs()).toEqual([
        before[0],
        { ...found, periodId: null },
        { ...closing, periodId: null },
      ]);
      expect(await app.prisma.balanceDiscrepancy.findMany({ orderBy: { id: 'asc' } })).toEqual(
        linesBefore,
      );
    });

    it('E20 a period locked once keeps the year, and every reconciliation its period', async () => {
      const year = await opened(ktt, calendarYear(2026));
      expect((await askLock((await periodAt(year.id, 1)).id)).status).toBe(200);
      await previewLock(year, 2);
      const before = await runs();
      expect(before.map(({ periodId }) => periodId)).not.toContain(null);

      await expectKept(year);

      expect(before).toHaveLength(2);
      expect(await runs()).toEqual(before);
    });

    describe('E21, E46 while the year is being deleted or edited', () => {
      it('five openings and a delete at once: each is answered, none is a failure', async () => {
        const year = await opened(ktt, calendarYear(2026));
        const { id } = await periodAt(year.id, 1);

        const [removed, ...previews] = await Promise.all([
          remove(ktt, year.id, year.updatedAt),
          ...Array.from({ length: 5 }, () => askPreview(id)),
        ]);

        expect([204, 409]).toContain(removed.status);
        // The year is empty all along: 4a would be a lie.
        expect(removed.code).not.toBe(EApiErrorCode.FiscalYearHasData);
        previews.forEach(({ status }) => expect([200, 404]).toContain(status));
        const left = await app.prisma.accountingPeriod.count();
        expect(left).toBe(removed.status === 204 ? 0 : 12);
        if (left === 0) {
          expect(await runs()).toEqual([]);
        }
      });

      type TYear = { id: string; updatedAt: string };
      const changes: [string, number, null[], (year: TYear) => Promise<IReply>][] = [
        ['E21 a delete', 204, [], (year) => remove(ktt, year.id, year.updatedAt)],
        [
          'E46 an edit',
          200,
          [null],
          (year) =>
            edit(ktt, year.id, { expectedUpdatedAt: year.updatedAt, ...calendarYear(2027) }),
        ],
      ];

      it.each(changes)(
        '%s: a reconciliation saved after the others were read is dealt with too',
        async (_name, status, left, send) => {
          const year = await opened(ktt, calendarYear(2026));
          const { id: periodId } = await periodAt(year.id, 1);
          const letGo = await holdRows(app, (tx) =>
            tx.balanceReconciliationRun.create({
              data: {
                companyId: group.hoanLong.id,
                kind: 'PERIOD_LOCK',
                status: 'DONE',
                startedAt: new Date(),
                periodId,
              },
            }),
          );
          // It has read the runs, this one still unseen, and waits for the period the run holds.
          const sending = send(year);
          await waitForBlocked(app, 1);
          await letGo();

          expect((await sending).status).toBe(status);
          expect((await runs()).map((run) => run.periodId)).toEqual(left);
        },
      );

      it.each(changes)(
        '%s: a line of a reconciliation saved after the others were deleted goes too',
        async (_name, status, _left, send) => {
          const year = await opened(ktt, calendarYear(2026));
          const { id: periodId } = await periodAt(year.id, 1);
          const account = await app.prisma.account.create({
            data: {
              code: '6427',
              name: 'Chi phí',
              level: 1,
              type: 'EXPENSE',
              balanceNature: 'DEBIT',
            },
          });
          const { id: runId } = await app.prisma.balanceReconciliationRun.create({
            data: {
              companyId: group.hoanLong.id,
              kind: 'NIGHTLY',
              status: 'DONE',
              scheduledFor: day('2026-12-01'),
              startedAt: new Date(),
            },
          });
          const letGo = await holdRows(app, (tx) =>
            tx.balanceDiscrepancy.create({
              data: {
                runId,
                companyId: group.hoanLong.id,
                periodId,
                accountId: account.id,
                partyKey: '-',
                mismatchedFields: ['CLOSING'],
                storedDebit: 0,
                recomputedDebit: 0,
                storedCredit: 0,
                recomputedCredit: 0,
                storedClosing: 1,
                recomputedClosing: 0,
                status: 'OPEN',
              },
            }),
          );
          const sending = send(year);
          await waitForBlocked(app, 1);
          await letGo();

          expect((await sending).status).toBe(status);
          expect(await app.prisma.balanceDiscrepancy.count()).toBe(0);
          // The nightly run is no run of the year: it stays.
          expect((await runs()).map(({ id }) => id)).toEqual([runId]);
        },
      );

      it.each([
        ['the dialog', askPreview],
        ['a lock', askLock],
      ])('%s on a period gone meanwhile is not found', async (_name, send) => {
        const year = await opened(ktt, calendarYear(2026));
        const { id } = await periodAt(year.id, 1);
        const letGo = await holdRows(app, (tx) =>
          tx.accountingPeriod.deleteMany({ where: { fiscalYearId: year.id } }),
        );
        // It has found the period, and waits to save its reconciliation for it.
        const asking = send(id);
        await waitForBlocked(app, 1);
        await letGo();

        const reply = await asking;
        expect([reply.status, reply.code]).toEqual([404, EApiErrorCode.NotFound]);
        expect(await runs()).toEqual([]);
      });
    });
  });

  describe('a year the books have an entry of (US-02, QT-15 c, QT-16 a)', () => {
    /** Written straight: the fiscal year only asks whether there is one. */
    const addEntry = async (
      year: { id: string },
      {
        status = 'DRAFT',
        postingDate = '2026-03-15',
      }: { status?: string; postingDate?: string } = {},
    ) => {
      const period = await periodAt(year.id, Number(postingDate.slice(5, 7)));
      const { id: documentTypeId } = await app.prisma.voucherType.findUniqueOrThrow({
        where: { code: 'PKT' },
      });
      const now = new Date();
      const who = { createdById: ktt.userId, updatedById: ktt.userId };
      const posted: Partial<Prisma.JournalEntryUncheckedCreateInput> = {
        status: 'POSTED',
        entryNumber: `BT-${postingDate.slice(0, 4)}-00001`,
        entryNumberSeq: 1,
        postedById: ktt.userId,
        postedAt: now,
        checksum: 'a'.repeat(64),
        checksumVersion: 1,
        documentTypeId,
        documentNumber: `PKT-${postingDate.slice(0, 4)}-00001`,
        documentDate: day(postingDate),
        documentCycleKey: postingDate.slice(0, 4),
      };
      return app.prisma.journalEntry.create({
        data: {
          companyId: group.hoanLong.id,
          status: 'DRAFT',
          kind: 'NORMAL',
          origin: 'MANUAL',
          postingDate: day(postingDate),
          fiscalYearId: year.id,
          periodId: period.id,
          documentNumberSource: 'SYSTEM',
          inputMode: 'LINE',
          totalAmount: 1_000_000,
          ...who,
          ...(status === 'DRAFT' ? {} : posted),
          ...(status === 'CANCELLED'
            ? { status, cancelledAt: now, cancelledById: ktt.userId, cancelReason: 'Lập nhầm' }
            : {}),
        },
      });
    };

    it('H22 the form locks its fields, those of an empty year beside it stay open', async () => {
      const used = await opened(ktt, calendarYear(2026));
      const empty = await opened(ktt, calendarYear(2027));
      await addEntry(used);

      const flagsOf = (year: {
        areDatesLocked: boolean;
        isFirstPeriodLocked: boolean;
        hasEntries: boolean;
      }) => [year.areDatesLocked, year.isFirstPeriodLocked, year.hasEntries];
      const detailOf = async (id: string) =>
        fiscalYearSchema.parse(
          (await app.api.get(`/fiscal-years/${id}`, { token: ktt.token })).data,
        );

      expect((await list(ktt)).map((year) => [year.year, ...flagsOf(year)])).toEqual([
        [2027, false, false, false],
        [2026, true, true, true],
      ]);
      expect(flagsOf(await detailOf(used.id))).toEqual([true, true, true]);
      expect(flagsOf(await detailOf(empty.id))).toEqual([false, false, false]);

      // H23: a period once locked locks the same fields, and hides no entry.
      await lockOnce(empty.id, 1);
      await lockOnce(used.id, 1);
      expect(flagsOf(await detailOf(empty.id))).toEqual([true, true, false]);
      expect(flagsOf(await detailOf(used.id))).toEqual([true, true, true]);
    });

    it.each([
      ['R35, R36 a draft', 'DRAFT'],
      ['R37 a posted entry', 'POSTED'],
      ['R37 a cancelled entry', 'CANCELLED'],
    ])('%s keeps the year, its dates and its first period', async (_name, status) => {
      const year = await opened(ktt, calendarYear(2026));
      const { id } = await addEntry(year, { status });

      await expectKept(year);

      expect(await app.prisma.journalEntry.count({ where: { id, fiscalYearId: year.id } })).toBe(1);
      // What the entry does not lock is still saved.
      const notice = await edit(ktt, year.id, {
        expectedUpdatedAt: year.updatedAt,
        taxNoticeNo: '12/TB-HL',
      });
      expect(notice.status).toBe(200);
    });

    it('R38 an entry that was in a period of the year before it was amended keeps it too', async () => {
      const year = await opened(ktt, calendarYear(2026));
      const next = await opened(ktt, calendarYear(2027));
      const periodId = await previewLock(year, 3);
      const entry = await addEntry(next, { status: 'POSTED', postingDate: '2027-03-15' });
      await app.prisma.journalEntryRevision.create({
        data: {
          journalEntryId: entry.id,
          revisionNo: 1,
          kind: 'AMEND',
          before: { schemaVersion: 1 },
          after: { schemaVersion: 1 },
          previousChecksum: 'b'.repeat(64),
          previousTotalAmount: 1_000_000,
          previousPostedById: ktt.userId,
          previousPostedAt: new Date(),
          previousPeriodId: periodId,
          editedById: ktt.userId,
          editedAt: new Date(),
          reason: 'Sai ngày hạch toán',
        },
      });

      await expectKept(year);

      expect((await runs()).map((run) => run.periodId)).toEqual([periodId]);
      expect((await list(ktt)).map(({ areDatesLocked }) => areDatesLocked)).toEqual([true, true]);
    });

    it('R39 data no check knows of still answers 4a and QT-93 h, not a failure', async () => {
      const year = await opened(ktt, calendarYear(2026));
      const { id: periodId } = await periodAt(year.id, 1);
      const account = await app.prisma.account.create({
        data: { code: '6427', name: 'Chi phí', level: 1, type: 'EXPENSE', balanceNature: 'DEBIT' },
      });
      await app.prisma.accountBalance.create({
        data: {
          companyId: group.hoanLong.id,
          periodId,
          accountId: account.id,
          currencyCode: 'VND',
        },
      });
      await previewLock(year, 1);

      const removed = await remove(ktt, year.id, year.updatedAt);
      const moved = await edit(ktt, year.id, {
        expectedUpdatedAt: year.updatedAt,
        ...calendarYear(2027),
      });

      expect([removed.status, removed.code]).toEqual([409, EApiErrorCode.FiscalYearHasData]);
      expect(mentionsOf(removed)).toEqual(['2026']);
      expect([moved.status, moved.code]).toEqual([409, EApiErrorCode.FiscalYearFieldLocked]);
      expect((await list(ktt)).map(({ year: number }) => number)).toEqual([2026]);
      expect(await app.prisma.accountingPeriod.count()).toBe(12);
      // Nothing was saved: the reconciliation still names its period.
      expect((await runs()).map((run) => run.periodId)).toEqual([periodId]);
    });

    describe('R41, R42 an empty year with lines of a reconciliation', () => {
      /** A balance kept with no entry behind it: every run finds it off from that period on. */
      const skewBalance = async (periodId: string): Promise<void> => {
        const account = await app.prisma.account.create({
          data: {
            code: '6427',
            name: 'Chi phí',
            level: 1,
            type: 'EXPENSE',
            balanceNature: 'DEBIT',
          },
        });
        await app.prisma.accountBalance.create({
          data: {
            companyId: group.hoanLong.id,
            periodId,
            accountId: account.id,
            currencyCode: 'VND',
            debit: 1_000_000,
          },
        });
      };
      /** One file, attached to every line. */
      const attachedToAll = async (discrepancies: { id: string }[]) => {
        const file = await uploaded(ktt, 'giai-trinh.pdf', BLANK_PDF);
        await app.prisma.balanceDiscrepancyAttachment.createMany({
          data: discrepancies.map(({ id }) => ({
            discrepancyId: id,
            storedFileId: file.id,
            attachedById: ktt.userId,
            attachedAt: new Date(),
          })),
        });
        return file;
      };
      const saved = async () => ({
        years: await app.prisma.fiscalYear.findMany({ orderBy: { id: 'asc' } }),
        periods: await app.prisma.accountingPeriod.findMany({ orderBy: { id: 'asc' } }),
        lines: await app.prisma.balanceDiscrepancy.findMany({ orderBy: { id: 'asc' } }),
        runs: await runs(),
      });

      it('R41 is deleted with the lines a difference of the year before left at its periods', async () => {
        const first = await opened(ktt, calendarYear(2025));
        const empty = await opened(ktt, calendarYear(2026));
        const december = await periodAt(first.id, 12);
        await skewBalance(december.id);
        const periodId = await previewLock(empty, 1);
        const before = await saved();
        // The closing balance runs on: the empty year has lines though nothing was posted to it.
        expect(before.lines.map((line) => line.periodId)).toContain(periodId);
        const kept = before.lines.filter((line) => line.periodId === december.id);
        expect(kept).toHaveLength(1);
        const file = await attachedToAll(before.lines);

        const removed = await remove(ktt, empty.id, empty.updatedAt);

        expect(removed.status).toBe(204);
        const after = await saved();
        expect(after.years.map(({ id }) => id)).toEqual([first.id]);
        expect(after.lines).toEqual(kept);
        // The run found the line of 2025 as well: it stays, and names no period.
        expect(after.runs).toEqual(before.runs.map((run) => ({ ...run, periodId: null })));
        expect(
          (await app.prisma.balanceDiscrepancyAttachment.findMany()).map(
            ({ discrepancyId }) => discrepancyId,
          ),
        ).toEqual(kept.map(({ id }) => id));
        expect(await app.prisma.storedFile.count({ where: { id: file.id } })).toBe(1);
        const [entry] = await lines(EAuditAction.Delete);
        expect(entry?.before).toMatchObject({
          discrepancyCount: before.lines.length - 1,
          reconciliationCount: 0,
        });
      });

      it.each([
        ['its dates', calendarYear(2027), 'year'],
        ['its first period', { firstPeriodStart: '2026-07-01' }, 'firstPeriodStart'],
      ])(
        'R42 takes a change of %s, and the lines of an earlier reconciliation go',
        async (_name, change, field) => {
          const year = await opened(ktt, calendarYear(2026));
          await skewBalance((await periodAt(year.id, 1)).id);
          await previewLock(year, 1);
          // The balance is put right since: only the lines still name the periods.
          await app.prisma.accountBalance.deleteMany();
          const before = await saved();
          expect(before.lines).not.toEqual([]);
          const file = await attachedToAll(before.lines);

          const reply = await edit(ktt, year.id, {
            expectedUpdatedAt: year.updatedAt,
            ...change,
          });

          expect(reply.status).toBe(200);
          expect(fiscalYearSchema.parse(reply.data)).toMatchObject({ ...change, periodCount: 12 });
          const after = await saved();
          expect(after.lines).toEqual([]);
          expect(await app.prisma.balanceDiscrepancyAttachment.count()).toBe(0);
          expect(await app.prisma.storedFile.count({ where: { id: file.id } })).toBe(1);
          // QT-58: an edit deletes no reconciliation, it only names no period any more.
          expect(after.runs).toEqual(before.runs.map((run) => ({ ...run, periodId: null })));
          const [entry] = await lines(EAuditAction.Update);
          expect(entry?.before).toMatchObject({ discrepancyCount: before.lines.length });
          expect(entry?.after).toMatchObject({ discrepancyCount: 0 });
          expect(entry?.after).toHaveProperty(field);
        },
      );

      it('E44 an edit of the first year leaves the lines of the next one, with their files', async () => {
        const first = await opened(ktt, calendarYear(2025));
        const next = await opened(ktt, calendarYear(2026));
        await skewBalance((await periodAt(first.id, 1)).id);
        await previewLock(first, 1);
        await app.prisma.accountBalance.deleteMany();
        const before = await saved();
        const ofNext = new Set(
          before.periods.filter((row) => row.fiscalYearId === next.id).map(({ id }) => id),
        );
        const kept = before.lines.filter((line) => ofNext.has(line.periodId));
        expect(kept).not.toEqual([]);
        expect(kept.length).toBeLessThan(before.lines.length);
        await attachedToAll(before.lines);

        const reply = await edit(ktt, first.id, {
          expectedUpdatedAt: first.updatedAt,
          firstPeriodStart: '2025-07-01',
        });

        expect(reply.status).toBe(200);
        expect((await saved()).lines).toEqual(kept);
        expect(
          (await app.prisma.balanceDiscrepancyAttachment.findMany())
            .map(({ discrepancyId }) => discrepancyId)
            .sort(),
        ).toEqual(kept.map(({ id }) => id).sort());
      });

      it('E45 an edit that keeps the dates and the first period keeps the lines', async () => {
        const year = await opened(ktt, calendarYear(2026));
        await skewBalance((await periodAt(year.id, 1)).id);
        await previewLock(year, 1);
        const before = await saved();
        expect(before.lines).not.toEqual([]);

        const reply = await edit(ktt, year.id, {
          expectedUpdatedAt: year.updatedAt,
          taxNoticeNo: '12/TB-HL',
        });

        expect(reply.status).toBe(200);
        const after = await saved();
        expect([after.lines, after.runs, after.periods]).toEqual([
          before.lines,
          before.runs,
          before.periods,
        ]);
      });

      it('R60 an edit refused for a balance of the year keeps the lines', async () => {
        const year = await opened(ktt, calendarYear(2026));
        await skewBalance((await periodAt(year.id, 1)).id);
        await previewLock(year, 1);
        const before = await saved();
        expect(before.lines).not.toEqual([]);

        const reply = await edit(ktt, year.id, {
          expectedUpdatedAt: year.updatedAt,
          ...calendarYear(2027),
        });

        expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.FiscalYearFieldLocked]);
        expect(await saved()).toEqual(before);
      });
    });

    it('R40 a file that is not in the store is refused as before, not as a locked field', async () => {
      const year = await opened(ktt, calendarYear(2026));

      const reply = await edit(ktt, year.id, {
        expectedUpdatedAt: year.updatedAt,
        ...calendarYear(2027),
        taxNoticeFileId: '00000000-0000-4000-8000-000000000000',
      });

      expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.FiscalYearFileNotAttachable]);
      expect((await list(ktt)).map(({ year: number }) => number)).toEqual([2026]);
    });
  });

  describe('who may do what (QT-63, FIN-01 QT-16)', () => {
    it('R24, R26 a viewer reads and writes nothing; without the View cell nothing is read; each refusal is logged', async () => {
      const year = await opened(ktt, calendarYear(2025));
      const viewer = await registerWith(CompanyRole.MANAGER, []);
      await app.prisma.rolePermission.deleteMany({
        where: { role: CompanyRole.REQUESTER, permissionCode: { startsWith: `${Fin02}.` } },
      });
      const outsider = await registerAt(app, group.hoanLong, [CompanyRole.REQUESTER]);

      const read = await app.api.get('/fiscal-years', { token: viewer.token });
      const defaults = await app.api.get('/fiscal-years/defaults', { token: viewer.token });
      const write = await open(viewer, calendarYear(2026));
      const blind = await app.api.get(`/fiscal-years/${year.id}/periods`, {
        token: outsider.accessToken,
      });

      expect(read.status).toBe(200);
      expect(defaults.status).toBe(200);
      expect([write.status, blind.status]).toEqual([403, 403]);
      expect(await rejections()).toBe(2);
      expect(await app.prisma.fiscalYear.count()).toBe(1);
    });

    it('R25 (QT-63 b) Tạo does not edit; Sửa neither opens nor deletes', async () => {
      const year = await opened(ktt, calendarYear(2025));
      const creator = await registerWith(CompanyRole.REQUESTER, [Create]);
      const editor = await registerWith(CompanyRole.MANAGER, [Update]);

      const edited = await edit(creator, year.id, {
        expectedUpdatedAt: year.updatedAt,
        taxNoticeNo: 'x',
      });
      const added = await open(editor, calendarYear(2026));
      const removed = await remove(editor, year.id, year.updatedAt);
      const allowedCreate = await open(creator, calendarYear(2026));
      const allowedEdit = await edit(editor, year.id, {
        expectedUpdatedAt: year.updatedAt,
        taxNoticeNo: '12/TB-HL',
      });

      expect([edited.status, added.status, removed.status]).toEqual([403, 403, 403]);
      expect([allowedCreate.status, allowedEdit.status]).toEqual([201, 200]);
      expect(await rejections()).toBe(3);
    });

    it('R27 whoever holds the administrator role is refused, and it is logged', async () => {
      const admin = await openSession(app, group.people.administrator.email, { ip: IP });

      const reply = await app.api.get('/fiscal-years', { token: admin.token });

      expect(reply.status).toBe(403);
      expect(await rejections()).toBe(1);
    });

    it('R28 an inactive company is read only', async () => {
      const year = await opened(kttMd, calendarYear(2027));
      await app.prisma.company.update({
        where: { id: group.mindra.id },
        data: { status: ECompanyStatus.Inactive },
      });

      const read = await app.api.get(`/fiscal-years/${year.id}/periods`, { token: kttMd.token });
      const write = await edit(kttMd, year.id, {
        expectedUpdatedAt: year.updatedAt,
        taxNoticeNo: 'x',
      });
      const removed = await remove(kttMd, year.id, year.updatedAt);

      expect(read.status).toBe(200);
      expect([write.code, removed.code]).toEqual([
        EApiErrorCode.CompanyInactive,
        EApiErrorCode.CompanyInactive,
      ]);
    });

    it('R31 a year of another company is not found, whatever is asked of it', async () => {
      const year = await opened(kttMd, calendarYear(2027));

      const read = await app.api.get(`/fiscal-years/${year.id}`, { token: ktt.token });
      const periods = await app.api.get(`/fiscal-years/${year.id}/periods`, { token: ktt.token });
      const edited = await edit(ktt, year.id, {
        expectedUpdatedAt: year.updatedAt,
        taxNoticeNo: 'x',
      });
      const removed = await remove(ktt, year.id, year.updatedAt);

      expect([read.status, periods.status, edited.status, removed.status]).toEqual([
        404, 404, 404, 404,
      ]);
      expect((await list(kttMd)).map(({ taxNoticeNo }) => taxNoticeNo)).toEqual([null]);
    });

    it('a write without the working company, or for another one, is refused', async () => {
      const reply = await app.api.post('/fiscal-years', {
        token: ktt.token,
        companyId: group.mindra.id,
        ip: IP,
        body: calendarYear(2025),
      });

      expect(reply.code).toBe(EApiErrorCode.WorkingCompanyChanged);
      expect(await app.prisma.fiscalYear.count()).toBe(0);
    });
  });
});
