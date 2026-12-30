import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditSource,
  ECompanyStatus,
} from '@finny/shared';
import { CompanyRole, EmployeeStatus, SessionEndReason, User, UserStatus } from '@prisma/client';
import {
  findBrokenAuditLine,
  IAuditLine,
  IJsonObject,
} from '../src/modules/audit-log/audit-log.rules';
import { AuditLogService } from '../src/modules/audit-log/audit-log.service';
import {
  createCompany,
  createUser,
  grantRole,
  IGroup,
  openSession,
  setUpGroup,
  signIn,
} from './support/actors';
import {
  CONTROL_SUBJECT,
  LOCKED,
  RESIGNED,
  RUN_BY,
  SIGNER_IS_TARGET,
  TEMP_PASSWORD_SUBJECT,
  useAdminCommand,
} from './support/admin-command';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';

const HOUR = 3_600_000;
const YESTERDAY = new Date(Date.now() - 24 * HOUR);
const NEXT_MONTH = new Date(Date.now() + 30 * 24 * HOUR);
const MAX_ATTEMPTS = Number(process.env.LOGIN_MAX_ATTEMPTS);
const USER_IP = '203.0.113.93';
const alreadyAt = (companies: string): string =>
  `Người được giao đã giữ vai trò này tại ${companies}. Hãy kiểm tra lại văn bản`;
const holding = (name: string, roles: string): string =>
  `${name} còn giữ vai trò ${roles}. Hãy bổ sung văn bản ghi các vai trò cần gỡ`;

/**
 * FIN-01 QT-48 d, Bảng 3.4, story US-18: the administration command gives the director role, the
 * only way to do so after the setup (QT-45.3 d).
 */
describe('FIN-01 QT-48: the administration command, giving the director role (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  /** CL: Manager and Requester at Mindra, the one the document is about unless a test says so. */
  let strategist: User;
  let admin: User;
  let ceo: User;
  let director: User;

  const command = useAdminCommand(
    () => app,
    () => ({
      job: 'assign-ceo',
      runBy: RUN_BY,
      signedBy: ceo.name,
      documentNo: '12/2027',
      documentDate: '2027-01-04',
      email: strategist.email,
      companies: ['MDR'],
    }),
  );
  const { run, expectStop, readAll, mailsTo, forgetMails, reload, act } = command;
  const given = (name: string, companies = 'Mindra', documentNo = '12/2027') => ({
    lines: [
      `Đã gán vai trò Tổng giám đốc cho ${name} tại ${companies} theo văn bản số ${documentNo}`,
    ],
    exitCode: 0,
  });
  const directorRows = (user: User) =>
    app.prisma.userCompanyRole.findMany({
      where: { userId: user.id, role: CompanyRole.CEO },
      orderBy: { companyId: 'asc' },
      select: { companyId: true, assignedById: true },
    });
  const linesAfter = async (seq: number) =>
    app.prisma.auditLog.findMany({ where: { seq: { gt: seq } }, orderBy: { seq: 'asc' } });
  const lastSeq = async (): Promise<number> =>
    (await app.prisma.auditLog.findFirstOrThrow({ orderBy: { seq: 'desc' } })).seq;
  const rename = (role: CompanyRole, displayName: string) =>
    app.prisma.companyRoleDefinition.update({ where: { code: role }, data: { displayName } });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    app.refusedAddresses.clear();
    group = await setUpGroup(app);
    ({
      strategyHead: strategist,
      administrator: admin,
      ceoHoanLong: ceo,
      directorMindra: director,
    } = group.people);
  });

  afterEach(() => command.settled());

  afterAll(() => app.close());

  describe('when the document and the account are in order', () => {
    it('H01 gives the role at the named company, keeps the others and ends the sessions', async () => {
      await openSession(app, strategist.email);
      const before = await app.prisma.userCompanyRole.findMany({
        where: { userId: strategist.id },
        select: { companyId: true, role: true },
      });

      expect(await run()).toEqual(given(strategist.name));

      expect(await directorRows(strategist)).toEqual([
        { companyId: group.mindra.id, assignedById: null },
      ]);
      expect(
        await app.prisma.userCompanyRole.findMany({
          where: { userId: strategist.id, role: { not: CompanyRole.CEO } },
          select: { companyId: true, role: true },
        }),
      ).toEqual(expect.arrayContaining(before));
      const sessions = await app.prisma.session.findMany({ where: { userId: strategist.id } });
      expect(sessions.length).toBeGreaterThan(0);
      for (const session of sessions) {
        expect(session.endedAt).not.toBeNull();
        expect(session).toMatchObject({
          endReason: SessionEndReason.ROLE_CHANGED,
          endedById: null,
        });
      }
      expect(mailsTo(strategist.email, TEMP_PASSWORD_SUBJECT)).toHaveLength(0);
      expect(await app.prisma.adminCommandRun.findMany()).toMatchObject([
        {
          documentNo: '12/2027',
          signedBy: ceo.name,
          runBy: RUN_BY,
          job: 'assign-ceo',
          targetUserId: strategist.id,
          companyIds: [group.mindra.id],
        },
      ]);
      // Step 6: the person signs in again and works under the new role.
      expect((await signIn(app, strategist.email)).status).toBe(200);
    });

    it('H02 tells every active director but the new one, in the words of Bảng 3.3a', async () => {
      const lockedDirector = await createUser(app, { name: 'TGĐ đã khóa' });
      await grantRole(app, lockedDirector.id, group.hoanLong.id, CompanyRole.CEO);
      await app.prisma.user.update({
        where: { id: lockedDirector.id },
        data: { status: UserStatus.LOCKED },
      });

      expect((await run()).exitCode).toBe(0);

      const notices = app.outbox.filter((mail) => mail.subject === CONTROL_SUBJECT);
      expect(notices.map((mail) => mail.to).sort()).toEqual([ceo.email, director.email].sort());
      expect(notices[0]?.text).toMatch(
        /^Đội phát triển, người chạy lệnh Kỹ sư trực, vừa gán vai trò Tổng giám đốc cho Trưởng bộ phận chiến lược tại Mindra theo văn bản số 12\/2027 ngày 04\/01\/2027 lúc \d{2}:\d{2} \d{2}\/\d{2}\/\d{4}\. Hãy xem lại nếu việc này không theo chỉ đạo$/,
      );
    });

    it('H03 writes the line a role given on screen writes, with who ran it and the document', async () => {
      const seq = await lastSeq();

      await run();

      const added = await linesAfter(seq);
      expect(added).toHaveLength(1);
      expect(added[0]).toMatchObject({
        action: EAuditAction.Create,
        source: EAuditSource.AdminCommand,
        actorId: null,
        runBy: 'Kỹ sư trực, văn bản 12/2027 ngày 04/01/2027',
        module: EAuditModule.Fin01,
        objectType: EAuditObjectType.UserCompanyRole,
        objectId: `${strategist.id}:${group.mindra.id}`,
        companyId: group.mindra.id,
        after: expect.objectContaining({ assignedRoles: [CompanyRole.CEO] }) as unknown,
      });
      // As for a role given on screen, a creation keeps no `before`: `after` tells it all.
      expect(added[0]?.before).toBeNull();
      const roles = (value: unknown): string[] =>
        [...((value as { roles?: string[] } | null)?.roles ?? [])].sort();
      expect(roles(added[0]?.after)).toEqual(
        [CompanyRole.CEO, CompanyRole.MANAGER, CompanyRole.REQUESTER].sort(),
      );
      const lines = (await app.prisma.auditLog.findMany({ orderBy: { seq: 'asc' } })).map(
        (line): IAuditLine => ({
          ...line,
          action: line.action as EAuditAction,
          objectType: line.objectType as EAuditObjectType,
          before: line.before as IJsonObject | null,
          after: line.after as IJsonObject | null,
        }),
      );
      expect(findBrokenAuditLine(lines, '')).toBeNull();
    });

    it('H04 gives it at every named company and names them all', async () => {
      const seq = await lastSeq();

      expect(await run({ companies: ['HL', 'MDR'] })).toEqual(
        given(strategist.name, 'Hoàn Long, Mindra'),
      );

      expect((await directorRows(strategist)).map(({ companyId }) => companyId).sort()).toEqual(
        [group.hoanLong.id, group.mindra.id].sort(),
      );
      for (const recipient of [ceo, director]) {
        expect(mailsTo(recipient.email, CONTROL_SUBJECT)).toHaveLength(1);
        expect(mailsTo(recipient.email, CONTROL_SUBJECT)[0]?.text).toContain(
          'tại Hoàn Long, Mindra theo văn bản',
        );
      }
      expect((await linesAfter(seq)).map(({ companyId }) => companyId)).toEqual([
        group.hoanLong.id,
        group.mindra.id,
      ]);
    });

    it('H05 gives it to someone with no role and no employee record, and sets the default company', async () => {
      const newcomer = await createUser(app, { name: 'Người mới' });
      const seq = await lastSeq();

      expect(await run({ email: newcomer.email, companies: ['HL', 'MDR'] })).toEqual(
        given('Người mới', 'Hoàn Long, Mindra'),
      );

      expect(await directorRows(newcomer)).toHaveLength(2);
      expect((await reload(newcomer)).defaultCompanyId).toBe(group.hoanLong.id);
      const added = await linesAfter(seq);
      expect(added).toHaveLength(3);
      expect(added.find(({ objectType }) => objectType === EAuditObjectType.User)).toMatchObject({
        action: EAuditAction.Update,
        objectId: newcomer.id,
        source: EAuditSource.AdminCommand,
        before: { defaultCompanyId: null },
        after: { defaultCompanyId: group.hoanLong.id },
      });
    });

    it('H06 gives it at an inactive company, which stays inactive (QT-16.3 a)', async () => {
      const x = await createCompany(app, {
        code: 'X',
        name: 'Công ty X',
        status: ECompanyStatus.Inactive,
      });

      expect(await run({ companies: ['X'] })).toEqual(given(strategist.name, 'Công ty X'));
      expect((await app.prisma.company.findUniqueOrThrow({ where: { id: x.id } })).status).toBe(
        ECompanyStatus.Inactive,
      );
    });

    it('H07 names a renamed role by its display name, and the notice adds the original one', async () => {
      await rename(CompanyRole.CEO, 'Giám đốc điều hành');

      expect(await run()).toEqual({
        lines: [
          'Đã gán vai trò Giám đốc điều hành cho Trưởng bộ phận chiến lược tại Mindra theo văn bản số 12/2027',
        ],
        exitCode: 0,
      });
      expect(mailsTo(ceo.email, CONTROL_SUBJECT)[0]?.text).toContain(
        'vừa gán vai trò Giám đốc điều hành (Tổng giám đốc) cho Trưởng bộ phận chiến lược tại Mindra',
      );
    });

    it('E02 lets an accounting role elsewhere and the cashier role here be (QT-27 c)', async () => {
      await grantRole(app, strategist.id, group.hoanLong.id, CompanyRole.ACCOUNTANT);
      await grantRole(app, strategist.id, group.mindra.id, CompanyRole.CASHIER);

      expect(await run()).toEqual(given(strategist.name));
    });

    it('E03 gives it to a temporarily locked account, and leaves the temporary lock', async () => {
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
        await signIn(app, strategist.email, { ip: USER_IP, password: 'Wrong-passw0rd' });
      }
      await forgetMails();
      const counters = await app.prisma.loginFailureCounter.findMany();

      expect(await run()).toEqual(given(strategist.name));

      expect(await app.prisma.loginFailureCounter.findMany()).toEqual(counters);
      expect((await signIn(app, strategist.email, { ip: USER_IP })).status).not.toBe(200);
    });
  });

  describe('when something goes wrong while it runs', () => {
    it('E01 gives the role once when two documents reach one person together', async () => {
      for (let round = 0; round < 4; round += 1) {
        await app.prisma.userCompanyRole.deleteMany({
          where: { userId: strategist.id, role: CompanyRole.CEO },
        });
        const numbers = [`A${round}/2027`, `B${round}/2027`];

        const reports = await Promise.all(numbers.map((documentNo) => run({ documentNo })));

        expect(reports.map(({ exitCode }) => exitCode).sort()).toEqual([0, 1]);
        const loser = reports.findIndex(({ exitCode }) => exitCode === 1);
        expect(reports[loser]?.lines).toEqual([alreadyAt('Mindra')]);
        expect(
          await app.prisma.adminCommandRun.count({ where: { documentNo: numbers[loser] } }),
        ).toBe(0);
        expect(await directorRows(strategist)).toHaveLength(1);
      }
    });

    it('E07 saves nothing when the save fails half-way, and runs again under the same document', async () => {
      const newcomer = await createUser(app, { name: 'Người mới' });
      const before = await readAll();
      const failing = jest
        .spyOn(app.get(AuditLogService), 'record')
        .mockRejectedValueOnce(new Error('audit log unavailable'));

      await expect(run({ email: newcomer.email })).rejects.toThrow('audit log unavailable');
      failing.mockRestore();

      expect(await readAll()).toEqual(before);
      expect(await run({ email: newcomer.email })).toEqual(given('Người mới'));
    });
  });

  describe('when it stops', () => {
    it('R01 refuses a locked account (3f)', async () => {
      const qt = await openSession(app, admin.email, { companyId: group.mindra.id });
      expect((await act(qt, strategist, 'lock')).status).toBe(200);
      await forgetMails();

      await expectStop({}, [LOCKED]);
    });

    it('R02 refuses a role already held at a named company, and gives it nowhere (3f)', async () => {
      await grantRole(app, strategist.id, group.mindra.id, CompanyRole.CEO);

      await expectStop({}, [alreadyAt('Mindra')]);
      await expectStop({ companies: ['HL', 'MDR'] }, [alreadyAt('Mindra')]);
    });

    it('R03 names the roles that must go first, by their display names (3e)', async () => {
      const { chiefAccountant } = group.people;
      const onlyHoanLong = await createUser(app, { name: 'Chỉ quản trị Hoàn Long' });
      await grantRole(app, onlyHoanLong.id, group.hoanLong.id, CompanyRole.COMPANY_ADMIN);

      await expectStop({ email: chiefAccountant.email }, [
        holding('Kế toán trưởng', 'Kế toán, Kế toán trưởng'),
      ]);
      await rename(CompanyRole.ACCOUNTANT, 'Kế toán viên');
      await expectStop({ email: chiefAccountant.email }, [
        holding('Kế toán trưởng', 'Kế toán viên, Kế toán trưởng'),
      ]);
      await expectStop({ email: admin.email }, [holding('Quản trị viên', 'Quản trị')]);
      await expectStop({ email: onlyHoanLong.email }, [
        holding('Chỉ quản trị Hoàn Long', 'Quản trị'),
      ]);
    });

    it('R04 refuses someone leaving a named company, or gone from every one (3f)', async () => {
      await app.prisma.employee.updateMany({
        where: { userId: strategist.id, companyId: group.mindra.id },
        data: { resignationDate: NEXT_MONTH },
      });
      await expectStop({}, [RESIGNED]);

      const gone = await createUser(app, { name: 'Người đã nghỉ việc' });
      const department = await app.prisma.department.findFirstOrThrow({
        where: { companyId: group.hoanLong.id },
      });
      await app.prisma.employee.create({
        data: {
          companyId: group.hoanLong.id,
          departmentId: department.id,
          userId: gone.id,
          code: 'NV095',
          fullName: gone.name,
          status: EmployeeStatus.RESIGNED,
          resignationDate: YESTERDAY,
        },
      });
      await expectStop({ email: gone.email }, [RESIGNED]);
    });

    it('R05 refuses a document signed by the one it is about (3b)', async () => {
      await expectStop({ signedBy: strategist.name }, [SIGNER_IS_TARGET]);
    });

    it('R06 does not take a reason the director role does not ask for (question 7)', async () => {
      await expectStop({ adminsUnavailable: 'forgot-password' }, [
        expect.stringContaining('--admins-unavailable'),
        expect.stringContaining('Usage:'),
      ]);
    });
  });
});
