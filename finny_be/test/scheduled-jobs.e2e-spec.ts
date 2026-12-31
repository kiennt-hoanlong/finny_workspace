import { EAuditAction, EAuditObjectType, EAuditSource, EEmployeeStatus } from '@finny/shared';
import { CompanyRole, UserStatus } from '@prisma/client';
import { composeSystemAuditContext } from '../src/common/decorators/audit-context.decorator';
import { addDays, addMonths, calendarDateOf, firstOfMonth } from '../src/common/rules/calendar';
import {
  findBrokenAuditLine,
  IAuditLine,
  IJsonObject,
} from '../src/modules/audit-log/audit-log.rules';
import { AuditLogService } from '../src/modules/audit-log/audit-log.service';
import { JobRunnerService } from '../src/modules/scheduler/job-runner.service';
import { MonthlyReportJobService } from '../src/modules/scheduler/monthly-report-job.service';
import { ResignationJobService } from '../src/modules/scheduler/resignation-job.service';
import { RetentionJobService } from '../src/modules/scheduler/retention-job.service';
import { SessionsService } from '../src/modules/sessions/sessions.service';
import { grantRole, IGroup, openSession, setUpGroup, SETUP_SAMPLE } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { addPriorLeaver } from './support/prior-leavers';
import { versionOf } from './support/versions';

const day = (date: string): Date => new Date(`${date}T00:00:00.000Z`);

/**
 * A moment of the next month in Viet Nam, whose report is about the current one. A number of days
 * from now is not: on 31 December, 32 days later is already in February.
 */
const nextMonth = (): Date => day(addMonths(firstOfMonth(calendarDateOf(new Date())), 1));

/**
 * The jobs Finny runs on its own (FIN-01 system-jobs), called directly with the moment they run
 * at: the order of the 00:00 job and what it does to a person (QT-43.2 to QT-43.6), the 02:00 job
 * (QT-49 to QT-49b, QT-21b), the monthly report (QT-46.2) and one process at a time (QT-43.6 d).
 */
describe('Scheduled jobs (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  const today = calendarDateOf(new Date());
  const yesterday = addDays(today, -1);

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    app.outbox.length = 0;
  });

  afterAll(() => app.close());

  const recordOf = (code: string, companyId: string) =>
    app.prisma.employee.findFirstOrThrow({ where: { code, companyId } });

  const resignOn = async (code: string, companyId: string, date: string) => {
    const record = await recordOf(code, companyId);
    await app.prisma.employee.update({
      where: { id: record.id },
      data: { resignationDate: day(date) },
    });
    return record;
  };

  const runMidnight = () => app.get(ResignationJobService).run(new Date());

  it('turns a record resigned the day after, locks the account, ends its sessions and mails it (H35)', async () => {
    const qc = await resignOn('NV012', group.mindra.id, yesterday);
    await openSession(app, SETUP_SAMPLE.people.qcHead.email);

    await runMidnight();

    const record = await app.prisma.employee.findUniqueOrThrow({ where: { id: qc.id } });
    expect(record.status).toBe(EEmployeeStatus.Resigned);
    expect(record.resignationProcessedAt).not.toBeNull();
    const user = await app.prisma.user.findUniqueOrThrow({ where: { id: group.people.qcHead.id } });
    expect(user.status).toBe(UserStatus.LOCKED);
    expect(await app.prisma.session.count({ where: { userId: user.id, endedAt: null } })).toBe(0);
    const audit = await app.prisma.auditLog.count({
      where: { source: EAuditSource.Schedule, objectId: qc.id },
    });
    expect(audit).toBeGreaterThan(0);
  });

  it('keeps a working record working through its last day (QT-43)', async () => {
    const qc = await resignOn('NV012', group.mindra.id, today);

    await runMidnight();

    expect((await app.prisma.employee.findUniqueOrThrow({ where: { id: qc.id } })).status).toBe(
      EEmployeeStatus.Active,
    );
  });

  it('does nothing twice when it runs again, nor when two processes run it (E05)', async () => {
    await resignOn('NV012', group.mindra.id, yesterday);

    await Promise.all([
      app.get(JobRunnerService).run('00:00', runMidnight),
      app.get(JobRunnerService).run('00:00', runMidnight),
    ]);
    await runMidnight();

    const locks = await app.prisma.notificationOutbox.count({
      where: { kind: 'ACCOUNT_LOCKED', recipientUserIds: { has: group.people.qcHead.id } },
    });
    expect(locks).toBe(1);
  });

  it('catches up a day it missed (E07)', async () => {
    const qc = await resignOn('NV012', group.mindra.id, addDays(today, -3));

    await runMidnight();

    expect((await app.prisma.employee.findUniqueOrThrow({ where: { id: qc.id } })).status).toBe(
      EEmployeeStatus.Resigned,
    );
  });

  it('keeps the account of someone still working elsewhere and takes the roles of the company left (H36)', async () => {
    const chief = group.people.chiefAccountant;
    const department = await app.prisma.department.findFirstOrThrow({
      where: { companyId: group.mindra.id },
    });
    await app.prisma.employee.create({
      data: {
        companyId: group.mindra.id,
        code: 'NV099',
        fullName: chief.name,
        userId: chief.id,
        departmentId: department.id,
      },
    });
    await app.prisma.company.update({
      where: { id: group.hoanLong.id },
      data: { chiefAccountantId: chief.id },
    });
    const roles = await app.prisma.userCompanyRole.findMany({
      where: { userId: chief.id, companyId: group.hoanLong.id },
      select: { role: true },
    });
    await resignOn('NV002', group.hoanLong.id, yesterday);

    await runMidnight();

    const user = await app.prisma.user.findUniqueOrThrow({ where: { id: chief.id } });
    expect(user.status).toBe(UserStatus.ACTIVE);
    const left = await app.prisma.userCompanyRole.findMany({
      where: { userId: chief.id, companyId: group.hoanLong.id },
      select: { role: true },
    });
    expect(left.map(({ role }) => role)).toEqual(
      roles.some(({ role }) => role === CompanyRole.CHIEF_ACCOUNTANT)
        ? [CompanyRole.CHIEF_ACCOUNTANT]
        : [],
    );
  });

  it('brings a record back first, so a person leaving one company and returning to another stays open (H38)', async () => {
    const sales = group.people.salesHead;
    const hlRecord = await recordOf('NV004', group.hoanLong.id);
    const department = await app.prisma.department.findFirstOrThrow({
      where: { companyId: group.mindra.id },
    });
    const mdrRecord = await app.prisma.employee.create({
      data: {
        companyId: group.mindra.id,
        code: 'NV098',
        fullName: sales.name,
        userId: sales.id,
        departmentId: department.id,
        status: EEmployeeStatus.Resigned,
        resignationDate: day(addDays(today, -30)),
        resignationProcessedAt: new Date(),
        rehireDate: day(today),
      },
    });
    await app.prisma.employee.update({
      where: { id: hlRecord.id },
      data: { resignationDate: day(yesterday) },
    });

    await runMidnight();

    expect(
      (await app.prisma.employee.findUniqueOrThrow({ where: { id: mdrRecord.id } })).status,
    ).toBe(EEmployeeStatus.Active);
    expect((await app.prisma.user.findUniqueOrThrow({ where: { id: sales.id } })).status).toBe(
      UserStatus.ACTIVE,
    );
  });

  it('locks the last administrator anyway and tells each director once, listing the companies (H40)', async () => {
    const admin = group.people.administrator;
    await resignOn('NV004', group.mindra.id, yesterday);
    await app.prisma.userCompanyRole.deleteMany({
      where: { role: CompanyRole.COMPANY_ADMIN, userId: { not: admin.id } },
    });

    await runMidnight();

    expect((await app.prisma.user.findUniqueOrThrow({ where: { id: admin.id } })).status).toBe(
      UserStatus.LOCKED,
    );
    const notices = await app.prisma.notificationOutbox.findMany({
      where: { kind: 'CONTROL_COMPANY_LOST_LAST_HOLDER' },
      select: { recipientUserIds: true },
    });
    const recipients = notices.flatMap(({ recipientUserIds }) => recipientUserIds);
    expect(new Set(recipients).size).toBe(recipients.length);
    expect(recipients).not.toContain(admin.id);
  });

  it('leaves the record of a prior leaver as it is, and settles the others (US-09 H55)', async () => {
    const priorLeaverId = await addPriorLeaver(app, group);
    const added = await app.prisma.employee.findUniqueOrThrow({ where: { id: priorLeaverId } });
    const qc = await resignOn('NV012', group.mindra.id, yesterday);
    app.outbox.length = 0;

    await runMidnight();
    await runMidnight();
    await app.get(ResignationJobService).run(new Date(Date.now() + 24 * 60 * 60 * 1000));

    expect(await app.prisma.employee.findUniqueOrThrow({ where: { id: priorLeaverId } })).toEqual(
      added,
    );
    expect(
      await app.prisma.auditLog.count({
        where: { source: EAuditSource.Schedule, objectId: priorLeaverId },
      }),
    ).toBe(0);
    const user = await app.prisma.user.findUniqueOrThrow({ where: { id: group.people.qcHead.id } });
    expect(user.status).toBe(UserStatus.LOCKED);
    expect(await recordOf('NV012', group.mindra.id)).toMatchObject({
      id: qc.id,
      status: EEmployeeStatus.Resigned,
    });
    const notices = await app.prisma.notificationOutbox.findMany({ select: { payload: true } });
    expect(JSON.stringify(notices)).not.toContain(added.code);
    expect(JSON.stringify(notices)).not.toContain(added.fullName);
  });

  it('removes the oldest audit lines only, and the lines left still check (H45, QT-49b)', async () => {
    const auditLog = app.get(AuditLogService);
    const before = await app.prisma.auditLog.count();

    await app.prisma.$transaction((tx) =>
      auditLog.purgeBefore(
        tx,
        composeSystemAuditContext(EAuditSource.Schedule),
        new Date(Date.now() + 1000),
      ),
    );

    const lines = await app.prisma.auditLog.findMany({ orderBy: { seq: 'asc' } });
    expect(before).toBeGreaterThan(0);
    expect(lines).toHaveLength(1);
    const [purge] = lines;
    const { lastDeletedHash } = purge?.after as { lastDeletedHash: string };
    expect(purge?.action).toBe(EAuditAction.RetentionPurge);
    // The kind of data removed (FIN-21, table 4.1 row 6), by the system on its schedule.
    expect(purge).toMatchObject({
      objectType: EAuditObjectType.AuditLog,
      actorId: null,
      source: EAuditSource.Schedule,
      before: null,
    });
    const chain: IAuditLine[] = lines.map((line) => ({
      ...line,
      action: line.action as EAuditAction,
      objectType: line.objectType as EAuditObjectType,
      before: line.before as IJsonObject | null,
      after: line.after as IJsonObject | null,
    }));
    expect(findBrokenAuditLine(chain, lastDeletedHash)).toBeNull();
  });

  it('refuses any other removal of an audit line (QT-49b c)', async () => {
    await expect(app.prisma.auditLog.deleteMany({})).rejects.toThrow(/append only/);
  });

  it('removes login attempts past 2 years and keeps the rest (H44)', async () => {
    await app.prisma.loginAttempt.createMany({
      data: [
        {
          attemptedAt: new Date('2020-01-01T00:00:00Z'),
          result: 'FAILED',
          failureReason: 'WRONG_PASSWORD',
          ip: '10.0.0.1',
        },
        {
          attemptedAt: new Date(),
          result: 'FAILED',
          failureReason: 'WRONG_PASSWORD',
          ip: '10.0.0.1',
        },
      ],
    });

    await app.get(RetentionJobService).run(new Date());

    expect(await app.prisma.loginAttempt.count({ where: { ip: '10.0.0.1' } })).toBe(1);
  });

  it('removes a session a year after its twelfth hour, not after its last use (QT-49a b, issue #126)', async () => {
    // 08:00 to 20:00 on 12/01/2027 in Viet Nam, last used at 10:00.
    const { id: userId } = group.people.qcHead;
    const { id } = await app.prisma.session.create({
      data: {
        userId,
        refreshTokenHash: 'a'.repeat(64),
        createdAt: new Date('2027-01-12T01:00:00.000Z'),
        lastActivityAt: new Date('2027-01-12T03:00:00.000Z'),
        expiresAt: new Date('2027-01-12T13:00:00.000Z'),
      },
    });
    const isKept = async (): Promise<boolean> =>
      (await app.prisma.session.count({ where: { id } })) === 1;

    // Within the year, though more than a year and thirty minutes after the last use.
    await app.get(RetentionJobService).run(new Date('2028-01-12T12:59:00.000Z'));
    expect(await isKept()).toBe(true);

    // 02:00 on 13/01/2028 in Viet Nam.
    await app.get(RetentionJobService).run(new Date('2028-01-12T19:00:00.000Z'));
    expect(await isKept()).toBe(false);
  });

  it('counts the year from the twelfth hour when the session is ended long after it (QT-49a b)', async () => {
    // 08:00 to 20:00 on 12/01/2027 in Viet Nam, never logged out; a role assigned on 01/06/2027
    // ends every session of the user, this one too.
    const { id: userId } = group.people.qcHead;
    const endedAt = new Date('2027-06-01T03:00:00.000Z');
    const { id } = await app.prisma.session.create({
      data: {
        userId,
        refreshTokenHash: 'b'.repeat(64),
        createdAt: new Date('2027-01-12T01:00:00.000Z'),
        lastActivityAt: new Date('2027-01-12T03:00:00.000Z'),
        expiresAt: endedAt,
        endedAt,
        endReason: 'ROLE_CHANGED',
      },
    });
    const isKept = async (): Promise<boolean> =>
      (await app.prisma.session.count({ where: { id } })) === 1;

    await app.get(RetentionJobService).run(new Date('2028-01-12T12:59:00.000Z'));
    expect(await isKept()).toBe(true);

    await app.get(RetentionJobService).run(new Date('2028-01-12T19:00:00.000Z'));
    expect(await isKept()).toBe(false);
  });

  it('erases the personal numbers of a record resigned for good, keeping its code and name (H47)', async () => {
    const qc = await recordOf('NV012', group.mindra.id);
    await app.prisma.employee.update({
      where: { id: qc.id },
      data: {
        status: EEmployeeStatus.Resigned,
        hireDate: day('2005-01-01'),
        resignationDate: day('2010-01-20'),
        resignationProcessedAt: new Date(),
        citizenId: 'v1:a:b:c',
        citizenIdHash: 'hash',
      },
    });

    await app.get(RetentionJobService).run(new Date());

    const erased = await app.prisma.employee.findUniqueOrThrow({ where: { id: qc.id } });
    expect(erased).toMatchObject({
      code: 'NV012',
      citizenId: null,
      citizenIdHash: null,
    });
    expect(erased.personalDataErasedAt).not.toBeNull();
  });

  it('erases the numbers of a prior leaver by the last working day entered (US-09 E45)', async () => {
    const pastId = await addPriorLeaver(app, group, {
      citizenId: '001190012345',
      personalTaxCode: '8123456789',
      socialInsuranceNo: '0123456789',
      resignationDate: `${Number(today.slice(0, 4)) - 11}-11-30`,
    });
    const recentId = await addPriorLeaver(app, group, {
      code: 'NV0020',
      citizenId: '001190054321',
    });

    await app.get(RetentionJobService).run(new Date());

    expect(await app.prisma.employee.findUniqueOrThrow({ where: { id: pastId } })).toMatchObject({
      code: 'NV0019',
      fullName: 'Hoàng Thị Lụa',
      citizenId: null,
      personalTaxCode: null,
      socialInsuranceNo: null,
    });
    // One line, naming no module (FIN-21, table 4.1 row 5, v2.51).
    expect(
      await app.prisma.auditLog.findMany({
        where: { action: EAuditAction.RetentionPurge, objectId: pastId },
        select: { module: true },
      }),
    ).toEqual([{ module: null }]);
    const recent = await app.prisma.employee.findUniqueOrThrow({ where: { id: recentId } });
    expect(recent.citizenId).not.toBeNull();
    expect(recent.personalDataErasedAt).toBeNull();
  });

  it('names an ordinary record without a citizen id in the report, not a prior leaver still resigned (US-09 H58, H59)', async () => {
    const id = await addPriorLeaver(app, group);
    const linesOfReport = async (at: Date): Promise<string> => {
      await app.get(MonthlyReportJobService).run(at);
      const reports = await app.prisma.notificationOutbox.findMany({
        where: { kind: 'MONTHLY_REPORT' },
        select: { payload: true },
      });
      await app.prisma.notificationOutbox.deleteMany();
      await app.prisma.monthlyReportRun.deleteMany();
      // The line of the record added this month names it too: only the ones to look at count.
      return reports
        .flatMap(({ payload }) => (payload as { lines: string[] }).lines)
        .filter((line) => line.includes('CCCD'))
        .join('\n');
    };

    const whileResigned = await linesOfReport(nextMonth());
    await app.prisma.employee.update({ where: { id }, data: { rehireDate: day(today) } });
    await runMidnight();
    const onceBack = await linesOfReport(nextMonth());

    expect(whileResigned).toContain('NV012');
    expect(whileResigned).not.toContain('NV0019');
    expect(onceBack).toContain('NV0019');
  });

  it('sends the report of last month once per company, to its director (H48, QT-46.3 f)', async () => {
    const job = app.get(MonthlyReportJobService);

    await job.run(nextMonth());
    await job.run(nextMonth());

    const reports = await app.prisma.notificationOutbox.findMany({
      where: { kind: 'MONTHLY_REPORT' },
      select: { recipientUserIds: true },
    });
    expect(await app.prisma.monthlyReportRun.count()).toBe(2);
    expect(reports.flatMap(({ recipientUserIds }) => recipientUserIds)).toEqual(
      expect.arrayContaining([group.people.ceoHoanLong.id, group.people.directorMindra.id]),
    );
  });

  it('FIN-21 US-01 keeps logins and logouts out of the report (rows 12 and 24 of the logged actions)', async () => {
    const ceo = await openSession(app, SETUP_SAMPLE.people.ceoHoanLong.email);
    expect((await app.api.post('/auth/logout', { token: ceo.token })).status).toBe(204);
    expect(await app.prisma.auditLog.count({ where: { action: EAuditAction.Logout } })).toBe(1);
    // The first day of the month after this one, in Viet Nam: the run that reports this month.
    const [year, month] = new Date(Date.now() + 7 * 60 * 60 * 1000)
      .toISOString()
      .split('-')
      .map(Number) as [number, number];
    const firstOfNextMonth = new Date(Date.UTC(year, month, 1, 0, 30) - 7 * 60 * 60 * 1000);

    await app.get(MonthlyReportJobService).run(firstOfNextMonth);

    const reports = await app.prisma.notificationOutbox.findMany({
      where: { kind: 'MONTHLY_REPORT' },
      select: { payload: true },
    });
    const lines = reports.flatMap(({ payload }) => (payload as { lines: string[] }).lines);
    expect(reports.length).toBeGreaterThan(0);
    expect(lines.filter((line) => /logout|login|đăng xuất|đăng nhập/i.test(line))).toEqual([]);
  });

  it('names the change and the record in the report, a name exactly as typed (H48, H30, E33)', async () => {
    const qc = await resignOn('NV012', group.mindra.id, yesterday);
    await runMidnight();
    const hr = await openSession(app, SETUP_SAMPLE.people.hrHead.email, {
      companyId: group.mindra.id,
    });
    await app.prisma.employee.update({ where: { id: qc.id }, data: { fullName: '<b>Thu</b>' } });
    const back = await app.api.post(`/employees/${qc.id}/rehire`, {
      token: hr.token,
      companyId: hr.companyId,
      body: {
        date: null,
        isResignationMistaken: true,
        citizenId: null,
        acknowledged: ['RESIGNATION_MISTAKEN'],
        updatedAt: await versionOf(app, 'employee', qc.id),
      },
    });
    expect(back.status).toBe(200);

    await app.get(MonthlyReportJobService).run(nextMonth());

    const reports = await app.prisma.notificationOutbox.findMany({
      where: { kind: 'MONTHLY_REPORT' },
      select: { payload: true },
    });
    const lines = reports.flatMap(({ payload }) => (payload as { lines: string[] }).lines);
    expect(lines).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/làm việc lại với ô Ghi nhầm ngày nghỉ việc · NV012 <b>Thu<\/b>$/),
        expect.stringMatching(/Hệ thống · nhân viên nghỉ việc · NV012 <b>Thu<\/b>$/),
      ]),
    );
  });

  it('names the department whose HR mark and name changed in the report (H78, QT-17 h)', async () => {
    const hr = await openSession(app, SETUP_SAMPLE.people.hrHead.email, {
      companyId: group.hoanLong.id,
    });
    const department = await app.prisma.department.findFirstOrThrow({
      where: { companyId: group.hoanLong.id, isHrDepartment: true },
    });
    const head = await app.prisma.employee.findFirstOrThrow({
      where: { companyId: group.hoanLong.id, userId: department.headUserId },
    });
    const edit = async (body: Record<string, unknown>): Promise<void> => {
      const { updatedAt } = await app.prisma.department.findUniqueOrThrow({
        where: { id: department.id },
      });
      const reply = await app.api.patch(`/departments/${department.id}`, {
        token: hr.token,
        companyId: hr.companyId,
        body: {
          name: department.name,
          parentId: department.parentId,
          headEmployeeId: head.id,
          isHrDepartment: true,
          updatedAt: updatedAt.toISOString(),
          ...body,
        },
      });
      expect(reply.status).toBe(200);
    };
    await edit({ isHrDepartment: false });
    await edit({ isHrDepartment: true, name: 'Phòng Nhân sự' });

    await app.get(MonthlyReportJobService).run(nextMonth());

    const reports = await app.prisma.notificationOutbox.findMany({
      where: { kind: 'MONTHLY_REPORT' },
      select: { payload: true },
    });
    const lines = reports.flatMap(({ payload }) => (payload as { lines: string[] }).lines);
    expect(lines).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/bỏ dấu Bộ phận Nhân sự · NS Phòng Nhân sự$/),
        expect.stringMatching(/đổi tên phòng ban, đặt dấu Bộ phận Nhân sự · NS Phòng Nhân sự$/),
      ]),
    );
  });

  it('leaves the person as they were when settling them fails, logs it, and settles them next run (E06)', async () => {
    const qc = await resignOn('NV012', group.mindra.id, yesterday);
    const person = group.people.qcHead.id;
    const rolesBefore = await app.prisma.userCompanyRole.count({ where: { userId: person } });
    // Ending the sessions happens only while settling a person, inside its transaction.
    const failing = jest
      .spyOn(app.get(SessionsService), 'endAllOf')
      .mockRejectedValueOnce(new Error('sessions unavailable'));

    await app.get(JobRunnerService).run('00:00', runMidnight);
    failing.mockRestore();

    const record = await app.prisma.employee.findUniqueOrThrow({ where: { id: qc.id } });
    expect(record.resignationProcessedAt).toBeNull();
    expect((await app.prisma.user.findUniqueOrThrow({ where: { id: person } })).status).toBe(
      UserStatus.ACTIVE,
    );
    expect(await app.prisma.userCompanyRole.count({ where: { userId: person } })).toBe(rolesBefore);
    expect(await app.prisma.auditLog.count({ where: { action: EAuditAction.JobFailed } })).toBe(1);

    await app.get(JobRunnerService).run('00:00', runMidnight);

    expect((await app.prisma.user.findUniqueOrThrow({ where: { id: person } })).status).toBe(
      UserStatus.LOCKED,
    );
  });

  it('settles a person again when they resign a second time after working again (E20)', async () => {
    const qc = await resignOn('NV012', group.mindra.id, yesterday);
    const person = group.people.qcHead.id;
    await runMidnight();
    const hr = await openSession(app, SETUP_SAMPLE.people.hrHead.email, {
      companyId: group.mindra.id,
    });
    await app.api.post(`/employees/${qc.id}/rehire`, {
      token: hr.token,
      companyId: hr.companyId,
      body: {
        date: null,
        isResignationMistaken: true,
        citizenId: null,
        acknowledged: ['RESIGNATION_MISTAKEN'],
        updatedAt: await versionOf(app, 'employee', qc.id),
      },
    });
    expect(
      (await app.prisma.employee.findUniqueOrThrow({ where: { id: qc.id } }))
        .resignationProcessedAt,
    ).toBeNull();
    // The administrator unlocks the account by hand (QT-23.4a e).
    await app.prisma.user.update({
      where: { id: person },
      data: { status: UserStatus.ACTIVE, lockedAt: null },
    });
    await resignOn('NV012', group.mindra.id, yesterday);

    await runMidnight();

    const record = await app.prisma.employee.findUniqueOrThrow({ where: { id: qc.id } });
    expect(record.status).toBe(EEmployeeStatus.Resigned);
    expect(record.resignationProcessedAt).not.toBeNull();
    expect((await app.prisma.user.findUniqueOrThrow({ where: { id: person } })).status).toBe(
      UserStatus.LOCKED,
    );
  });

  it('lets one of two processes run a job (QT-43.6 d)', async () => {
    const runner = app.get(JobRunnerService);
    let runs = 0;
    const slow = async () => {
      runs += 1;
      await new Promise((resolve) => {
        setTimeout(resolve, 200);
      });
    };

    const results = await Promise.all([runner.run('test', slow), runner.run('test', slow)]);

    expect(results.sort()).toEqual([false, true]);
    expect(runs).toBe(1);
  });

  it('gives back no role and opens no account on a return to work (QT-23.4a e)', async () => {
    const qc = await resignOn('NV012', group.mindra.id, yesterday);
    await runMidnight();
    await app.prisma.employee.update({ where: { id: qc.id }, data: { rehireDate: day(today) } });
    await grantRole(app, group.people.hrHead.id, group.mindra.id, CompanyRole.MANAGER).catch(
      () => undefined,
    );

    await runMidnight();

    expect((await app.prisma.employee.findUniqueOrThrow({ where: { id: qc.id } })).status).toBe(
      EEmployeeStatus.Active,
    );
    expect(
      (await app.prisma.user.findUniqueOrThrow({ where: { id: group.people.qcHead.id } })).status,
    ).toBe(UserStatus.LOCKED);
  });
});
