import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditRejectionReason,
  EAuditSource,
  ECompanyRole,
  ECompanyStatus,
  EPermissionAction,
  ERecordHistoryChange,
  ERecordHistoryField,
  ERoleOptionBlock,
} from '@finny/shared';
import { CompanyRole, OutboxStatus, SessionEndReason, UserStatus } from '@prisma/client';
import { composeSystemAuditContext } from '../src/common/decorators/audit-context.decorator';
import { MailSendError } from '../src/mail/mail-transport';
import { MailService } from '../src/mail/mail.service';
import { AuditLogService } from '../src/modules/audit-log/audit-log.service';
import { NotificationsService } from '../src/modules/notifications/notifications.service';
import {
  allow,
  createCompany,
  createEmployee,
  grantRole,
  IGroup,
  ISession,
  openSession,
  PASSWORD,
  setUpGroup,
  waitFor,
} from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { readRoles, removeRoleUrl } from './support/roles';
import {
  companyRolesListSchema,
  recordHistoryPageSchema,
  roleMatrixPageSchema,
  roleMatrixSavedSchema,
  roleMatrixSchema,
} from './support/schemas';

const CONTROL_SUBJECT = 'Finny: thông báo kiểm soát';

describe('FIN-01 UC 4.9 and 4.11: roles and the permission matrix', () => {
  let app: ITestApp;
  let group: IGroup;
  /** The administrator, working in Mindra. */
  let qt: ISession;

  const rolesUrl = (userId: string, companyId: string) =>
    `/users/${userId}/company-roles/${companyId}`;
  const holds = async (userId: string, companyId: string, role: CompanyRole) =>
    (await app.prisma.userCompanyRole.count({ where: { userId, companyId, role } })) > 0;
  /** The refusals logged for a reason (QT-34 h): the reason sits in the line's `after`. */
  const refusalsFor = (reason: EAuditRejectionReason) =>
    app.prisma.auditLog.count({
      where: { action: EAuditAction.Rejected, after: { path: ['reason'], equals: reason } },
    });
  /** Who the stored notices of a kind go to. */
  const recipientsOf = async (kind: string) =>
    (await app.prisma.notificationOutbox.findMany({ where: { kind } }))
      .flatMap(({ recipientUserIds }) => recipientUserIds)
      .sort();
  const openSessionsOf = (userId: string) =>
    app.prisma.session.count({ where: { userId, endedAt: null, expiresAt: { gt: new Date() } } });

  beforeAll(async () => {
    app = await startApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    qt = await openSession(app, group.people.administrator.email);
  });

  describe('assigning roles (sequence diagram 7)', () => {
    it('assigns a role, ends the sessions of its holder and tells nobody for Manager (H03)', async () => {
      const qc = group.people.qcHead;
      await openSession(app, qc.email);
      await app.prisma.userCompanyRole.delete({
        where: {
          userId_companyId_role: {
            userId: qc.id,
            companyId: group.mindra.id,
            role: CompanyRole.MANAGER,
          },
        },
      });
      app.outbox.length = 0;

      const reply = await app.api.post(rolesUrl(qc.id, group.mindra.id), {
        token: qt.token,
        companyId: qt.companyId,
        body: {
          roles: [ECompanyRole.Manager],
          expectedRoles: await readRoles(app, qc.id, group.mindra.id),
        },
      });

      expect(reply.status).toBe(204);
      expect(await holds(qc.id, group.mindra.id, CompanyRole.MANAGER)).toBe(true);
      expect(await openSessionsOf(qc.id)).toBe(0);
      const assignment = await app.prisma.userCompanyRole.findFirstOrThrow({
        where: { userId: qc.id, companyId: group.mindra.id, role: CompanyRole.MANAGER },
      });
      expect(assignment.assignedById).toBe(qt.userId);
      expect(app.outbox.filter((mail) => mail.subject === CONTROL_SUBJECT)).toHaveLength(0);
    });

    it('asks for the password for a watched role, and tells the director in one notice (H04, R12)', async () => {
      const qc = group.people.qcHead;
      const url = rolesUrl(qc.id, group.mindra.id);
      const body = {
        roles: [ECompanyRole.ReportViewer, ECompanyRole.Hr],
        expectedRoles: await readRoles(app, qc.id, group.mindra.id),
      };

      const without = await app.api.post(url, { token: qt.token, companyId: qt.companyId, body });
      expect(without.status).toBe(403);
      expect(without.code).toBe(EApiErrorCode.PasswordConfirmationRequired);

      const wrong = await app.api.post(url, {
        token: qt.token,
        companyId: qt.companyId,
        body,
        confirmPassword: 'Wrong-passw0rd',
      });
      expect(wrong.code).toBe(EApiErrorCode.PasswordConfirmationWrong);
      expect(await holds(qc.id, group.mindra.id, CompanyRole.HR)).toBe(false);

      const reply = await app.api.post(url, {
        token: qt.token,
        companyId: qt.companyId,
        body,
        confirmPassword: PASSWORD,
      });
      expect(reply.status).toBe(204);
      expect(await recipientsOf('CONTROL_ROLE_ASSIGNED')).toEqual([group.people.directorMindra.id]);
      const lines = await app.prisma.auditLog.count({
        where: { objectType: 'USER_COMPANY_ROLE', objectId: `${qc.id}:${group.mindra.id}` },
      });
      expect(lines).toBe(1);
    });

    it.each([
      ['oneself (3e)', 'self', [ECompanyRole.Hr], EApiErrorCode.RoleSelfAssignment],
      ['the director role (3h)', 'qc', [ECompanyRole.Ceo], EApiErrorCode.CeoRoleNotAssignable],
      ['a role held already (3a)', 'qc', [ECompanyRole.Manager], EApiErrorCode.RoleAlreadyAssigned],
    ])('refuses %s', async (_case, who, roles, code) => {
      const userId = who === 'self' ? qt.userId : group.people.qcHead.id;
      const reply = await app.api.post(rolesUrl(userId, group.mindra.id), {
        token: qt.token,
        companyId: qt.companyId,
        body: { roles, expectedRoles: await readRoles(app, userId, group.mindra.id) },
        confirmPassword: PASSWORD,
      });
      expect(reply.code).toBe(code);
    });

    it('refuses cashier next to accountant where dual roles are not allowed, and logs it (3c, R02)', async () => {
      await app.prisma.company.update({
        where: { id: group.mindra.id },
        data: { allowDualRoles: false },
      });
      const chief = group.people.chiefAccountant;

      const reply = await app.api.post(rolesUrl(chief.id, group.mindra.id), {
        token: qt.token,
        companyId: qt.companyId,
        body: {
          roles: [ECompanyRole.Cashier],
          expectedRoles: await readRoles(app, chief.id, group.mindra.id),
        },
        confirmPassword: PASSWORD,
      });

      expect(reply.status).toBe(409);
      expect(reply.code).toBe(EApiErrorCode.RolePairForbidden);
      expect(await holds(chief.id, group.mindra.id, CompanyRole.CASHIER)).toBe(false);
      expect(await refusalsFor(EAuditRejectionReason.ForbiddenRolePair)).toBe(1);
    });

    it('asks again with dual roles allowed, then assigns once confirmed (3d, E09)', async () => {
      const chief = group.people.chiefAccountant;
      const url = rolesUrl(chief.id, group.mindra.id);
      const first = await app.api.post(url, {
        token: qt.token,
        companyId: qt.companyId,
        body: {
          roles: [ECompanyRole.Cashier],
          expectedRoles: await readRoles(app, chief.id, group.mindra.id),
        },
        confirmPassword: PASSWORD,
      });
      expect(first.code).toBe(EApiErrorCode.DualRoleConfirmationRequired);

      const second = await app.api.post(url, {
        token: qt.token,
        companyId: qt.companyId,
        body: {
          roles: [ECompanyRole.Cashier],
          expectedRoles: await readRoles(app, chief.id, group.mindra.id),
          isDualRoleConfirmed: true,
        },
        confirmPassword: PASSWORD,
      });
      expect(second.status).toBe(204);
      expect(await holds(chief.id, group.mindra.id, CompanyRole.CASHIER)).toBe(true);
    });

    it('refuses a role to someone whose employee record has a resignation date, before any password (3i, R07)', async () => {
      const qc = group.people.qcHead;
      await app.prisma.employee.updateMany({
        where: { userId: qc.id, companyId: group.mindra.id },
        data: { resignationDate: new Date('2027-01-20') },
      });

      const reply = await app.api.post(rolesUrl(qc.id, group.mindra.id), {
        token: qt.token,
        companyId: qt.companyId,
        body: {
          roles: [ECompanyRole.Hr],
          expectedRoles: await readRoles(app, qc.id, group.mindra.id),
        },
      });

      expect(reply.code).toBe(EApiErrorCode.RoleHolderResigned);
      expect(reply.body).toMatchObject({ mentions: ['2027-01-20', 'Mindra'] });
    });

    describe('an account linked to no working employee record (3j, QT-45.1 e, TASK-1506)', () => {
      const unlink = (userId: string) =>
        app.prisma.employee.updateMany({ where: { userId }, data: { userId: null } });
      const send = (roles: ECompanyRole[]) =>
        app.api.post(rolesUrl(group.people.qcHead.id, group.mindra.id), {
          token: qt.token,
          companyId: qt.companyId,
          body: { roles },
        });
      const optionsAtMindra = async () => {
        const reply = await app.api.get(`/users/${group.people.qcHead.id}/company-roles`, {
          token: qt.token,
          companyId: qt.companyId,
        });
        const blocks = companyRolesListSchema.parse(reply.data);
        return blocks.find(({ companyId }) => companyId === group.mindra.id)?.options ?? [];
      };
      const greyed = async () =>
        (await optionsAtMindra())
          .filter(({ block }) => block === ERoleOptionBlock.EmployeeNotLinked)
          .map(({ role }) => role);

      it('is refused the four roles before any password, the whole save with them', async () => {
        const qc = group.people.qcHead;
        await unlink(qc.id);

        const reply = await send([ECompanyRole.ReportViewer, ECompanyRole.Hr]);

        expect(reply.status).toBe(409);
        expect(reply.code).toBe(EApiErrorCode.RoleNeedsEmployeeRecord);
        expect(reply.body).toMatchObject({ mentions: ['Nhân sự'] });
        expect(await holds(qc.id, group.mindra.id, CompanyRole.REPORT_VIEWER)).toBe(false);
        expect(await greyed()).toEqual([
          ECompanyRole.Accountant,
          ECompanyRole.ChiefAccountant,
          ECompanyRole.Cashier,
          ECompanyRole.Hr,
        ]);
        // Someone from outside may still view the figures (QT-02 d).
        expect((await send([ECompanyRole.ReportViewer])).code).toBe(
          EApiErrorCode.PasswordConfirmationRequired,
        );
      });

      it('may hold them with a working record at another company of the group', async () => {
        const qc = group.people.qcHead;
        await unlink(qc.id);
        await createEmployee(app, qc.id, group.hoanLong.id);

        expect((await send([ECompanyRole.Hr])).code).toBe(
          EApiErrorCode.PasswordConfirmationRequired,
        );
        expect(await greyed()).toEqual([]);
      });
    });

    it('refuses a role to a locked account (QT-11a d)', async () => {
      const qc = group.people.qcHead;
      await app.prisma.user.update({ where: { id: qc.id }, data: { status: UserStatus.LOCKED } });

      const reply = await app.api.post(rolesUrl(qc.id, group.mindra.id), {
        token: qt.token,
        companyId: qt.companyId,
        body: {
          roles: [ECompanyRole.Hr],
          expectedRoles: await readRoles(app, qc.id, group.mindra.id),
        },
        confirmPassword: PASSWORD,
      });

      expect(reply.code).toBe(EApiErrorCode.UserLocked);
    });

    it('refuses someone without the Update cell at that company, and logs it (R13)', async () => {
      const director = await openSession(app, group.people.directorMindra.email);

      const reply = await app.api.post(rolesUrl(group.people.qcHead.id, group.mindra.id), {
        token: director.token,
        companyId: director.companyId,
        body: {
          roles: [ECompanyRole.Hr],
          expectedRoles: await readRoles(app, group.people.qcHead.id, group.mindra.id),
        },
      });

      expect(reply.status).toBe(403);
      expect(await refusalsFor(EAuditRejectionReason.MissingPermission)).toBe(1);
    });

    it('gives a role once when one person sends the save twice at once (3a, E02)', async () => {
      const second = await openSession(app, group.people.administrator.email);
      const qc = group.people.qcHead;
      const send = async (session: ISession) =>
        app.api.post(rolesUrl(qc.id, group.mindra.id), {
          token: session.token,
          companyId: session.companyId,
          body: {
            roles: [ECompanyRole.Accountant],
            expectedRoles: await readRoles(app, qc.id, group.mindra.id),
          },
          confirmPassword: PASSWORD,
        });

      const replies = await Promise.all([send(qt), send(second)]);

      expect(replies.map(({ status }) => status)).toEqual([204, 204]);
      expect(
        await app.prisma.auditLog.count({
          where: { objectType: 'USER_COMPANY_ROLE', objectId: `${qc.id}:${group.mindra.id}` },
        }),
      ).toBe(1);
    });

    it('gives only one side of a barred pair sent together (QT-11a, E03)', async () => {
      await app.prisma.company.update({
        where: { id: group.mindra.id },
        data: { allowDualRoles: false },
      });
      const qc = group.people.qcHead;
      const send = async (role: ECompanyRole) =>
        app.api.post(rolesUrl(qc.id, group.mindra.id), {
          token: qt.token,
          companyId: qt.companyId,
          body: { roles: [role], expectedRoles: await readRoles(app, qc.id, group.mindra.id) },
          confirmPassword: PASSWORD,
        });

      await Promise.all([send(ECompanyRole.Accountant), send(ECompanyRole.Cashier)]);

      const held = await app.prisma.userCompanyRole.count({
        where: {
          userId: qc.id,
          companyId: group.mindra.id,
          role: { in: [CompanyRole.ACCOUNTANT, CompanyRole.CASHIER] },
        },
      });
      expect(held).toBe(1);
    });

    describe('the default company at a first assignment (QT-08 c, TASK-1369)', () => {
      const assign = async (companyId: string, role: ECompanyRole = ECompanyRole.Manager) =>
        app.api.post(rolesUrl(group.people.qcHead.id, companyId), {
          token: qt.token,
          companyId: qt.companyId,
          body: {
            roles: [role],
            expectedRoles: await readRoles(app, group.people.qcHead.id, companyId),
          },
          confirmPassword: PASSWORD,
        });
      const setDefault = (defaultCompanyId: string | null) =>
        app.prisma.user.update({
          where: { id: group.people.qcHead.id },
          data: { defaultCompanyId },
        });
      const takeRoles = () =>
        app.prisma.userCompanyRole.deleteMany({ where: { userId: group.people.qcHead.id } });
      const readDefault = async () =>
        (await app.prisma.user.findUniqueOrThrow({ where: { id: group.people.qcHead.id } }))
          .defaultCompanyId;
      const linesOf = () =>
        app.prisma.auditLog.findMany({
          where: { objectType: 'USER', action: 'UPDATE', objectId: group.people.qcHead.id },
        });

      it('is filled in with the company of the assignment, with an audit line (H28)', async () => {
        await takeRoles();
        await setDefault(null);

        expect((await assign(group.mindra.id)).status).toBe(204);

        expect(await readDefault()).toBe(group.mindra.id);
        expect(await linesOf()).toMatchObject([
          {
            actorId: qt.userId,
            relatedCompanyIds: [group.mindra.id],
            before: { defaultCompanyId: null },
            after: { defaultCompanyId: group.mindra.id },
          },
        ]);
      });

      it('replaces one left from before every role was taken away (E10)', async () => {
        await takeRoles();
        await setDefault(group.hoanLong.id);

        expect((await assign(group.mindra.id)).status).toBe(204);

        expect(await readDefault()).toBe(group.mindra.id);
        expect(await linesOf()).toMatchObject([
          {
            before: { defaultCompanyId: group.hoanLong.id },
            after: { defaultCompanyId: group.mindra.id },
          },
        ]);
      });

      it('stays empty for someone who already holds a role (E11)', async () => {
        await setDefault(null);

        expect((await assign(group.hoanLong.id)).status).toBe(204);

        expect(await readDefault()).toBeNull();
        expect(await linesOf()).toEqual([]);
      });

      it('is left alone when the assignment is refused (R18)', async () => {
        await takeRoles();
        await setDefault(null);

        const reply = await assign(group.mindra.id, ECompanyRole.Ceo);

        expect(reply.code).toBe(EApiErrorCode.CeoRoleNotAssignable);
        expect(await readDefault()).toBeNull();
        expect(await linesOf()).toEqual([]);
      });

      it('is filled in once by two first assignments sent together (E12)', async () => {
        await takeRoles();
        await setDefault(null);

        const replies = await Promise.all([assign(group.mindra.id), assign(group.hoanLong.id)]);

        expect(replies.map(({ status }) => status)).toEqual([204, 204]);
        for (const companyId of [group.mindra.id, group.hoanLong.id]) {
          expect(await holds(group.people.qcHead.id, companyId, CompanyRole.MANAGER)).toBe(true);
        }
        const lines = await linesOf();
        expect(lines).toHaveLength(1);
        expect([group.mindra.id, group.hoanLong.id]).toContain(await readDefault());
        expect(lines[0]?.after).toEqual({ defaultCompanyId: await readDefault() });
      });
    });

    it('never gives a role after the account was locked at the same moment (QT-11a d, E04)', async () => {
      const qc = group.people.qcHead;

      const [, assigned] = await Promise.all([
        app.api.post(`/users/${qc.id}/lock`, { token: qt.token, companyId: qt.companyId }),
        app.api.post(rolesUrl(qc.id, group.mindra.id), {
          token: qt.token,
          companyId: qt.companyId,
          body: {
            roles: [ECompanyRole.Hr],
            expectedRoles: await readRoles(app, qc.id, group.mindra.id),
          },
          confirmPassword: PASSWORD,
        }),
      ]);

      // A role given before the lock stays (QT-10); one given after it must not exist.
      const { lockedAt } = await app.prisma.user.findUniqueOrThrow({ where: { id: qc.id } });
      const given = await app.prisma.userCompanyRole.findFirst({
        where: { userId: qc.id, companyId: group.mindra.id, role: CompanyRole.HR },
      });
      const isGivenAfterLock = given !== null && lockedAt !== null && given.assignedAt > lockedAt;
      expect(isGivenAfterLock).toBe(false);
      // A save that lost to the lock names the reason of QT-11a d.
      expect(assigned.status === 204 || assigned.code === EApiErrorCode.UserLocked).toBe(true);
    });
  });

  describe('removing roles', () => {
    it('removes a role and ends the sessions of its holder (H07)', async () => {
      const qc = group.people.qcHead;
      await openSession(app, qc.email);

      const reply = await app.api.delete(
        await removeRoleUrl(app, qc.id, group.mindra.id, ECompanyRole.Requester),
        {
          token: qt.token,
          companyId: qt.companyId,
        },
      );

      expect(reply.status).toBe(204);
      expect(await holds(qc.id, group.mindra.id, CompanyRole.REQUESTER)).toBe(false);
      const ended = await app.prisma.session.count({
        where: { userId: qc.id, endReason: SessionEndReason.ROLE_CHANGED },
      });
      expect(ended).toBe(1);
    });

    it('asks again before a department head stops being Manager, then removes it once confirmed (G2d, E14, TASK-1510)', async () => {
      const qc = group.people.qcHead;
      const url = await removeRoleUrl(app, qc.id, group.mindra.id, ECompanyRole.Manager);
      const caller = { token: qt.token, companyId: qt.companyId };

      const first = await app.api.delete(url, caller);
      expect(first.status).toBe(409);
      expect(first.code).toBe(EApiErrorCode.DepartmentHeadConfirmationRequired);
      expect(first.body).toMatchObject({ mentions: ['Bộ phận QC'] });
      expect(await holds(qc.id, group.mindra.id, CompanyRole.MANAGER)).toBe(true);

      const second = await app.api.delete(`${url}&isDepartmentHeadConfirmed=true`, caller);
      expect(second.status).toBe(204);
      expect(await holds(qc.id, group.mindra.id, CompanyRole.MANAGER)).toBe(false);
    });

    it('refuses to remove the last active administrator of a company (G1b, R09)', async () => {
      const reply = await app.api.delete(
        await removeRoleUrl(app, qt.userId, group.mindra.id, ECompanyRole.CompanyAdmin),
        { token: qt.token, companyId: qt.companyId, confirmPassword: PASSWORD },
      );

      expect(reply.code).toBe(EApiErrorCode.LastHolder);
      expect(await holds(qt.userId, group.mindra.id, CompanyRole.COMPANY_ADMIN)).toBe(true);
    });

    it('refuses to remove the role of the standing chief accountant (G2a, R10)', async () => {
      const reply = await app.api.delete(
        await removeRoleUrl(
          app,
          group.people.chiefAccountant.id,
          group.mindra.id,
          ECompanyRole.ChiefAccountant,
        ),
        { token: qt.token, companyId: qt.companyId, confirmPassword: PASSWORD },
      );

      expect(reply.code).toBe(EApiErrorCode.RoleHolderIsChiefAccountant);
    });

    it('refuses to remove the last active director (G2c, R11)', async () => {
      const reply = await app.api.delete(
        await removeRoleUrl(app, group.people.directorMindra.id, group.mindra.id, ECompanyRole.Ceo),
        { token: qt.token, companyId: qt.companyId, confirmPassword: PASSWORD },
      );

      expect(reply.code).toBe(EApiErrorCode.LastHolder);
    });

    /** Makes the head of strategy a second administrator of Mindra, signed in there. */
    const secondAdministrator = async (): Promise<ISession> => {
      const other = group.people.strategyHead;
      await app.prisma.userCompanyRole.deleteMany({
        where: { userId: other.id, companyId: group.mindra.id },
      });
      await app.prisma.userCompanyRole.create({
        data: { userId: other.id, companyId: group.mindra.id, role: CompanyRole.COMPANY_ADMIN },
      });
      return openSession(app, other.email, { companyId: group.mindra.id });
    };
    const activeAdministratorsOfMindra = () =>
      app.prisma.userCompanyRole.count({
        where: {
          companyId: group.mindra.id,
          role: CompanyRole.COMPANY_ADMIN,
          user: { status: UserStatus.ACTIVE },
        },
      });

    it('keeps an administrator when one locks the other while that one removes the first (E01)', async () => {
      const other = await secondAdministrator();

      const replies = await Promise.all([
        app.api.post(`/users/${other.userId}/lock`, { token: qt.token, companyId: qt.companyId }),
        app.api.delete(
          await removeRoleUrl(app, qt.userId, group.mindra.id, ECompanyRole.CompanyAdmin),
          {
            token: other.token,
            companyId: other.companyId,
            confirmPassword: PASSWORD,
          },
        ),
      ]);

      expect(await activeAdministratorsOfMindra()).toBeGreaterThanOrEqual(1);
      const refused = replies.filter(({ status }) => status >= 300);
      expect(refused).toHaveLength(1);
      // Refused by QT-11, or B's session already ended by the lock that went first.
      expect(
        refused.every(({ code, status }) => code === EApiErrorCode.LastHolder || status === 401),
      ).toBe(true);
    });

    it('removes the locked administrator and refuses the last active one, sent together (E06)', async () => {
      const other = await secondAdministrator();
      await app.prisma.user.update({
        where: { id: other.userId },
        data: { status: UserStatus.LOCKED },
      });
      const remove = async (userId: string) =>
        app.api.delete(
          await removeRoleUrl(app, userId, group.mindra.id, ECompanyRole.CompanyAdmin),
          {
            token: qt.token,
            companyId: qt.companyId,
            confirmPassword: PASSWORD,
          },
        );

      const [ofLocked, ofLastActive] = await Promise.all([remove(other.userId), remove(qt.userId)]);

      expect(ofLocked.status).toBe(204);
      expect(ofLastActive.code).toBe(EApiErrorCode.LastHolder);
      expect(await holds(qt.userId, group.mindra.id, CompanyRole.COMPANY_ADMIN)).toBe(true);
    });
  });

  describe('the permission matrix (sequence diagram 8)', () => {
    const matrixUrl = (role: ECompanyRole) => `/roles/${role}/matrix`;
    const versionOf = async (role: ECompanyRole) =>
      (await app.prisma.companyRoleDefinition.findUniqueOrThrow({ where: { code: role } })).version;

    it('saves cells with the password, one audit line each, and tells every director (H13, H15)', async () => {
      const version = await versionOf(ECompanyRole.ReportViewer);
      app.outbox.length = 0;

      const reply = await app.api.put(matrixUrl(ECompanyRole.ReportViewer), {
        token: qt.token,
        companyId: qt.companyId,
        body: {
          version,
          changes: [{ module: EAuditModule.Fin02, action: EPermissionAction.Delete, isOn: true }],
        },
        confirmPassword: PASSWORD,
      });

      expect(reply.status).toBe(200);
      expect(roleMatrixSavedSchema.parse(reply.data)).toEqual({
        switchedOnCount: 1,
        switchedOffCount: 0,
      });
      expect(await versionOf(ECompanyRole.ReportViewer)).toBe(version + 1);
      expect(await recipientsOf('CONTROL_ROLE_CELLS_SWITCHED_ON')).toEqual(
        [group.people.ceoHoanLong.id, group.people.directorMindra.id].sort(),
      );
    });

    it('refuses the save made from an older version (E05)', async () => {
      const version = await versionOf(ECompanyRole.Accountant);
      const save = (action: EPermissionAction) =>
        app.api.put(matrixUrl(ECompanyRole.Accountant), {
          token: qt.token,
          companyId: qt.companyId,
          body: { version, changes: [{ module: EAuditModule.Fin04, action, isOn: true }] },
          confirmPassword: PASSWORD,
        });

      const replies = await Promise.all([
        save(EPermissionAction.Create),
        save(EPermissionAction.Update),
      ]);

      expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
      expect(replies.find(({ status }) => status === 409)?.code).toBe(
        EApiErrorCode.RecordChangedByYou,
      );
    });

    it('says whose role it is, and refuses an accounting cell for a role of the caller (4f, R15, TASK-1518)', async () => {
      await app.prisma.userCompanyRole.deleteMany({
        where: { userId: qt.userId, role: CompanyRole.MANAGER },
      });
      const readMatrix = async () =>
        roleMatrixSchema.parse(
          (await app.api.get(matrixUrl(ECompanyRole.Manager), { token: qt.token })).data,
        );
      const save = async (module: EAuditModule, action: EPermissionAction) =>
        app.api.put(matrixUrl(ECompanyRole.Manager), {
          token: qt.token,
          companyId: qt.companyId,
          body: {
            version: await versionOf(ECompanyRole.Manager),
            changes: [{ module, action, isOn: true }],
          },
          confirmPassword: PASSWORD,
        });
      expect((await readMatrix()).isHeldByCaller).toBe(false);

      await grantRole(app, qt.userId, group.mindra.id, CompanyRole.MANAGER);

      expect((await readMatrix()).isHeldByCaller).toBe(true);
      for (const module of [EAuditModule.Fin02, EAuditModule.Fin03]) {
        const reply = await save(module, EPermissionAction.Create);
        expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.OwnRoleCellForbidden]);
      }
      expect((await save(EAuditModule.Fin01Hr, EPermissionAction.View)).status).toBe(200);
    });

    it('refuses a hard-locked cell sent straight to the API and logs it (R16)', async () => {
      const reply = await app.api.put(matrixUrl(ECompanyRole.Ceo), {
        token: qt.token,
        companyId: qt.companyId,
        body: {
          version: await versionOf(ECompanyRole.Ceo),
          changes: [{ module: EAuditModule.Fin13, action: EPermissionAction.Post, isOn: true }],
        },
        confirmPassword: PASSWORD,
      });

      expect(reply.code).toBe(EApiErrorCode.CellHardLocked);
      expect(await refusalsFor(EAuditRejectionReason.HardLock)).toBe(1);
    });

    it('lists the nine roles with the description of Bảng 4.11 (H10)', async () => {
      const page = roleMatrixPageSchema.parse(
        (await app.api.get('/roles', { token: qt.token })).data,
      );

      expect(page.roles).toHaveLength(9);
      expect(
        page.roles.every(({ description }) => description !== null && description !== ''),
      ).toBe(true);
      expect(page.roles.find(({ role }) => role === ECompanyRole.Accountant)?.description).toBe(
        'Người làm kế toán',
      );
    });

    it('lets only an administrator at the root company save (1a, E20)', async () => {
      await app.prisma.userCompanyRole.deleteMany({
        where: { userId: qt.userId, companyId: group.hoanLong.id },
      });
      const page = await app.api.get('/roles', { token: qt.token });
      expect(roleMatrixPageSchema.parse(page.data)).toMatchObject({ canEdit: false });

      const reply = await app.api.put(matrixUrl(ECompanyRole.Accountant), {
        token: qt.token,
        companyId: qt.companyId,
        body: { version: await versionOf(ECompanyRole.Accountant), changes: [] },
        confirmPassword: PASSWORD,
      });
      expect(reply.status).toBe(403);
    });

    it('renames a role, refusing a name taken ignoring case (S1b, H17, E21)', async () => {
      const taken = await app.api.patch(`/roles/${ECompanyRole.Cashier}`, {
        token: qt.token,
        companyId: qt.companyId,
        body: { name: 'KẾ TOÁN', description: null },
      });
      expect(taken.code).toBe(EApiErrorCode.RoleNameTaken);

      const reply = await app.api.patch(`/roles/${ECompanyRole.Cashier}`, {
        token: qt.token,
        companyId: qt.companyId,
        body: { name: 'Thủ quỹ tiền mặt', description: 'Giữ quỹ tiền mặt' },
      });
      expect(reply.status).toBe(204);
      expect(await recipientsOf('CONTROL_ROLE_RENAMED')).toHaveLength(2);
    });
  });

  describe('the edit form of a role (TASK-1358, sequence diagram 23)', () => {
    const patch = (role: ECompanyRole, body: object, session: ISession = qt) =>
      app.api.patch(`/roles/${role}`, { ...session, body });
    const roleOf = (role: ECompanyRole) =>
      app.prisma.companyRoleDefinition.findUniqueOrThrow({ where: { code: role } });
    const roleLines = () => app.prisma.auditLog.count({ where: { objectType: 'ROLE' } });

    it('H47: a new description alone is logged and told to nobody', async () => {
      const reply = await patch(ECompanyRole.Manager, {
        name: 'Quản lý',
        description: 'Trưởng các bộ phận',
      });

      expect(reply.status).toBe(204);
      expect((await roleOf(ECompanyRole.Manager)).description).toBe('Trưởng các bộ phận');
      expect(await roleLines()).toBe(1);
      expect(await recipientsOf('CONTROL_ROLE_RENAMED')).toEqual([]);
    });

    it('E69: a save that changes nothing succeeds and writes nothing', async () => {
      const before = await roleOf(ECompanyRole.Manager);

      const reply = await patch(ECompanyRole.Manager, {
        name: ` ${before.displayName} `,
        description: before.description,
      });

      expect(reply.status).toBe(204);
      expect(await roleOf(ECompanyRole.Manager)).toEqual(before);
      expect(await roleLines()).toBe(0);
      expect(await recipientsOf('CONTROL_ROLE_RENAMED')).toEqual([]);
    });

    it('E70, E71, E72: trims, takes the longest texts and an empty description', async () => {
      const longest = { name: 'T'.repeat(100), description: 'M'.repeat(500) };
      expect((await patch(ECompanyRole.Cashier, longest)).status).toBe(204);
      expect(await roleOf(ECompanyRole.Cashier)).toMatchObject({
        displayName: longest.name,
        description: longest.description,
      });

      await patch(ECompanyRole.Cashier, { name: '  Thủ quỹ tiền mặt  ', description: '  ' });
      expect(await roleOf(ECompanyRole.Cashier)).toMatchObject({
        displayName: 'Thủ quỹ tiền mặt',
        description: null,
      });

      // The name of this very role in another case is a rename, told as one.
      await app.prisma.notificationOutbox.deleteMany();
      expect(
        (await patch(ECompanyRole.Accountant, { name: 'KẾ TOÁN', description: null })).status,
      ).toBe(204);
      expect(await recipientsOf('CONTROL_ROLE_RENAMED')).toHaveLength(2);
    });

    it('E86: one save sent twice at the same moment is written and told once', async () => {
      const directors = [group.people.ceoHoanLong.id, group.people.directorMindra.id].sort();
      // A race: several rounds, so that one lucky order does not pass for the rule.
      for (let round = 1; round <= 5; round += 1) {
        await app.prisma.notificationOutbox.deleteMany();
        const body = { name: `Thủ quỹ ${round}`, description: `Lần ${round}` };

        const replies = await Promise.all([
          patch(ECompanyRole.Cashier, body),
          patch(ECompanyRole.Cashier, body),
        ]);

        expect(replies.map(({ status }) => status)).toEqual([204, 204]);
        expect(await roleLines()).toBe(round);
        expect(await recipientsOf('CONTROL_ROLE_RENAMED')).toEqual(directors);
      }
    });

    it('R37: a failure at the last write takes the name, the audit line and the notices back', async () => {
      const before = await roleOf(ECompanyRole.Cashier);
      const notifications = app.get(NotificationsService);
      const record = notifications.record.bind(notifications);
      // The first director's notice is stored, the second one's is not.
      const spy = jest
        .spyOn(notifications, 'record')
        .mockImplementationOnce(record)
        .mockRejectedValueOnce(new Error('the database went away'));

      const reply = await patch(ECompanyRole.Cashier, { name: 'Thủ quỹ mới', description: 'Mới' });

      expect(spy).toHaveBeenCalledTimes(2);
      spy.mockRestore();
      expect(reply.status).toBe(500);
      expect(await roleOf(ECompanyRole.Cashier)).toEqual(before);
      expect(await roleLines()).toBe(0);
      expect(await recipientsOf('CONTROL_ROLE_RENAMED')).toEqual([]);
    });

    it('R45: keeps the new name when the mail server refuses a notice, and does not send it again', async () => {
      const { ceoHoanLong, directorMindra } = group.people;
      const mail = app.get(MailService);
      const send = mail.send.bind(mail);
      // A lasting refusal, as the mail service says it; one that may pass is tried again (FIN-04 QT-28).
      const spy = jest
        .spyOn(mail, 'send')
        .mockImplementation((message, options) =>
          message.to === ceoHoanLong.email
            ? Promise.reject(new MailSendError('The mail server refused the message', false))
            : send(message, options),
        );
      const noticesTo = (userId: string) =>
        app.prisma.notificationOutbox.findMany({
          where: { kind: 'CONTROL_ROLE_RENAMED', recipientUserIds: { has: userId } },
          select: { status: true, attempts: true, lastError: true },
        });
      const refused = {
        status: OutboxStatus.FAILED,
        attempts: 1,
        lastError: 'The mail server refused the message',
      };

      const reply = await patch(ECompanyRole.Cashier, { name: 'Thủ quỹ mới', description: null });

      expect(reply.status).toBe(204);
      await waitFor(async () => (await noticesTo(ceoHoanLong.id))[0]?.status === refused.status);
      await waitFor(
        async () => (await noticesTo(directorMindra.id))[0]?.status === OutboxStatus.SENT,
      );
      // Longer than the wait before another try (`NOTIFICATION_RETRY_SECONDS`, 1 in this suite).
      await new Promise((resolve) => {
        setTimeout(resolve, 2500);
      });
      spy.mockRestore();
      expect(await noticesTo(ceoHoanLong.id)).toEqual([refused]);
      expect((await roleOf(ECompanyRole.Cashier)).displayName).toBe('Thủ quỹ mới');
      expect(await roleLines()).toBe(1);
    });

    describe('someone else saved it since the form was opened (mục 6 dòng 7)', () => {
      /** A second administrator at the root company, working at Mindra. */
      const secondAdministrator = async () => {
        const { hoanLong, mindra, people } = group;
        const other = people.strategyHead;
        await grantRole(app, other.id, hoanLong.id, CompanyRole.COMPANY_ADMIN);
        await grantRole(app, other.id, mindra.id, CompanyRole.COMPANY_ADMIN);
        return {
          user: other,
          session: await openSession(app, other.email, { companyId: mindra.id }),
        };
      };
      const read = { name: 'Quản lý', description: 'Quản lý cấp phòng ban' };

      it('E75: refuses the later save, naming who changed it and when, and keeps the first', async () => {
        const { session: other } = await secondAdministrator();
        const first = { name: read.name, description: 'Trưởng các bộ phận' };
        expect((await patch(ECompanyRole.Manager, { ...first, expected: read })).status).toBe(204);
        await app.prisma.notificationOutbox.deleteMany();

        const refused = await patch(
          ECompanyRole.Manager,
          { name: 'Trưởng bộ phận', description: read.description, expected: read },
          other,
        );

        expect(refused.status).toBe(409);
        expect(refused.body).toMatchObject({
          code: EApiErrorCode.RoleDetailsChanged,
          mentions: [
            read.name,
            group.people.administrator.name,
            'Quản trị',
            expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/) as unknown,
          ],
        });
        expect(await roleOf(ECompanyRole.Manager)).toMatchObject({
          displayName: first.name,
          description: first.description,
        });
        expect(await roleLines()).toBe(1);
        expect(await recipientsOf('CONTROL_ROLE_RENAMED')).toEqual([]);
      });

      it('E75: tells the same person that they did it in another tab', async () => {
        await patch(ECompanyRole.Manager, { ...read, description: 'Bản một', expected: read });

        const refused = await patch(ECompanyRole.Manager, {
          ...read,
          description: 'Bản hai',
          expected: read,
        });

        expect(refused.body).toMatchObject({
          code: EApiErrorCode.RoleDetailsChangedByYou,
          mentions: [read.name, expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/) as unknown],
        });
      });

      it('E75: of two different saves sent at once, one goes through and the other is told', async () => {
        const { session: other } = await secondAdministrator();

        const replies = await Promise.all([
          patch(ECompanyRole.Manager, { ...read, description: 'Bản một', expected: read }),
          patch(ECompanyRole.Manager, { ...read, description: 'Bản hai', expected: read }, other),
        ]);

        expect(replies.map(({ status }) => status).sort()).toEqual([204, 409]);
        expect(replies.find(({ status }) => status === 409)?.code).toBe(
          EApiErrorCode.RoleDetailsChanged,
        );
        expect(await roleLines()).toBe(1);
      });

      it('E69, E86: the same save sent again succeeds though it read the older values', async () => {
        const body = { name: 'Trưởng bộ phận', description: null, expected: read };

        const replies = [
          await patch(ECompanyRole.Manager, body),
          await patch(ECompanyRole.Manager, body),
        ];

        expect(replies.map(({ status }) => status)).toEqual([204, 204]);
        expect(await roleLines()).toBe(1);
        expect(await recipientsOf('CONTROL_ROLE_RENAMED')).toHaveLength(2);
      });

      it('E76: the name and the cells of a role do not stand in each other’s way', async () => {
        const { version } = await roleOf(ECompanyRole.Manager);
        const saveCell = (action: EPermissionAction, at: number) =>
          app.api.put(`/roles/${ECompanyRole.Manager}/matrix`, {
            ...qt,
            confirmPassword: PASSWORD,
            body: { version: at, changes: [{ module: EAuditModule.Fin04, action, isOn: true }] },
          });

        const renamed = { name: 'Trưởng bộ phận', description: read.description };
        expect((await patch(ECompanyRole.Manager, { ...renamed, expected: read })).status).toBe(
          204,
        );
        expect((await saveCell(EPermissionAction.View, version)).status).toBe(200);
        const again = await patch(ECompanyRole.Manager, { ...read, expected: renamed });

        expect(again.status).toBe(204);
        expect((await roleOf(ECompanyRole.Manager)).version).toBe(version + 1);
      });

      it('a page loaded before the field existed still saves', async () => {
        await patch(ECompanyRole.Manager, { ...read, description: 'Bản một', expected: read });
        expect(
          (await patch(ECompanyRole.Manager, { ...read, description: 'Bản hai' })).status,
        ).toBe(204);
      });

      it('refuses a reading of another shape', async () => {
        const reply = await patch(ECompanyRole.Manager, { ...read, expected: { name: 7 } });
        expect(reply.status).toBe(400);
      });
    });

    it.each([
      ['the side menu', 'Tiền mặt'],
      ['the administration tabs', 'Xác nhận của Tổng giám đốc'],
      ['the catalogue page', 'Nguồn tiền'],
      ['the account menu', 'Hồ sơ của tôi'],
    ])('R36: refuses a name of %s', async (_case, name) => {
      const reply = await patch(ECompanyRole.Cashier, { name, description: null });
      expect(reply.body).toMatchObject({
        code: EApiErrorCode.RoleNameIsMenuName,
        mentions: [name],
      });
    });

    it('E85: takes the original name back though the menu has it, and leaves a kept name unchecked', async () => {
      const save = async (role: ECompanyRole, name: string, description: string | null) =>
        (await patch(role, { name, description })).status;

      expect(await save(ECompanyRole.Accountant, 'Kế toán viên', null)).toBe(204);
      expect(await save(ECompanyRole.Accountant, 'Kế toán', null)).toBe(204);
      expect(await save(ECompanyRole.CompanyAdmin, 'Quản trị', 'Người quản trị')).toBe(204);
      await app.prisma.companyRoleDefinition.update({
        where: { code: ECompanyRole.Cashier },
        data: { displayName: 'Nguồn tiền' },
      });
      expect(await save(ECompanyRole.Cashier, 'Nguồn tiền', 'Mô tả mới')).toBe(204);
    });

    it('E74: two roles renamed to one name at once: one wins, the other is told which role has it', async () => {
      const name = 'Phụ trách quỹ';
      const replies = await Promise.all([
        patch(ECompanyRole.Cashier, { name, description: null }),
        patch(ECompanyRole.Manager, { name, description: null }),
      ]);

      expect(replies.map(({ status }) => status).sort()).toEqual([204, 409]);
      expect(replies.find(({ status }) => status === 409)?.body).toMatchObject({
        code: EApiErrorCode.RoleNameTaken,
        mentions: [name],
      });
      expect(await app.prisma.companyRoleDefinition.count({ where: { displayName: name } })).toBe(
        1,
      );
    });

    it('R34, R35: a refused name says whose it is, and nothing is written', async () => {
      const taken = await patch(ECompanyRole.Cashier, { name: 'kế toán', description: null });
      const menu = await patch(ECompanyRole.Cashier, { name: 'nhân viên', description: null });

      expect(taken.body).toMatchObject({
        code: EApiErrorCode.RoleNameTaken,
        mentions: ['Kế toán'],
      });
      expect(menu.body).toMatchObject({
        code: EApiErrorCode.RoleNameIsMenuName,
        mentions: ['Nhân viên'],
      });
      expect(await roleLines()).toBe(0);
    });

    it('R41: refuses a name over 100 characters and a description over 500', async () => {
      const replies = [
        await patch(ECompanyRole.Cashier, { name: 'T'.repeat(101), description: null }),
        await patch(ECompanyRole.Cashier, { name: 'Thủ quỹ', description: 'M'.repeat(501) }),
      ];

      expect(replies.map(({ status }) => status)).toEqual([400, 400]);
      expect(await roleLines()).toBe(0);
    });

    it('R39, R40: only an administrator at the root company, working at an active one, may edit', async () => {
      const viewer = await openSession(app, group.people.directorMindra.email);
      const inactive = await createCompany(app, { status: ECompanyStatus.Inactive });
      await grantRole(app, qt.userId, inactive.id, CompanyRole.COMPANY_ADMIN);
      const atInactive = await openSession(app, group.people.administrator.email, {
        companyId: inactive.id,
      });
      const canEdit = async ({ token }: ISession) =>
        roleMatrixPageSchema.parse((await app.api.get('/roles', { token })).data).canEdit;
      const body = { name: 'Tên khác', description: null };

      expect(await canEdit(qt)).toBe(true);
      expect([await canEdit(viewer), await canEdit(atInactive)]).toEqual([false, false]);
      expect((await patch(ECompanyRole.Cashier, body, viewer)).status).toBe(403);
      expect((await patch(ECompanyRole.Cashier, body, atInactive)).code).toBe(
        EApiErrorCode.CompanyInactive,
      );
      expect((await roleOf(ECompanyRole.Cashier)).displayName).toBe('Thủ quỹ');
      // No cell could let a director through (QT-31.3): refused as a hard lock.
      expect(await refusalsFor(EAuditRejectionReason.HardLock)).toBe(1);
      // The history still opens there (R40).
      expect((await app.api.get(`/roles/${ECompanyRole.Cashier}/history`, atInactive)).status).toBe(
        200,
      );
    });
  });

  describe('the change history of a role (4.11 step 7, sequence diagram 22)', () => {
    const { Fin01, Fin04, Fin13, Fin21 } = EAuditModule;
    const { View, Create, Update, Delete, Post } = EPermissionAction;
    const read = (role: string, session: ISession = qt, query = '') =>
      app.api.get(`/roles/${role}/history${query}`, { token: session.token });
    const historyOf = async (role: ECompanyRole, session: ISession = qt, query = '') =>
      recordHistoryPageSchema.parse((await read(role, session, query)).body);
    const rowsOf = async (role: ECompanyRole, session: ISession = qt) =>
      (await historyOf(role, session)).data.map(
        ({ change, field, permissionCode, before, after }) => [
          change,
          field,
          permissionCode,
          before,
          after,
        ],
      );
    const rename = (role: ECompanyRole, name: string, description: string | null) =>
      app.api.patch(`/roles/${role}`, { ...qt, body: { name, description } });
    const saveCells = async (
      role: ECompanyRole,
      cells: [EAuditModule, EPermissionAction, boolean][],
    ) => {
      const { version } = await app.prisma.companyRoleDefinition.findUniqueOrThrow({
        where: { code: role },
      });
      return app.api.put(`/roles/${role}/matrix`, {
        ...qt,
        confirmPassword: PASSWORD,
        body: {
          version,
          changes: cells.map(([module, action, isOn]) => ({ module, action, isOn })),
        },
      });
    };

    it('H49, E79, E80, E82: the edits of the name, the description and each cell, of this role only', async () => {
      expect(await rowsOf(ECompanyRole.Accountant)).toEqual([]);

      await rename(ECompanyRole.Accountant, 'Kế toán viên', 'Người làm kế toán');
      await rename(ECompanyRole.Accountant, 'Kế toán viên', null);
      await saveCells(ECompanyRole.Accountant, [
        [Fin04, Create, true],
        [Fin04, Update, true],
        [Fin21, View, false],
      ]);
      await rename(ECompanyRole.ChiefAccountant, 'Trưởng phòng kế toán', null);
      await saveCells(ECompanyRole.ChiefAccountant, [[Fin04, Create, true]]);

      const xb = await openSession(app, group.people.directorMindra.email);
      const { PermissionChanged, Updated } = ERecordHistoryChange;
      const rows = await rowsOf(ECompanyRole.Accountant, xb);

      expect(rows).toHaveLength(5);
      expect(rows.slice(0, 3)).toEqual(
        expect.arrayContaining([
          [PermissionChanged, null, 'FIN-04.create', false, true],
          [PermissionChanged, null, 'FIN-04.update', false, true],
          [PermissionChanged, null, 'FIN-21.view', true, false],
        ]),
      );
      expect(rows.slice(3)).toEqual([
        [Updated, ERecordHistoryField.Description, null, 'Người làm kế toán', null],
        [Updated, ERecordHistoryField.Name, null, 'Kế toán', 'Kế toán viên'],
      ]);
      const { meta, data } = await historyOf(ECompanyRole.Accountant);
      expect(meta.total).toBe(5);
      expect(data.every(({ actorName }) => actorName === group.people.administrator.name)).toBe(
        true,
      );
    });

    it('E81: a refused cell and an old edit that changed nothing give no row', async () => {
      const refused = await saveCells(ECompanyRole.Ceo, [[Fin13, Post, true]]);
      expect(refused.code).toBe(EApiErrorCode.CellHardLocked);
      const same = { displayName: 'Tổng giám đốc', description: null };
      await app.prisma.$transaction((tx) =>
        app.get(AuditLogService).record(tx, composeSystemAuditContext(EAuditSource.AdminCommand), {
          action: EAuditAction.Update,
          objectType: EAuditObjectType.Role,
          module: Fin01,
          objectId: ECompanyRole.Ceo,
          companyId: null,
          before: same,
          after: same,
        }),
      );

      expect((await historyOf(ECompanyRole.Ceo)).meta.total).toBe(0);
    });

    it('E88: 41 changes come 20 at a time, the cells of one save split between two pages', async () => {
      await app.prisma.$transaction(async (tx) => {
        const log = app.get(AuditLogService);
        const context = composeSystemAuditContext(EAuditSource.AdminCommand);
        const entry = { action: EAuditAction.Update, module: Fin01, companyId: null } as const;
        for (let round = 1; round <= 38; round += 1) {
          await log.record(tx, context, {
            ...entry,
            objectType: EAuditObjectType.Role,
            objectId: ECompanyRole.Hr,
            before: { displayName: 'Nhân sự', description: `Bản ${round - 1}` },
            after: { displayName: 'Nhân sự', description: `Bản ${round}` },
          });
          if (round === 19) {
            await log.record(
              tx,
              context,
              [Create, Update, Delete].map((action) => ({
                ...entry,
                objectType: EAuditObjectType.RolePermission,
                objectId: `${ECompanyRole.Hr}:${Fin04}.${action}`,
                before: { isOn: false },
                after: { isOn: true },
              })),
            );
          }
        }
      });

      const first = await historyOf(ECompanyRole.Hr, qt, '?limit=20');
      const upTo = first.data[0]?.id ?? '';
      const rest = [
        await historyOf(ECompanyRole.Hr, qt, `?limit=20&page=2&upTo=${upTo}`),
        await historyOf(ECompanyRole.Hr, qt, `?limit=20&page=3&upTo=${upTo}`),
      ];

      const pages = [first, ...rest];
      expect(pages.map(({ data }) => data.length)).toEqual([20, 20, 1]);
      expect(pages.every(({ meta }) => meta.total === 41)).toBe(true);
      const rows = pages.flatMap(({ data }) => data);
      expect(new Set(rows.map(({ id }) => id)).size).toBe(41);
      expect(rows.filter(({ permissionCode }) => permissionCode !== null)).toHaveLength(3);
      expect(first.data.at(-1)?.permissionCode).not.toBeNull();
      expect(rest[0]?.data[0]?.permissionCode).not.toBeNull();
    });

    it('H51: keeps the days asked for, one side or both', async () => {
      await saveCells(ECompanyRole.Manager, [[Fin04, Delete, true]]);
      const day = (offset: number) =>
        new Date(Date.now() + 7 * 3_600_000 + offset * 86_400_000).toISOString().slice(0, 10);
      const totalOf = async (query: string) =>
        (await historyOf(ECompanyRole.Manager, qt, query)).meta.total;

      // Deleting comes with View (QT-30 b): the cells the save sent, one row each.
      const all = await totalOf('');
      expect(all).toBeGreaterThan(0);
      expect(await totalOf(`?from=${day(0)}&to=${day(0)}`)).toBe(all);
      expect(await totalOf(`?to=${day(0)}`)).toBe(all);
      expect(await totalOf(`?from=${day(1)}`)).toBe(0);
      expect(await totalOf(`?to=${day(-1)}`)).toBe(0);
    });

    it('R42, R44: refuses whoever has no View cell, an unknown role and a bad query', async () => {
      const requester = await openSession(app, group.people.qcHead.email);

      const refused = await read(ECompanyRole.Accountant, requester);

      expect(refused.status).toBe(403);
      expect(refused.data).toBeUndefined();
      expect(await refusalsFor(EAuditRejectionReason.MissingPermission)).toBe(1);
      expect((await read('KHONG_CO')).status).toBe(400);
      for (const query of ['?from=05/01/2027', '?limit=51', '?page=0']) {
        expect((await read(ECompanyRole.Accountant, qt, query)).status).toBe(400);
      }
    });

    it('R43: the View cell is read again on every request', async () => {
      await allow(app, CompanyRole.ACCOUNTANT, [[Fin01, View]]);
      const chief = group.people.chiefAccountant;
      const open = await openSession(app, chief.email);
      expect((await read(ECompanyRole.Accountant, open)).status).toBe(200);

      expect((await saveCells(ECompanyRole.Accountant, [[Fin01, View, false]])).status).toBe(200);

      expect((await read(ECompanyRole.Accountant, open, '?from=2027-01-01')).status).toBe(403);
      const fresh = await openSession(app, chief.email);
      expect((await read(ECompanyRole.Accountant, fresh)).status).toBe(403);
    });
  });
});
