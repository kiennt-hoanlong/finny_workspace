import {
  composePermissionCode,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyRole,
  EPermissionAction,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import {
  createEmployee,
  grantRole,
  ICompanyActor,
  IGroup,
  ISession,
  openSession,
  PASSWORD,
  registerAt,
  setUpGroup,
} from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  changedBy as changedByOther,
  changedByYou,
  refusalOf,
  TNamedRecord,
} from './support/refusals';
import { userDetailSchema } from './support/schemas';

const IP = '203.0.113.127';
const { RecordChanged } = EApiErrorCode;
const { COMPANY_ADMIN, REPORT_VIEWER } = CompanyRole;
const { Manager, Requester } = ECompanyRole;
const { Fin02 } = EAuditModule;
const QTV1 = 'Quản trị viên';
const QTV2 = 'Lê Thị Quản Trị';

/**
 * "Hai người sửa cùng lúc" and "Bấm một nút hai lần" (FIN-01 mục 6 dòng 7, 12) for the records of
 * FIN-01: a user, a company, the cells of a role, the roles of a person at a company.
 */
describe('Records of FIN-01 changed since they were read (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let qtv1: ISession;
  let qtv2: ISession;

  const by = ({ token, companyId }: ISession) => ({ token, companyId, ip: IP });
  const sessionOf = ({ accessToken, companyId, user }: ICompanyActor): ISession => ({
    token: accessToken,
    companyId,
    userId: user.id,
  });
  const changedBy = (record: TNamedRecord, who: string, role: string = ECompanyRole.CompanyAdmin) =>
    changedByOther(record, who, role);
  const linesOf = (objectType: EAuditObjectType, objectId: string) =>
    app.prisma.auditLog.count({
      where: { objectType, objectId, action: { not: EAuditAction.Rejected } },
    });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    qtv1 = await openSession(app, group.people.administrator.email, {
      ip: IP,
      companyId: group.hoanLong.id,
    });
    qtv2 = sessionOf(await registerAt(app, group.hoanLong, [COMPANY_ADMIN], { name: QTV2 }));
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await app.close();
  });

  describe('the cells of a role', () => {
    const role = ECompanyRole.ReportViewer;
    const matrix: [EAuditObjectType, string] = [EAuditObjectType.RolePermission, 'Xem báo cáo'];
    const readVersion = async () =>
      (await app.prisma.companyRoleDefinition.findUniqueOrThrow({ where: { code: role } })).version;
    const body = (version: number, action: EPermissionAction) => ({
      version,
      changes: [{ module: Fin02, action, isOn: true }],
    });
    const save = (who: ISession, version: number, action: EPermissionAction) =>
      app.api.put(`/roles/${role}/matrix`, {
        ...by(who),
        body: body(version, action),
        confirmPassword: PASSWORD,
      });
    const lines = () =>
      linesOf(
        EAuditObjectType.RolePermission,
        `${role}:${composePermissionCode(Fin02, EPermissionAction.Delete)}`,
      );

    it('names who saved them since, before a password is asked for', async () => {
      const version = await readVersion();
      expect((await save(qtv2, version, EPermissionAction.Delete)).status).toBe(200);

      const preview = await app.api.post(`/roles/${role}/matrix/preview`, {
        ...by(qtv1),
        body: body(version, EPermissionAction.Update),
      });

      const refused = changedBy(matrix, QTV2);
      expect(refusalOf(preview)).toEqual(refused);
      expect(refusalOf(await save(qtv1, version, EPermissionAction.Update))).toEqual(refused);
      // The same cells asked for by someone else are not their save.
      expect(refusalOf(await save(qtv1, version, EPermissionAction.Delete))).toEqual(refused);
      expect(await readVersion()).toBe(version + 1);
    });

    it('is not changed by a save that switches nothing', async () => {
      const version = await readVersion();
      expect((await save(qtv1, version, EPermissionAction.View)).status).toBe(200);

      expect(await readVersion()).toBe(version);
      expect((await save(qtv2, version, EPermissionAction.Delete)).status).toBe(200);
    });

    it('answers the same save sent again as the first time, and writes it once', async () => {
      const version = await readVersion();
      const first = await save(qtv1, version, EPermissionAction.Delete);
      const before = await lines();

      const again = await save(qtv1, version, EPermissionAction.Delete);

      expect([again.status, again.data]).toEqual([200, first.data]);
      expect(first.data).toEqual({ switchedOnCount: 1, switchedOffCount: 0 });
      expect(await lines()).toBe(before);
      expect(await readVersion()).toBe(version + 1);
      expect(refusalOf(await save(qtv1, version, EPermissionAction.Update))).toEqual(
        changedByYou(matrix),
      );
    });

    it('writes once when the same save arrives twice at once', async () => {
      const version = await readVersion();

      const replies = await Promise.all([
        save(qtv1, version, EPermissionAction.Delete),
        save(qtv1, version, EPermissionAction.Delete),
      ]);

      expect(replies.map(({ status }) => status)).toEqual([200, 200]);
      expect(replies[0]?.data).toEqual(replies[1]?.data);
      expect(await readVersion()).toBe(version + 1);
    });
  });

  describe('the roles of a person at a company', () => {
    let subject: { id: string; name: string };
    let record: [EAuditObjectType, string, string];

    beforeEach(async () => {
      const name = 'Người Được Gán';
      const actor = await registerAt(app, group.hoanLong, [REPORT_VIEWER], { name });
      subject = { id: actor.user.id, name };
      record = [EAuditObjectType.UserCompanyRole, name, 'Hoàn Long'];
    });

    const url = () => `/users/${subject.id}/company-roles/${group.hoanLong.id}`;
    const assign = (who: ISession, role: ECompanyRole, expectedRoles: ECompanyRole[]) =>
      app.api.post(url(), { ...by(who), body: { roles: [role], expectedRoles } });
    const remove = (who: ISession, role: ECompanyRole, expectedRoles: ECompanyRole[]) =>
      app.api.delete(
        `${url()}/${role}?${expectedRoles.map((held) => `expectedRoles=${held}`).join('&')}`,
        by(who),
      );
    const held = async () =>
      (
        await app.prisma.userCompanyRole.findMany({
          where: { userId: subject.id },
          orderBy: { role: 'asc' },
          select: { role: true },
        })
      ).map(({ role }) => role);
    const lines = () =>
      linesOf(EAuditObjectType.UserCompanyRole, `${subject.id}:${group.hoanLong.id}`);
    const READ = [ECompanyRole.ReportViewer];

    it('refuses another role from a page opened before someone else gave one', async () => {
      expect((await assign(qtv2, Manager, READ)).status).toBe(204);

      expect(refusalOf(await assign(qtv1, Requester, READ))).toEqual(changedBy(record, QTV2));
      expect(refusalOf(await remove(qtv1, ECompanyRole.ReportViewer, READ))).toEqual(
        changedBy(record, QTV2),
      );
      expect(await held()).toEqual([Manager, ECompanyRole.ReportViewer]);
    });

    it('tells the caller of their own change in another tab', async () => {
      expect((await assign(qtv1, Manager, READ)).status).toBe(204);

      expect(refusalOf(await assign(qtv1, Requester, READ))).toEqual(changedByYou(record));
      expect(await lines()).toBe(1);
    });

    it('takes the same role given, then taken away, twice by one person as done', async () => {
      expect((await assign(qtv1, Manager, READ)).status).toBe(204);
      expect((await assign(qtv1, Manager, READ)).status).toBe(204);
      expect(await lines()).toBe(1);

      const both = [Manager, ECompanyRole.ReportViewer];
      expect((await remove(qtv1, Manager, both)).status).toBe(204);
      expect((await remove(qtv1, Manager, both)).status).toBe(204);
      expect(await lines()).toBe(2);
      expect(await held()).toEqual([ECompanyRole.ReportViewer]);
    });

    it('tells of a role someone else has given, or taken away, already', async () => {
      expect((await assign(qtv2, Manager, READ)).status).toBe(204);
      expect((await assign(qtv1, Manager, READ)).code).toBe(EApiErrorCode.RoleAlreadyAssigned);

      const both = [Manager, ECompanyRole.ReportViewer];
      expect((await remove(qtv2, Manager, both)).status).toBe(204);
      expect((await remove(qtv1, Manager, both)).code).toBe(EApiErrorCode.RoleNotAssigned);
      expect(await lines()).toBe(2);
    });

    it('tells who gave, or took away, that very role, whatever else changed since', async () => {
      const { ReportViewer } = ECompanyRole;
      expect((await assign(qtv1, Manager, READ)).status).toBe(204);
      expect((await assign(qtv2, Requester, [Manager, ReportViewer])).status).toBe(204);
      expect((await assign(qtv1, Manager, READ)).status).toBe(204);
      expect((await assign(qtv2, Manager, READ)).code).toBe(EApiErrorCode.RoleAlreadyAssigned);

      const three = [Manager, Requester, ReportViewer];
      expect((await remove(qtv1, Manager, three)).status).toBe(204);
      expect((await remove(qtv2, Requester, [Requester, ReportViewer])).status).toBe(204);
      expect((await remove(qtv1, Manager, three)).status).toBe(204);
      expect((await remove(qtv2, Manager, three)).code).toBe(EApiErrorCode.RoleNotAssigned);
      expect(await lines()).toBe(4);
    });

    it('keeps one of two different roles given at once from one reading', async () => {
      const replies = await Promise.all([
        assign(qtv1, Manager, READ),
        assign(qtv2, Requester, READ),
      ]);

      expect(replies.map(({ status }) => status).sort()).toEqual([204, 409]);
      expect(replies.find(({ status }) => status === 409)?.code).toBe(RecordChanged);
      expect(await held()).toHaveLength(2);
    });

    it('goes through from a page loaded before it sent the roles it was opened on', async () => {
      const bare = await app.api.post(url(), { ...by(qtv1), body: { roles: [Manager] } });

      expect(bare.status).toBe(204);
      expect((await app.api.delete(`${url()}/${Manager}`, by(qtv1))).status).toBe(204);
      expect(await held()).toEqual(READ);
    });

    it('says a pair that never goes together, or a locked account, before who changed the roles (TASK-1568)', async () => {
      const { Accountant, Cashier } = ECompanyRole;
      const sensitive = (who: ISession, role: ECompanyRole) =>
        app.api.post(url(), {
          ...by(who),
          body: { roles: [role], expectedRoles: READ },
          confirmPassword: PASSWORD,
        });
      await createEmployee(app, subject.id, group.hoanLong.id);
      await app.prisma.company.update({
        where: { id: group.hoanLong.id },
        data: { allowDualRoles: false },
      });
      expect((await sensitive(qtv2, Accountant)).status).toBe(204);
      expect((await sensitive(qtv1, Cashier)).code).toBe(EApiErrorCode.RolePairForbidden);
      const withHeld = await app.api.post(url(), {
        ...by(qtv1),
        body: { roles: [Accountant, Cashier], expectedRoles: READ },
        confirmPassword: PASSWORD,
      });
      expect(withHeld.code).toBe(EApiErrorCode.RolePairForbidden);
      expect((await assign(qtv1, Requester, READ)).code).toBe(RecordChanged);

      const locked = await app.api.post(`/users/${subject.id}/lock`, by(qtv2));
      expect(locked.status).toBe(200);
      expect((await assign(qtv1, Requester, READ)).code).toBe(EApiErrorCode.UserLocked);
      expect(await held()).toHaveLength(2);
    });
  });

  describe('a user', () => {
    let id: string;

    beforeEach(() => {
      id = group.people.salesHead.id;
    });

    const readForm = async () => {
      const reply = await app.api.get(`/users/${id}`, by(qtv1));
      const { email, name, phone, defaultCompanyId, updatedAt } = userDetailSchema.parse(
        reply.data,
      );
      return { email, name, phone, defaultCompanyId, updatedAt };
    };
    const edit = (who: ISession, body: object, confirmPassword?: string) =>
      app.api.patch(`/users/${id}`, { ...by(who), body, confirmPassword });
    const press = (who: ISession, action: 'lock' | 'unlock') =>
      app.api.post(`/users/${id}/${action}`, { ...by(who), confirmPassword: PASSWORD });
    const user = (name: string): [EAuditObjectType, string] => [EAuditObjectType.User, name];
    const lines = () => linesOf(EAuditObjectType.User, id);

    it('names who saved it since, under its new name', async () => {
      const form = await readForm();
      expect((await edit(qtv2, { ...form, name: 'Tên Mới' })).status).toBe(200);

      expect(refusalOf(await edit(qtv1, { ...form, name: 'Tên Khác' }))).toEqual(
        changedBy(user('Tên Mới'), QTV2),
      );
    });

    it('refuses an old reading before the password of a new email is checked', async () => {
      const form = await readForm();
      expect((await edit(qtv2, { ...form, name: 'Tên Mới' })).status).toBe(200);

      const attempts = await app.prisma.loginAttempt.count();

      const late = await edit(qtv1, { ...form, email: 'moi@example.vn' }, 'Wrong-passw0rd');

      expect(late.code).toBe(RecordChanged);
      expect(await app.prisma.loginAttempt.count()).toBe(attempts);
    });

    it('takes the same save sent again as done; other content is refused', async () => {
      const form = await readForm();
      const before = await lines();
      const body = { ...form, name: 'Tên Mới' };
      const first = await edit(qtv1, body);

      const again = await edit(qtv1, body);

      expect([again.status, again.data]).toEqual([200, first.data]);
      expect((await lines()) - before).toBe(1);
      expect(refusalOf(await edit(qtv1, { ...form, name: 'Tên Khác' }))).toEqual(
        changedByYou(user('Tên Mới')),
      );
    });

    it('mails one temporary password, the one that works, for a new email sent twice at once', async () => {
      await app.prisma.user.update({
        where: { id },
        data: { mustChangePassword: true, tempPasswordUntil: new Date(Date.now() + 3_600_000) },
      });
      const body = { ...(await readForm()), email: 'moi@example.vn' };
      app.outbox.length = 0;

      const twice = await Promise.all([edit(qtv1, body, PASSWORD), edit(qtv1, body, PASSWORD)]);

      expect(twice.map(({ status }) => status)).toEqual([200, 200]);
      const mails = app.outbox.filter(({ subject }) => subject === 'Finny: mật khẩu tạm');
      expect(mails).toHaveLength(1);
      const password = /Mật khẩu tạm của bạn là (\S+), dùng/.exec(mails[0]?.text ?? '')?.[1];
      const login = await app.api.post('/auth/login', {
        body: { email: 'moi@example.vn', password },
        ip: IP,
      });
      expect(login.status).toBe(200);
    });

    it('names its owner, by no role, for a change they made themselves', async () => {
      const form = await readForm();
      const owner = await openSession(app, group.people.salesHead.email, { ip: IP });
      const own = await app.api.post('/auth/change-password', {
        token: owner.token,
        body: { currentPassword: PASSWORD, newPassword: 'Khac0rd!e2e' },
      });
      expect(own.status).toBe(204);

      expect(refusalOf(await edit(qtv1, { ...form, name: 'Tên Khác' }))).toEqual(
        changedBy(user(form.name), form.name, ''),
      );
    });

    it('is locked once: every later press hears it is done, the same person in another browser too (TASK-1557)', async () => {
      const before = await lines();
      expect((await press(qtv1, 'lock')).status).toBe(200);
      expect((await press(qtv1, 'lock')).code).toBe(EApiErrorCode.UserLocked);
      expect((await press(qtv2, 'lock')).code).toBe(EApiErrorCode.UserLocked);
      expect((await lines()) - before).toBe(1);
    });

    it('is unlocked once: a second press of the same person is a success', async () => {
      const before = await lines();
      expect((await press(qtv1, 'lock')).status).toBe(200);
      expect((await lines()) - before).toBe(1);

      const first = await press(qtv1, 'unlock');
      const again = await press(qtv1, 'unlock');
      expect([again.status, again.data]).toEqual([first.status, first.data]);
      expect((await press(qtv2, 'unlock')).code).toBe(EApiErrorCode.UserNotLocked);
      expect((await lines()) - before).toBe(2);
    });
  });

  describe('a company', () => {
    let id: string;

    beforeEach(() => {
      id = group.mindra.id;
    });

    const mindra: [EAuditObjectType, string] = [EAuditObjectType.Company, 'MDR'];
    const partySchema = z.looseObject({ id: z.uuid() }).nullable();
    const detailSchema = z.looseObject({
      parent: partySchema,
      chiefAccountant: partySchema,
      legalRepresentative: partySchema,
    });
    const readForm = async () => {
      const detail = detailSchema.parse((await app.api.get(`/companies/${id}`, by(qtv1))).data);
      const { name, shortName, taxCode, address, ownershipRatio, isDualRoleAllowed, updatedAt } =
        detail;
      return {
        name,
        shortName,
        taxCode,
        address,
        ownershipRatio,
        isDualRoleAllowed,
        updatedAt,
        parentId: detail.parent?.id ?? null,
        chiefAccountantId: detail.chiefAccountant?.id ?? null,
        legalRepresentativeId: detail.legalRepresentative?.id ?? null,
      };
    };
    const edit = (who: ISession, body: object) =>
      app.api.patch(`/companies/${id}`, { ...by(who), body });
    const press = (who: ISession, action: 'deactivate' | 'reactivate') =>
      app.api.post(`/companies/${id}/${action}`, by(who));
    const lines = () => linesOf(EAuditObjectType.Company, id);

    it('names who saved it since, an administrator at Hoàn Long', async () => {
      const form = await readForm();
      expect((await edit(qtv2, { ...form, address: 'Một' })).status).toBe(200);

      expect(refusalOf(await edit(qtv1, { ...form, address: 'Hai' }))).toEqual(
        changedBy(mindra, QTV2),
      );
    });

    it('takes the same save sent again as done; other content is refused', async () => {
      const form = await readForm();
      const before = await lines();
      expect((await edit(qtv1, { ...form, address: 'Một' })).status).toBe(200);
      expect((await edit(qtv1, { ...form, address: 'Một' })).status).toBe(200);

      expect((await lines()) - before).toBe(1);
      expect(refusalOf(await edit(qtv1, { ...form, address: 'Hai' }))).toEqual(
        changedByYou(mindra),
      );
    });

    it('names the chief accountant who opened its first year, not who edited it before', async () => {
      await edit(qtv2, { ...(await readForm()), address: 'Một' });
      const form = await readForm();
      const { chiefAccountant } = group.people;
      const ktt = await openSession(app, chiefAccountant.email, { ip: IP, companyId: id });
      const year = { year: 2026, startDate: '2026-01-01', endDate: '2026-12-31' };
      const opened = await app.api.post('/fiscal-years', { ...by(ktt), body: year });
      expect(opened.status).toBe(201);

      expect(refusalOf(await edit(qtv1, { ...form, address: 'Hai' }))).toEqual(
        changedBy(mindra, chiefAccountant.name, ECompanyRole.Accountant),
      );

      // A second year leaves the first period, and so the company, alone.
      const later = await readForm();
      const next = { year: 2027, startDate: '2027-01-01', endDate: '2027-12-31' };
      expect((await app.api.post('/fiscal-years', { ...by(ktt), body: next })).status).toBe(201);
      expect((await edit(qtv1, { ...later, address: 'Ba' })).status).toBe(200);
    });

    it('is stopped, then put back to work, once', async () => {
      const before = await lines();
      expect((await press(qtv1, 'deactivate')).status).toBe(200);
      expect((await press(qtv1, 'deactivate')).status).toBe(200);
      expect((await press(qtv2, 'deactivate')).code).toBe(EApiErrorCode.CompanyStatusChanged);
      expect((await press(qtv2, 'reactivate')).status).toBe(200);
      expect((await press(qtv2, 'reactivate')).status).toBe(200);
      expect((await press(qtv1, 'reactivate')).code).toBe(EApiErrorCode.CompanyStatusChanged);
      expect((await lines()) - before).toBe(2);
    });
  });

  it('a lock that holds is not made again, by whoever and however it was made', async () => {
    const target = await registerAt(app, group.hoanLong, [COMPANY_ADMIN], { name: 'QTV Bị Khóa' });
    const ceo = await openSession(app, group.people.ceoHoanLong.email, {
      ip: IP,
      companyId: group.hoanLong.id,
    });
    const press = (who: ISession, action: 'lock' | 'unlock' | 'emergency-lock') =>
      app.api.post(`/users/${target.user.id}/${action}`, { ...by(who), confirmPassword: PASSWORD });
    const { UserLocked } = EApiErrorCode;
    expect((await press(qtv1, 'lock')).status).toBe(200);
    expect((await press(qtv1, 'unlock')).status).toBe(200);
    expect((await press(ceo, 'emergency-lock')).status).toBe(200);
    expect((await press(ceo, 'emergency-lock')).code).toBe(UserLocked);
    expect((await press(qtv1, 'lock')).code).toBe(UserLocked);

    // Opened on paper by the administration command, then locked the ordinary way.
    await app.prisma.user.update({
      where: { id: target.user.id },
      data: { status: 'ACTIVE', isEmergencyLocked: false },
    });
    expect((await press(qtv2, 'lock')).status).toBe(200);
    expect((await press(ceo, 'emergency-lock')).code).toBe(UserLocked);
    expect((await press(qtv1, 'lock')).code).toBe(UserLocked);
  });

  it('an emergency lock is named by the CEO role, whatever else its author holds', async () => {
    const target = await registerAt(app, group.hoanLong, [COMPANY_ADMIN], { name: 'QTV Bị Khóa' });
    const ceo = await openSession(app, group.people.ceoHoanLong.email, {
      ip: IP,
      companyId: group.hoanLong.id,
    });
    await grantRole(app, ceo.userId, group.hoanLong.id, CompanyRole.MANAGER);
    const { email, name, phone, defaultCompanyId, updatedAt } = userDetailSchema.parse(
      (await app.api.get(`/users/${target.user.id}`, by(qtv1))).data,
    );
    const locked = await app.api.post(`/users/${target.user.id}/emergency-lock`, {
      ...by(ceo),
      confirmPassword: PASSWORD,
    });
    expect(locked.status).toBe(200);

    const late = await app.api.patch(`/users/${target.user.id}`, {
      ...by(qtv1),
      body: { email, name: 'Tên Khác', phone, defaultCompanyId, updatedAt },
    });

    expect(refusalOf(late)).toEqual(
      changedBy([EAuditObjectType.User, name], group.people.ceoHoanLong.name, ECompanyRole.Ceo),
    );
    expect(QTV1).toBe(group.people.administrator.name);
  });
});
