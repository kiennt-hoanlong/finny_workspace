import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditRejectionReason,
  ECompanyRole,
  EPermissionAction,
} from '@finny/shared';
import { CompanyRole, SessionEndReason, UserStatus } from '@prisma/client';
import { IGroup, ISession, openSession, PASSWORD, setUpGroup } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { roleMatrixPageSchema, roleMatrixSavedSchema } from './support/schemas';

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
        body: { roles: [ECompanyRole.Manager] },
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
      const body = { roles: [ECompanyRole.ReportViewer, ECompanyRole.Hr] };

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
        body: { roles },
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
        body: { roles: [ECompanyRole.Cashier] },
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
        body: { roles: [ECompanyRole.Cashier] },
        confirmPassword: PASSWORD,
      });
      expect(first.code).toBe(EApiErrorCode.DualRoleConfirmationRequired);

      const second = await app.api.post(url, {
        token: qt.token,
        companyId: qt.companyId,
        body: { roles: [ECompanyRole.Cashier], isDualRoleConfirmed: true },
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
        body: { roles: [ECompanyRole.Hr] },
      });

      expect(reply.code).toBe(EApiErrorCode.RoleHolderResigned);
      expect(reply.body).toMatchObject({ mentions: ['2027-01-20', 'Mindra'] });
    });

    it('refuses a role to a locked account (QT-11a d)', async () => {
      const qc = group.people.qcHead;
      await app.prisma.user.update({ where: { id: qc.id }, data: { status: UserStatus.LOCKED } });

      const reply = await app.api.post(rolesUrl(qc.id, group.mindra.id), {
        token: qt.token,
        companyId: qt.companyId,
        body: { roles: [ECompanyRole.Hr] },
        confirmPassword: PASSWORD,
      });

      expect(reply.code).toBe(EApiErrorCode.UserLocked);
    });

    it('refuses someone without the Update cell at that company, and logs it (R13)', async () => {
      const director = await openSession(app, group.people.directorMindra.email);

      const reply = await app.api.post(rolesUrl(group.people.qcHead.id, group.mindra.id), {
        token: director.token,
        companyId: director.companyId,
        body: { roles: [ECompanyRole.Hr] },
      });

      expect(reply.status).toBe(403);
      expect(await refusalsFor(EAuditRejectionReason.MissingPermission)).toBe(1);
    });

    it('gives a role once when two saves for it arrive together (3a, E02)', async () => {
      const second = await openSession(app, group.people.administrator.email);
      const qc = group.people.qcHead;
      const send = (session: ISession) =>
        app.api.post(rolesUrl(qc.id, group.mindra.id), {
          token: session.token,
          companyId: session.companyId,
          body: { roles: [ECompanyRole.Accountant] },
          confirmPassword: PASSWORD,
        });

      const replies = await Promise.all([send(qt), send(second)]);

      expect(replies.map(({ status }) => status).sort()).toEqual([204, 409]);
      expect(replies.find(({ status }) => status === 409)?.code).toBe(
        EApiErrorCode.RoleAlreadyAssigned,
      );
      expect(await holds(qc.id, group.mindra.id, CompanyRole.ACCOUNTANT)).toBe(true);
    });

    it('gives only one side of a barred pair sent together (QT-11a, E03)', async () => {
      await app.prisma.company.update({
        where: { id: group.mindra.id },
        data: { allowDualRoles: false },
      });
      const qc = group.people.qcHead;
      const send = (role: ECompanyRole) =>
        app.api.post(rolesUrl(qc.id, group.mindra.id), {
          token: qt.token,
          companyId: qt.companyId,
          body: { roles: [role] },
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
      const assign = (companyId: string, role: ECompanyRole = ECompanyRole.Manager) =>
        app.api.post(rolesUrl(group.people.qcHead.id, companyId), {
          token: qt.token,
          companyId: qt.companyId,
          body: { roles: [role] },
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
          body: { roles: [ECompanyRole.Hr] },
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
    const removeUrl = (userId: string, companyId: string, role: ECompanyRole) =>
      `/users/${userId}/company-roles/${companyId}/${role}`;

    it('removes a role and ends the sessions of its holder (H07)', async () => {
      const qc = group.people.qcHead;
      await openSession(app, qc.email);

      const reply = await app.api.delete(
        removeUrl(qc.id, group.mindra.id, ECompanyRole.Requester),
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

    it('refuses to remove the last active administrator of a company (G1b, R09)', async () => {
      const reply = await app.api.delete(
        removeUrl(qt.userId, group.mindra.id, ECompanyRole.CompanyAdmin),
        { token: qt.token, companyId: qt.companyId, confirmPassword: PASSWORD },
      );

      expect(reply.code).toBe(EApiErrorCode.LastHolder);
      expect(await holds(qt.userId, group.mindra.id, CompanyRole.COMPANY_ADMIN)).toBe(true);
    });

    it('refuses to remove the role of the standing chief accountant (G2a, R10)', async () => {
      const reply = await app.api.delete(
        removeUrl(group.people.chiefAccountant.id, group.mindra.id, ECompanyRole.ChiefAccountant),
        { token: qt.token, companyId: qt.companyId, confirmPassword: PASSWORD },
      );

      expect(reply.code).toBe(EApiErrorCode.RoleHolderIsChiefAccountant);
    });

    it('refuses to remove the last active director (G2c, R11)', async () => {
      const reply = await app.api.delete(
        removeUrl(group.people.directorMindra.id, group.mindra.id, ECompanyRole.Ceo),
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
        app.api.delete(removeUrl(qt.userId, group.mindra.id, ECompanyRole.CompanyAdmin), {
          token: other.token,
          companyId: other.companyId,
          confirmPassword: PASSWORD,
        }),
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
      const remove = (userId: string) =>
        app.api.delete(removeUrl(userId, group.mindra.id, ECompanyRole.CompanyAdmin), {
          token: qt.token,
          companyId: qt.companyId,
          confirmPassword: PASSWORD,
        });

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
      expect(replies.find(({ status }) => status === 409)?.code).toBe(EApiErrorCode.RoleChanged);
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
});
