import { randomUUID } from 'node:crypto';
import {
  composePermissionCode,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditSource,
  ECompanyRole,
  EPermissionAction,
  IWorkingCompany,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import { composeSystemAuditContext } from '../src/common/decorators/audit-context.decorator';
import { addDays, calendarDateOf } from '../src/common/rules/calendar';
import { PermissionsService } from '../src/modules/access-control/permissions.service';
import { composeAccountEntry } from '../src/modules/accounts/account-audit';
import { AuditLogService } from '../src/modules/audit-log/audit-log.service';
import { composeYearStatusEntry } from '../src/modules/period-locks/period-lock.view';
import { ResignationJobService } from '../src/modules/scheduler/resignation-job.service';
import {
  allow,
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
import { readRoles, removeRoleUrl } from './support/roles';
import { mentionsSchema } from './support/schemas';
import { versionOf } from './support/versions';

const IP = '203.0.113.126';
const CURRENCY = 'XTS';
const VOUCHER_TYPE = 'PTH';
const { ACCOUNTANT, CHIEF_ACCOUNTANT, REPORT_VIEWER } = CompanyRole;
const KTT2 = 'Phạm Thị Hai';
const day = (date: string): Date => new Date(`${date}T00:00:00.000Z`);

/**
 * The role a "changed since read" refusal names (FIN-01 mục 6 dòng 7, 23): the one that gave the
 * right to save, at the moment of the save. The roles change through the screens here, not in the
 * database: their lines of the log are what the role is found from.
 */
describe('The role named in a "changed since read" refusal (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let admin: ISession;
  let ktt1: ICompanyActor;
  let read: string;

  /** What `resetDatabase` leaves: the catalogues of the group. */
  const dropRecords = async (): Promise<void> => {
    await app.prisma.currency.deleteMany({ where: { code: CURRENCY } });
    await app.prisma.voucherType.deleteMany({ where: { code: VOUCHER_TYPE } });
  };
  const newcomer = (roles: CompanyRole[], company: IWorkingCompany = group.hoanLong) =>
    registerAt(app, company, roles, { name: KTT2 });
  const sender = ({ accessToken, companyId }: ICompanyActor) => ({
    token: accessToken,
    companyId,
    ip: IP,
  });
  const rename = (by: ICompanyActor, name: string) =>
    app.api.patch(`/currencies/${CURRENCY}`, {
      ...sender(by),
      body: { name, decimals: 2, isBase: false, expectedUpdatedAt: read },
    });
  const save = async (by: ICompanyActor): Promise<void> => {
    expect((await rename(by, 'Tên mới')).status).toBe(200);
  };
  /** The role the refusal of KTT1, who still holds the first reading, names. */
  const namedRole = async (): Promise<string | undefined> => {
    const reply = await rename(ktt1, 'Tên khác');
    const { code, mentions } = mentionsSchema.parse(reply.body);
    expect([reply.status, code]).toEqual([409, EApiErrorCode.RecordChanged]);
    expect(mentions.slice(0, 4)).toEqual([EAuditObjectType.Currency, CURRENCY, '', KTT2]);
    return mentions[4];
  };

  const removeRole = async (
    { user }: ICompanyActor,
    role: ECompanyRole,
    company = group.hoanLong,
  ): Promise<void> => {
    const reply = await app.api.delete(await removeRoleUrl(app, user.id, company.id, role), {
      ...admin,
      confirmPassword: PASSWORD,
    });
    expect(reply.status).toBe(204);
  };
  const assignRole = async (
    { user }: ICompanyActor,
    role: ECompanyRole,
    company = group.hoanLong,
  ): Promise<void> => {
    const reply = await app.api.post(`/users/${user.id}/company-roles/${company.id}`, {
      ...admin,
      body: { roles: [role], expectedRoles: await readRoles(app, user.id, company.id) },
      confirmPassword: PASSWORD,
    });
    expect(reply.status).toBe(204);
  };
  const switchCell = async (
    role: ECompanyRole,
    action: EPermissionAction,
    isOn: boolean,
  ): Promise<void> => {
    const { version } = await app.prisma.companyRoleDefinition.findUniqueOrThrow({
      where: { code: role },
    });
    const reply = await app.api.put(`/roles/${role}/matrix`, {
      ...admin,
      body: { version, changes: [{ module: EAuditModule.Fin02, action, isOn }] },
      confirmPassword: PASSWORD,
    });
    expect(reply.status).toBe(200);
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    await dropRecords();
    group = await setUpGroup(app);
    admin = await openSession(app, group.people.administrator.email, {
      ip: IP,
      companyId: group.hoanLong.id,
    });
    ktt1 = await registerAt(app, group.hoanLong, [CHIEF_ACCOUNTANT], { name: 'Trần Thị Một' });
    const reply = await app.api.post('/currencies', {
      ...sender(ktt1),
      body: { code: CURRENCY, name: 'Thử', decimals: 2, isBase: false },
    });
    expect(reply.status).toBe(201);
    read = await versionOf(app, 'currency', CURRENCY);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropRecords();
    await app.close();
  });

  it('R153 names the role held at another company', async () => {
    await save(await newcomer([CHIEF_ACCOUNTANT], group.mindra));

    expect(await namedRole()).toBe(CHIEF_ACCOUNTANT);
  });

  it('R153 so does the refusal of a voucher type', async () => {
    const ktt2 = await newcomer([CHIEF_ACCOUNTANT], group.mindra);
    const values = {
      code: VOUCHER_TYPE,
      name: 'Phiếu thử',
      defaultPrefix: 'PTH',
      moduleCode: null,
      tt99FormNo: null,
      isCustomForm: false,
      retention: 'TEN_YEARS',
      isDirectPosting: false,
      defaultResetCycle: 'YEARLY',
      suggestedPattern: null,
      suggestedSeqLength: null,
    };
    const added = await app.api.post('/voucher-types', {
      ...sender(ktt1),
      body: values,
    });
    expect(added.status).toBe(201);
    const { id } = z.looseObject({ id: z.uuid() }).parse(added.data);
    const expectedUpdatedAt = await versionOf(app, 'voucherType', id);
    const edit = (by: ICompanyActor, name: string) =>
      app.api.patch(`/voucher-types/${id}`, {
        ...sender(by),
        body: { ...values, name, expectedUpdatedAt },
      });

    expect((await edit(ktt2, 'Phiếu một')).status).toBe(200);
    const refused = await edit(ktt1, 'Phiếu hai');

    expect(refused.status).toBe(409);
    expect(mentionsSchema.parse(refused.body).mentions.slice(3, 5)).toEqual([
      KTT2,
      CHIEF_ACCOUNTANT,
    ]);
  });

  it('E158 names the role at Hoàn Long for the lock of a shared account it lifted', async () => {
    const ktt2 = await newcomer([CHIEF_ACCOUNTANT]);
    await grantRole(app, ktt2.user.id, group.mindra.id, ACCOUNTANT);
    const account = await app.prisma.account.create({
      data: { code: '1111', name: 'Tiền mặt', level: 1, type: 'ASSET' },
    });
    const roleOf = async (before: object, after: object) =>
      app.prisma.$transaction(async (tx) => {
        const log = app.get(AuditLogService);
        const audit = {
          ...composeSystemAuditContext(EAuditSource.User),
          actorId: ktt2.user.id,
          companyId: ktt2.companyId,
        };
        await log.record(
          tx,
          audit,
          composeAccountEntry(EAuditAction.Update, account, before, after),
        );
        const line = await log.findLastChange(tx, {
          objectType: EAuditObjectType.Account,
          objectId: account.id,
          companyId: null,
          actions: [EAuditAction.Update],
        });
        return line && app.get(PermissionsService).findRoleOfChange(tx, line);
      });

    expect(await roleOf({ postingLocked: true }, { postingLocked: false })).toBe(CHIEF_ACCOUNTANT);
    // A name is changed from either company: the first in the order of QT-24 a.
    expect(await roleOf({ name: 'Tiền mặt' }, { name: 'Tiền' })).toBe(ACCOUNTANT);
  });

  it('E157 names the role at the company worked in for a rule about another one', async () => {
    const ktt2 = await newcomer([CHIEF_ACCOUNTANT]);
    const type = await app.prisma.voucherType.findFirstOrThrow({ select: { id: true } });
    const rules = `/voucher-types/${type.id}/attachment-rules`;
    const added = await app.api.post(rules, {
      ...sender(ktt1),
      body: { companyId: group.mindra.id, attachmentRequired: true, note: null },
    });
    expect(added.status).toBe(201);
    const { id } = z.looseObject({ id: z.uuid() }).parse(added.data);
    const expectedUpdatedAt = await versionOf(app, 'voucherAttachmentRule', id);
    const edit = (by: ICompanyActor, note: string) =>
      app.api.patch(`${rules}/${id}`, {
        ...sender(by),
        body: { attachmentRequired: true, note, expectedUpdatedAt },
      });

    expect((await edit(ktt2, 'Một')).status).toBe(200);
    const refused = await edit(ktt1, 'Hai');

    expect(refused.status).toBe(409);
    expect(mentionsSchema.parse(refused.body).mentions.slice(3, 5)).toEqual([
      KTT2,
      CHIEF_ACCOUNTANT,
    ]);
  });

  it('R155 names the role taken away since', async () => {
    const ktt2 = await newcomer([CHIEF_ACCOUNTANT]);
    await save(ktt2);
    await removeRole(ktt2, ECompanyRole.ChiefAccountant);

    expect(await namedRole()).toBe(CHIEF_ACCOUNTANT);
  });

  it('R155 names the role taken away, though another that may do it was given instead', async () => {
    const ktt2 = await newcomer([CHIEF_ACCOUNTANT]);
    await save(ktt2);
    await removeRole(ktt2, ECompanyRole.ChiefAccountant);
    // An accounting role needs a working employee record (QT-45.1 e).
    await createEmployee(app, ktt2.user.id, group.hoanLong.id);
    await assignRole(ktt2, ECompanyRole.Accountant);

    expect(await namedRole()).toBe(CHIEF_ACCOUNTANT);
  });

  it('R155 names the role the resignation job took away', async () => {
    const ktt2 = await newcomer([CHIEF_ACCOUNTANT]);
    await createEmployee(app, ktt2.user.id, group.hoanLong.id);
    await createEmployee(app, ktt2.user.id, group.mindra.id);
    await save(ktt2);
    await app.prisma.employee.updateMany({
      where: { userId: ktt2.user.id, companyId: group.hoanLong.id },
      data: { resignationDate: day(addDays(calendarDateOf(new Date()), -1)) },
    });
    await app.get(ResignationJobService).run(new Date());
    const where = { userId: ktt2.user.id };
    expect(await app.prisma.userCompanyRole.count({ where })).toBe(0);

    expect(await namedRole()).toBe(CHIEF_ACCOUNTANT);
  });

  it('E155 is not misled by a role change that was refused since', async () => {
    const ktt2 = await newcomer([CHIEF_ACCOUNTANT]);
    await save(ktt2);
    await app.prisma.company.update({
      where: { id: group.hoanLong.id },
      data: { allowDualRoles: false },
    });
    // The accounting roles and the cashier exclude each other there.
    const path = `/users/${ktt2.user.id}/company-roles/${group.hoanLong.id}`;
    const body = {
      roles: [ECompanyRole.Cashier],
      expectedRoles: await readRoles(app, ktt2.user.id, group.hoanLong.id),
    };
    const refused = await app.api.post(path, { ...admin, body, confirmPassword: PASSWORD });
    expect(refused.status).toBe(409);
    const where = { objectId: `${ktt2.user.id}:${group.hoanLong.id}`, action: 'REJECTED' };
    expect(await app.prisma.auditLog.count({ where })).toBe(1);

    expect(await namedRole()).toBe(CHIEF_ACCOUNTANT);
  });

  it('E156 names who reopened, or locked, the last period of a year by that right', async () => {
    const both = await newcomer([ACCOUNTANT, CHIEF_ACCOUNTANT]);
    const ceo = await newcomer([CompanyRole.CEO]);
    const audit = (by: ICompanyActor) => ({
      ...composeSystemAuditContext(EAuditSource.User),
      actorId: by.user.id,
      companyId: by.companyId,
    });
    const year = { id: randomUUID(), companyId: group.hoanLong.id };
    const roleOf = async (by: ICompanyActor, from: string, to: string) =>
      app.prisma.$transaction(async (tx) => {
        const log = app.get(AuditLogService);
        await log.record(tx, audit(by), composeYearStatusEntry(year, from, to));
        const line = await log.findLastChange(tx, {
          objectType: EAuditObjectType.FiscalYear,
          objectId: year.id,
          companyId: year.companyId,
          actions: [EAuditAction.Update],
        });
        return line && app.get(PermissionsService).findRoleOfChange(tx, line);
      });

    expect(await roleOf(both, 'OPEN', 'LOCKED')).toBe(ACCOUNTANT);
    expect(await roleOf(both, 'LOCKED', 'OPEN')).toBe(CHIEF_ACCOUNTANT);
    expect(await roleOf(ceo, 'LOCKED', 'OPEN')).toBe(CompanyRole.CEO);
  });

  it('R156 names, of several roles, the one that may do it', async () => {
    await save(await newcomer([REPORT_VIEWER, CHIEF_ACCOUNTANT]));

    expect(await namedRole()).toBe(CHIEF_ACCOUNTANT);
  });

  it('R156 names, of two that may, the first in the order of QT-24 a, at two companies too', async () => {
    const ktt2 = await newcomer([CHIEF_ACCOUNTANT]);
    await grantRole(app, ktt2.user.id, group.mindra.id, ACCOUNTANT);
    await save(ktt2);

    expect(await namedRole()).toBe(ACCOUNTANT);
  });

  it('E151 leaves out a role given after the save', async () => {
    const ktt2 = await newcomer([CHIEF_ACCOUNTANT]);
    await save(ktt2);
    // An accounting role needs a working employee record (QT-45.1 e).
    await createEmployee(app, ktt2.user.id, group.hoanLong.id);
    await assignRole(ktt2, ECompanyRole.Accountant);

    expect(await namedRole()).toBe(CHIEF_ACCOUNTANT);
  });

  it('E152 goes by the matrix as it was: a cell switched off, or on, since changes nothing', async () => {
    const ktt2 = await newcomer([REPORT_VIEWER, CHIEF_ACCOUNTANT]);
    await grantRole(app, ktt2.user.id, group.mindra.id, ACCOUNTANT);
    await switchCell(ECompanyRole.Accountant, EPermissionAction.Update, false);
    await save(ktt2);
    await switchCell(ECompanyRole.Accountant, EPermissionAction.Update, true);
    expect(await namedRole()).toBe(CHIEF_ACCOUNTANT);

    await allow(app, REPORT_VIEWER, [[EAuditModule.Fin02, EPermissionAction.Update]]);
    await switchCell(ECompanyRole.ChiefAccountant, EPermissionAction.Update, false);
    await grantRole(app, ktt1.user.id, group.hoanLong.id, REPORT_VIEWER);
    expect(await namedRole()).toBe(CHIEF_ACCOUNTANT);
  });

  it('E153 names no role when none can be found: nothing is guessed', async () => {
    const ktt2 = await newcomer([CHIEF_ACCOUNTANT]);
    await save(ktt2);
    // As if the log had lost the removal: the role is gone and no line says so.
    await app.prisma.userCompanyRole.deleteMany({ where: { userId: ktt2.user.id } });
    expect(await namedRole()).toBe('');

    // Still held, but the cell went without a line.
    await grantRole(app, ktt2.user.id, group.hoanLong.id, CHIEF_ACCOUNTANT);
    const permissionCode = composePermissionCode(EAuditModule.Fin02, EPermissionAction.Update);
    await grantRole(app, ktt1.user.id, group.hoanLong.id, ACCOUNTANT);
    await app.prisma.rolePermission.deleteMany({
      where: { role: CHIEF_ACCOUNTANT, permissionCode },
    });
    expect(await namedRole()).toBe('');
  });

  it('E154 a stop is named by the role that has "Xóa", not "Sửa"', async () => {
    await switchCell(ECompanyRole.Accountant, EPermissionAction.Delete, false);
    const ktt2 = await newcomer([ACCOUNTANT, CHIEF_ACCOUNTANT]);
    const stopped = await app.api.post(`/currencies/${CURRENCY}/deactivate`, {
      ...sender(ktt2),
      body: { expectedUpdatedAt: read },
    });
    expect(stopped.status).toBeLessThan(300);

    expect(await namedRole()).toBe(CHIEF_ACCOUNTANT);
  });
});
