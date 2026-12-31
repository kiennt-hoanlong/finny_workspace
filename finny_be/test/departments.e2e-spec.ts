import { randomUUID } from 'node:crypto';
import {
  ADMIN_LIST_PAGE_SIZE,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditRejectionReason,
  ECompanyStatus,
  EDepartmentStatus,
  EPermissionAction,
  ERecordHistoryChange,
  ERecordHistoryField,
} from '@finny/shared';
import { CompanyRole, EmployeeStatus, OutboxStatus, User, UserStatus } from '@prisma/client';
import { z } from 'zod';
import {
  allow,
  createCompany,
  grantRole,
  IGroup,
  ISession,
  openSession,
  setUpGroup,
  signIn,
  waitFor,
} from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { expectHistoryInTwenties } from './support/history';
import {
  departmentFormOptionsSchema,
  departmentSchema,
  departmentTreeSchema,
  fieldsRejectedSchema,
  mentionsSchema,
  pageMetaSchema,
  recordHistoryEntrySchema,
} from './support/schemas';

const MAX_ATTEMPTS = Number(process.env.LOGIN_MAX_ATTEMPTS);
const HR_IP = '203.0.113.90';
const USER_IP = '203.0.113.91';
const WRONG = 'Wrong-passw0rd';
const TIME = String.raw`\d{2}:\d{2} \d{2}\/\d{2}\/\d{4}`;
const CONTROL_SUBJECT = 'Finny: thông báo kiểm soát';
const TAIL = `lúc ${TIME}\\. Hãy xem lại nếu việc này không theo chỉ đạo$`;
const ALL_ACTIONS = { canEdit: true, canDeactivate: true, canReactivate: false, canDelete: true };
const NO_ACTIONS = { canEdit: false, canDeactivate: false, canReactivate: false, canDelete: false };

const historySchema = z.strictObject({
  success: z.literal(true),
  data: z.array(recordHistoryEntrySchema),
  meta: pageMetaSchema,
});

const vietnamDay = (offsetDays = 0): string =>
  new Date(Date.now() + 7 * 3_600_000 + offsetDays * 86_400_000).toISOString().slice(0, 10);

describe('FIN-01 UC 4.7: departments', () => {
  let app: ITestApp;
  let group: IGroup;
  let admin: User;
  let hr: User;
  let chief: User;
  let ceo: User;
  let director: User;
  let qc: User;
  let strategy: User;
  /** Trưởng bộ phận nhân sự, holding the HR role, working in Mindra. */
  let ns: ISession;

  const settled = (): Promise<void> =>
    waitFor(
      async () =>
        (await app.prisma.notificationOutbox.count({ where: { status: OutboxStatus.PENDING } })) ===
        0,
    );
  const controlMails = () => app.outbox.filter(({ subject }) => subject === CONTROL_SUBJECT);
  const controlMailsTo = (user: User) => controlMails().filter(({ to }) => to === user.email);
  const treeOf = async (session: ISession) =>
    departmentTreeSchema.parse((await app.api.get('/departments', { token: session.token })).data);
  const optionsOf = async (session: ISession, id?: string) =>
    departmentFormOptionsSchema.parse(
      (
        await app.api.get(id ? `/departments/${id}/form-options` : '/departments/form-options', {
          token: session.token,
        })
      ).data,
    );
  const create = (session: ISession, body: object): Promise<IReply> =>
    app.api.post('/departments', { ...session, body, ip: HR_IP });
  const edit = (session: ISession, id: string, body: object): Promise<IReply> =>
    app.api.patch(`/departments/${id}`, { ...session, body, ip: HR_IP });
  const deactivate = (session: ISession, id: string): Promise<IReply> =>
    app.api.post(`/departments/${id}/deactivate`, { ...session, ip: HR_IP });
  const reactivate = (session: ISession, id: string): Promise<IReply> =>
    app.api.post(`/departments/${id}/reactivate`, { ...session, ip: HR_IP });
  const remove = (session: ISession, id: string): Promise<IReply> =>
    app.api.delete(`/departments/${id}`, { ...session, ip: HR_IP });
  const departmentOf = (companyId: string, code: string) =>
    app.prisma.department.findUniqueOrThrow({ where: { companyId_code: { companyId, code } } });
  const employeeOf = (companyId: string, user: User) =>
    app.prisma.employee.findUniqueOrThrow({
      where: { companyId_userId: { companyId, userId: user.id } },
    });
  /** The Edit dialog as the page would send it back, with some fields changed. */
  const formOf = async (session: ISession, id: string, changes: object = {}) => {
    const row = (await treeOf(session)).rows.find((department) => department.id === id);
    if (!row) {
      throw new Error(`Department ${id} is not in the tree`);
    }
    return {
      name: row.name,
      parentId: row.parentId,
      headEmployeeId: row.head?.employeeId ?? null,
      updatedAt: row.updatedAt,
      ...changes,
    };
  };
  const newDepartment = (changes: object = {}) => ({
    code: 'KT',
    name: 'Nhóm Kiểm thử tự động',
    parentId: null,
    headEmployeeId: null,
    ...changes,
  });
  const created = async (session: ISession, changes: object = {}): Promise<string> => {
    const reply = await create(session, newDepartment(changes));
    if (reply.status !== 201) {
      throw new Error(`create answered ${reply.status}: ${JSON.stringify(reply.body)}`);
    }
    return departmentSchema.parse(reply.data).id;
  };
  const fieldErrorsOf = (reply: IReply) =>
    fieldsRejectedSchema
      .parse(reply.body)
      .fieldErrors.map(({ field, code, mentions }) => ({ field, code, mentions }));
  const fieldCodesOf = (reply: IReply) =>
    fieldErrorsOf(reply).map(({ field, code }) => [field, code]);
  /** An employee record written straight to the database. */
  const addEmployee = async (
    companyId: string,
    departmentId: string,
    userId: string | null,
    status: EmployeeStatus = EmployeeStatus.ACTIVE,
  ) =>
    app.prisma.employee.create({
      data: {
        companyId,
        departmentId,
        userId,
        code: randomUUID().slice(0, 8),
        fullName: 'Nhân viên thử',
        status,
      },
    });
  const rejections = () =>
    app.prisma.auditLog.findMany({
      where: { action: EAuditAction.Rejected },
      orderBy: { seq: 'asc' },
    });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    app.refusedAddresses.clear();
    group = await setUpGroup(app);
    ({
      administrator: admin,
      hrHead: hr,
      chiefAccountant: chief,
      ceoHoanLong: ceo,
      directorMindra: director,
      qcHead: qc,
      strategyHead: strategy,
    } = group.people);
    ns = await openSession(app, hr.email, { ip: HR_IP, companyId: group.mindra.id });
  });

  afterEach(() => settled());

  afterAll(() => app.close());

  describe('the tree (step 1)', () => {
    it('H20 shows the tree of Mindra by code in each level, counting working records only', async () => {
      const qcDepartment = await departmentOf(group.mindra.id, 'QC');
      await addEmployee(group.mindra.id, qcDepartment.id, null, EmployeeStatus.RESIGNED);
      const child = await created(ns, { code: 'A1', parentId: qcDepartment.id });

      const tree = await treeOf(ns);

      expect(tree.canCreate).toBe(true);
      expect(tree.rows.map(({ code, depth }) => [code, depth])).toEqual([
        ['BGD', 0],
        ['CL', 0],
        ['PT', 0],
        ['QC', 0],
        ['A1', 1],
      ]);
      const qcRow = tree.rows.find(({ code }) => code === 'QC');
      expect(qcRow).toMatchObject({
        name: 'Bộ phận QC',
        head: { employeeId: (await employeeOf(group.mindra.id, qc)).id },
        activeEmployeeCount: 1,
        status: EDepartmentStatus.Active,
        actions: ALL_ACTIONS,
      });
      expect(tree.rows.find(({ id }) => id === child)?.parentId).toBe(qcDepartment.id);
    });

    it('E24 shows an empty tree, and nobody to head a department, at a company without any', async () => {
      const x = await createCompany(app, { code: 'X' });
      await grantRole(app, hr.id, x.id, CompanyRole.HR);
      const atX = await openSession(app, hr.email, { ip: HR_IP, companyId: x.id });

      expect(await treeOf(atX)).toEqual({ rows: [], canCreate: true });
      expect(await optionsOf(atX)).toEqual({ parents: [], heads: [] });
    });

    it('R32 gives someone with only View of FIN-01-HR no write, refuses each and logs it', async () => {
      const ktt = await openSession(app, chief.email, { ip: USER_IP, companyId: group.mindra.id });
      const qcId = (await departmentOf(group.mindra.id, 'QC')).id;

      const tree = await treeOf(ktt);
      expect(tree.canCreate).toBe(false);
      expect(tree.rows.map(({ actions }) => actions)).toEqual(tree.rows.map(() => NO_ACTIONS));
      const replies = [
        await create(ktt, newDepartment()),
        await edit(ktt, qcId, await formOf(ns, qcId, { name: 'QC mới' })),
        await deactivate(ktt, qcId),
        await reactivate(ktt, qcId),
        await remove(ktt, qcId),
      ];

      expect(replies.map(({ status, code }) => [status, code])).toEqual(
        replies.map(() => [403, EApiErrorCode.PermissionDenied]),
      );
      const refused = await rejections();
      expect(refused).toHaveLength(5);
      expect(refused.every(({ module }) => module === EAuditModule.Fin01Hr)).toBe(true);
      for (const { after } of refused) {
        expect(after).toMatchObject({ reason: EAuditRejectionReason.MissingPermission });
      }
    });

    it('R33 refuses a write to an administrator whose other role has the cell, as a hard lock (QT-31.6)', async () => {
      await allow(app, CompanyRole.MANAGER, [
        [EAuditModule.Fin01Hr, EPermissionAction.View],
        [EAuditModule.Fin01Hr, EPermissionAction.Update],
      ]);
      const qt = await openSession(app, admin.email, { ip: USER_IP });
      const qcId = (await departmentOf(group.mindra.id, 'QC')).id;

      expect((await treeOf(qt)).rows.find(({ id }) => id === qcId)?.actions).toEqual(NO_ACTIONS);
      const reply = await edit(qt, qcId, await formOf(ns, qcId, { headEmployeeId: null }));

      expect(reply.status).toBe(403);
      expect(reply.code).toBe(EApiErrorCode.PermissionDenied);
      const [refused] = await rejections();
      expect(refused?.after).toMatchObject({
        attempted: 'FIN-01-HR.update',
        reason: EAuditRejectionReason.HardLock,
      });
      expect((await departmentOf(group.mindra.id, 'QC')).headUserId).toBe(qc.id);
    });

    it('R35 lets nobody write at an inactive company', async () => {
      const x = await createCompany(app, { code: 'X' });
      await grantRole(app, hr.id, x.id, CompanyRole.HR);
      const department = await app.prisma.department.create({
        data: { companyId: x.id, code: 'D', name: 'Phòng D' },
      });
      await app.prisma.company.update({
        where: { id: x.id },
        data: { status: ECompanyStatus.Inactive },
      });
      const atX = await openSession(app, hr.email, { ip: HR_IP, companyId: x.id });

      const tree = await treeOf(atX);
      expect(tree.canCreate).toBe(false);
      expect(tree.rows[0]?.actions).toEqual(NO_ACTIONS);
      const replies = [
        await create(atX, newDepartment()),
        await edit(atX, department.id, await formOf(atX, department.id, { name: 'Phòng E' })),
        await remove(atX, department.id),
      ];
      expect(replies.map(({ status, code }) => [status, code])).toEqual(
        replies.map(() => [403, EApiErrorCode.CompanyInactive]),
      );
    });

    it('answers 404 for a department of another company', async () => {
      const hoanLongHr = (await departmentOf(group.hoanLong.id, 'NS')).id;

      expect(
        (await app.api.get(`/departments/${hoanLongHr}/form-options`, { token: ns.token })).status,
      ).toBe(404);
      expect(
        (
          await edit(ns, hoanLongHr, {
            name: 'X',
            parentId: null,
            headEmployeeId: null,
            updatedAt: new Date().toISOString(),
          })
        ).status,
      ).toBe(404);
      expect((await remove(ns, hoanLongHr)).status).toBe(404);
    });
  });

  describe('adding and editing (steps 2 to 4)', () => {
    it('H21 saves the department under its parent in the working company, logs it and tells nobody', async () => {
      const qcDepartment = await departmentOf(group.mindra.id, 'QC');

      const reply = await create(ns, newDepartment({ parentId: qcDepartment.id }));

      expect(reply.status).toBe(201);
      const department = departmentSchema.parse(reply.data);
      expect(department).toMatchObject({
        code: 'KT',
        parentId: qcDepartment.id,
        head: null,
        status: EDepartmentStatus.Active,
      });
      const stored = await app.prisma.department.findUniqueOrThrow({
        where: { id: department.id },
      });
      expect(stored.companyId).toBe(group.mindra.id);
      const [line] = await app.prisma.auditLog.findMany({
        where: { objectId: department.id, action: EAuditAction.Create },
      });
      expect(line).toMatchObject({ module: EAuditModule.Fin01Hr, companyId: group.mindra.id });
      await settled();
      expect(controlMails()).toEqual([]);
    });

    it('H22 tells the director of the company about a head chosen, not the head', async () => {
      const head = await employeeOf(group.mindra.id, qc);

      await created(ns, { headEmployeeId: head.id });

      await settled();
      expect(controlMailsTo(director).map(({ text }) => text)).toEqual([
        expect.stringMatching(
          new RegExp(
            `^Trưởng bộ phận nhân sự vừa đặt Trưởng bộ phận QC làm trưởng phòng Nhóm Kiểm thử tự động tại Mindra ${TAIL}`,
          ),
        ),
      ]);
      expect([...controlMailsTo(qc), ...controlMailsTo(ceo)]).toEqual([]);
    });

    it('H23 saves a new name and parent, keeps the head and the code, logs before and after', async () => {
      const strategyDepartment = await departmentOf(group.mindra.id, 'CL');
      const board = await departmentOf(group.mindra.id, 'BGD');

      const reply = await edit(
        ns,
        strategyDepartment.id,
        await formOf(ns, strategyDepartment.id, { name: 'Ban Chiến lược', parentId: board.id }),
      );

      expect(departmentSchema.parse(reply.data)).toMatchObject({
        code: 'CL',
        name: 'Ban Chiến lược',
        parentId: board.id,
        head: { employeeId: (await employeeOf(group.mindra.id, strategy)).id },
      });
      const [line] = await app.prisma.auditLog.findMany({
        where: { objectId: strategyDepartment.id, action: EAuditAction.Update },
      });
      expect([line?.before, line?.after]).toEqual([
        { name: 'Bộ phận Chiến lược', parentId: null },
        { name: 'Ban Chiến lược', parentId: board.id },
      ]);
      await settled();
      expect(controlMails()).toEqual([]);
    });

    it('H24 tells the director once per save about a head changed, then removed', async () => {
      const qcId = (await departmentOf(group.mindra.id, 'QC')).id;
      const newHead = await employeeOf(group.mindra.id, strategy);

      await edit(ns, qcId, await formOf(ns, qcId, { headEmployeeId: newHead.id }));
      await settled();
      await edit(ns, qcId, await formOf(ns, qcId, { headEmployeeId: null }));
      await settled();

      expect(controlMailsTo(director).map(({ text }) => text)).toEqual([
        expect.stringMatching(
          new RegExp(
            `^Trưởng bộ phận nhân sự vừa đặt Trưởng bộ phận chiến lược làm trưởng phòng Bộ phận QC tại Mindra ${TAIL}`,
          ),
        ),
        expect.stringMatching(
          new RegExp(
            `^Trưởng bộ phận nhân sự vừa bỏ trưởng phòng của Bộ phận QC tại Mindra ${TAIL}`,
          ),
        ),
      ]);
    });

    it('H25 offers a head without the manager role, marked, and saves it (3e)', async () => {
      const qcId = (await departmentOf(group.mindra.id, 'QC')).id;
      const directorRecord = await employeeOf(group.mindra.id, director);

      const options = await optionsOf(ns, qcId);
      expect(options.heads).toContainEqual(
        expect.objectContaining({ employeeId: directorRecord.id, isManager: false }),
      );
      expect(options.heads).toContainEqual(
        expect.objectContaining({
          employeeId: (await employeeOf(group.mindra.id, qc)).id,
          isManager: true,
        }),
      );

      const reply = await edit(
        ns,
        qcId,
        await formOf(ns, qcId, { headEmployeeId: directorRecord.id }),
      );
      expect(reply.status).toBe(200);
    });

    describe('a head without the manager role, reported to the administrators (3e, Bảng 3.3c)', () => {
      const adminRole = (userId: string) => ({
        userId_companyId_role: {
          userId,
          companyId: group.mindra.id,
          role: CompanyRole.COMPANY_ADMIN,
        },
      });
      const makeAdmin = (userId: string) =>
        app.prisma.userCompanyRole.upsert({
          where: adminRole(userId),
          create: adminRole(userId).userId_companyId_role,
          update: {},
        });
      const roleMails = () => app.outbox.filter(({ text }) => text.includes('Hãy gán vai trò'));
      const isReported = (reply: IReply): boolean | undefined =>
        departmentSchema.parse(reply.data).isHeadWithoutRoleReported;

      it('H74 tells them when such a head is set, by an add or an edit, and only then', async () => {
        await makeAdmin(admin.id);
        const directorId = (await employeeOf(group.mindra.id, director)).id;
        const managerId = (await employeeOf(group.mindra.id, qc)).id;

        const added = await create(
          ns,
          newDepartment({ name: 'Nhóm Thử', headEmployeeId: directorId }),
        );
        expect(isReported(added)).toBe(true);
        const { id } = departmentSchema.parse(added.data);
        const save = async (changes: object) =>
          isReported(await edit(ns, id, await formOf(ns, id, changes)));
        // The head stays: there is nothing new to tell.
        expect(await save({ name: 'Nhóm Thử 2' })).toBe(false);
        expect(await save({ headEmployeeId: managerId })).toBe(false);
        expect(await save({ headEmployeeId: null })).toBe(false);
        expect(await save({ headEmployeeId: directorId })).toBe(true);
        await settled();

        const sentence = (name: string) =>
          `Trưởng bộ phận nhân sự vừa đặt ${director.name} làm trưởng phòng ${name} tại Mindra. Người này chưa giữ vai trò Quản lý. Hãy gán vai trò Quản lý nếu cần`;
        expect(roleMails().map(({ to, text }) => [to, text])).toEqual([
          [admin.email, expect.stringContaining(sentence('Nhóm Thử'))],
          [admin.email, expect.stringContaining(sentence('Nhóm Thử 2'))],
        ]);
      });

      it('E84 claims nothing without an active administrator; one who is the head is told too', async () => {
        await app.prisma.userCompanyRole.deleteMany({
          where: { companyId: group.mindra.id, role: CompanyRole.COMPANY_ADMIN },
        });
        const headEmployeeId = (await employeeOf(group.mindra.id, director)).id;

        const first = await create(ns, newDepartment({ headEmployeeId }));
        expect(isReported(first)).toBe(false);
        await settled();
        expect(roleMails()).toEqual([]);

        await makeAdmin(director.id);
        const second = await create(ns, newDepartment({ code: 'KT8', headEmployeeId }));
        expect(isReported(second)).toBe(true);
        await settled();
        expect(roleMails().map(({ to }) => to)).toEqual([director.email]);
      });
    });

    it('H30 takes a code used in another company', async () => {
      const atHoanLong = await openSession(app, hr.email, {
        ip: HR_IP,
        companyId: group.hoanLong.id,
      });

      const reply = await create(atHoanLong, newDepartment({ code: 'QC' }));

      expect(reply.status).toBe(201);
    });

    it('E20 takes the longest code and name, accents kept', async () => {
      const name = `Phòng Kiểm soát chất lượng ${'Đ'.repeat(173)}`;

      const reply = await create(ns, newDepartment({ code: 'Q'.repeat(30), name }));

      expect(departmentSchema.parse(reply.data).name).toBe(name);
      expect(name).toHaveLength(200);
      expect((await create(ns, newDepartment({ code: 'Q'.repeat(31) }))).code).toBe(
        EApiErrorCode.ValidationFailed,
      );
    });

    it('R24 names both missing fields at once', async () => {
      const reply = await create(ns, newDepartment({ code: '', name: ' ' }));

      expect(fieldCodesOf(reply)).toEqual([
        ['code', EApiErrorCode.FieldRequired],
        ['name', EApiErrorCode.FieldRequired],
      ]);
    });

    it('US-07 R71 refuses a new code with other characters, among the other fields', async () => {
      expect(fieldCodesOf(await create(ns, newDepartment({ code: 'KẾ TOÁN', name: '' })))).toEqual([
        ['code', EApiErrorCode.DepartmentCodeInvalid],
        ['name', EApiErrorCode.FieldRequired],
      ]);
      expect(await app.prisma.department.count({ where: { name: '' } })).toBe(0);
      expect((await create(ns, newDepartment({ code: ' Kt-1_a.B ' }))).status).toBe(201);
    });

    it('US-07 E74 still edits a department whose old code has other characters', async () => {
      const old = await app.prisma.department.create({
        data: { companyId: group.mindra.id, code: 'KẾ TOÁN', name: 'Phòng Kế toán' },
      });

      const reply = await edit(ns, old.id, await formOf(ns, old.id, { name: 'Tên mới' }));

      expect(departmentSchema.parse(reply.data)).toMatchObject({
        code: 'KẾ TOÁN',
        name: 'Tên mới',
      });
    });

    it('R25 refuses a code already used in the working company (3b)', async () => {
      expect(fieldErrorsOf(await create(ns, newDepartment({ code: ' QC ' })))).toEqual([
        { field: 'code', code: EApiErrorCode.DepartmentCodeTaken, mentions: ['Mindra', 'QC'] },
      ]);
    });

    it('R26 refuses an inactive parent, itself, one below it, and one of another company (3c)', async () => {
      const strategyId = (await departmentOf(group.mindra.id, 'CL')).id;
      const inactive = await created(ns, { code: 'OFF' });
      await deactivate(ns, inactive);
      const below = await created(ns, { code: 'SUB', parentId: strategyId });
      const elsewhere = (await departmentOf(group.hoanLong.id, 'NS')).id;

      for (const parentId of [inactive, strategyId, below, elsewhere]) {
        const reply = await edit(ns, strategyId, await formOf(ns, strategyId, { parentId }));
        expect(fieldCodesOf(reply)).toEqual([['parentId', EApiErrorCode.DepartmentParentInvalid]]);
      }
      expect(fieldCodesOf(await create(ns, newDepartment({ parentId: inactive })))).toEqual([
        ['parentId', EApiErrorCode.DepartmentParentInvalid],
      ]);
      const options = await optionsOf(ns, strategyId);
      expect(options.parents.map(({ code }) => code)).toEqual(['BGD', 'PT', 'QC']);
    });

    it('R27 refuses a head without a working record here, or with a record not linked to an account', async () => {
      const qcId = (await departmentOf(group.mindra.id, 'QC')).id;
      const elsewhere = await employeeOf(group.hoanLong.id, chief);
      const resigned = await addEmployee(group.mindra.id, qcId, null, EmployeeStatus.RESIGNED);
      const unlinked = await addEmployee(group.mindra.id, qcId, null);

      for (const [record, code] of [
        [elsewhere, EApiErrorCode.DepartmentHeadNotEmployed],
        [resigned, EApiErrorCode.DepartmentHeadNotEmployed],
        [unlinked, EApiErrorCode.DepartmentHeadNotLinked],
      ] as const) {
        expect(
          fieldCodesOf(await create(ns, newDepartment({ headEmployeeId: record.id }))),
        ).toEqual([['headEmployeeId', code]]);
      }
      const heads = (await optionsOf(ns)).heads.map(({ employeeId }) => employeeId);
      expect(heads).not.toContain(unlinked.id);
      expect(heads).not.toContain(resigned.id);
    });

    it('R28 refuses a locked head by name, and the caller as head', async () => {
      await app.prisma.user.update({ where: { id: qc.id }, data: { status: UserStatus.LOCKED } });
      const own = await addEmployee(
        group.mindra.id,
        (await departmentOf(group.mindra.id, 'PT')).id,
        hr.id,
      );

      expect(
        fieldErrorsOf(
          await create(
            ns,
            newDepartment({ headEmployeeId: (await employeeOf(group.mindra.id, qc)).id }),
          ),
        ),
      ).toEqual([
        {
          field: 'headEmployeeId',
          code: EApiErrorCode.UserLocked,
          mentions: ['Trưởng bộ phận QC'],
        },
      ]);
      expect(fieldCodesOf(await create(ns, newDepartment({ headEmployeeId: own.id })))).toEqual([
        ['headEmployeeId', EApiErrorCode.CannotActOnSelf],
      ]);
      expect((await optionsOf(ns)).heads.map(({ employeeId }) => employeeId)).not.toContain(own.id);
    });

    it('H120 R120 offers no one with a last working day as head, on Add and Edit, and refuses one by name (QT-43.7 b)', async () => {
      const qcId = (await departmentOf(group.mindra.id, 'QC')).id;
      const strategyId = (await departmentOf(group.mindra.id, 'CL')).id;
      const leaving = await employeeOf(group.mindra.id, qc);
      const offered = async (id?: string) =>
        (await optionsOf(ns, id)).heads.map(({ employeeId }) => employeeId);
      expect(await offered()).toContain(leaving.id);

      await app.prisma.employee.update({
        where: { id: leaving.id },
        data: { resignationDate: new Date('2027-01-20') },
      });

      expect(await offered()).not.toContain(leaving.id);
      expect(await offered(strategyId)).not.toContain(leaving.id);
      const refusal = [
        {
          field: 'headEmployeeId',
          code: EApiErrorCode.PersonHasResignation,
          mentions: ['Trưởng bộ phận QC', '2027-01-20', 'Mindra'],
        },
      ];
      expect(
        fieldErrorsOf(await create(ns, newDepartment({ headEmployeeId: leaving.id }))),
      ).toEqual(refusal);
      expect(
        fieldErrorsOf(
          await edit(ns, strategyId, await formOf(ns, strategyId, { headEmployeeId: leaving.id })),
        ),
      ).toEqual(refusal);

      // The department he heads now keeps him until someone else is chosen (QT-17 f).
      expect(await offered(qcId)).toContain(leaving.id);
      const kept = await edit(ns, qcId, await formOf(ns, qcId, { name: 'Bộ phận Kiểm thử' }));
      expect(kept.status).toBe(200);
    });

    it('E120 offers the person again once the last working day is cancelled (QT-43.7 b)', async () => {
      const leaving = await employeeOf(group.mindra.id, qc);
      const resignation = (date: Date | null) =>
        app.prisma.employee.update({ where: { id: leaving.id }, data: { resignationDate: date } });
      await resignation(new Date('2027-01-20'));
      await resignation(null);

      const heads = (await optionsOf(ns)).heads.map(({ employeeId }) => employeeId);
      const reply = await create(ns, newDepartment({ headEmployeeId: leaving.id }));

      expect(heads).toContain(leaving.id);
      expect(reply.status).toBe(201);
    });

    it('E16 still offers a head under a temporary lock', async () => {
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
        await signIn(app, qc.email, { ip: USER_IP, password: WRONG });
      }

      expect((await optionsOf(ns)).heads.map(({ employeeId }) => employeeId)).toContain(
        (await employeeOf(group.mindra.id, qc)).id,
      );
    });

    it('E21 keeps a locked head on a save that leaves him, and tells nobody (QT-17 f)', async () => {
      await app.prisma.user.update({ where: { id: qc.id }, data: { status: UserStatus.LOCKED } });
      const qcId = (await departmentOf(group.mindra.id, 'QC')).id;

      expect((await optionsOf(ns, qcId)).heads.map(({ employeeId }) => employeeId)).toContain(
        (await employeeOf(group.mindra.id, qc)).id,
      );
      const reply = await edit(ns, qcId, await formOf(ns, qcId, { name: 'Bộ phận Kiểm thử' }));

      expect(reply.status).toBe(200);
      await settled();
      expect(controlMails()).toEqual([]);
    });

    it('E22 lets the HR head edit the department he heads, keeping himself as head', async () => {
      const atHoanLong = await openSession(app, hr.email, {
        ip: HR_IP,
        companyId: group.hoanLong.id,
      });
      const own = (await departmentOf(group.hoanLong.id, 'NS')).id;

      const reply = await edit(
        atHoanLong,
        own,
        await formOf(atHoanLong, own, { name: 'Phòng Nhân sự' }),
      );

      expect(reply.status).toBe(200);
    });

    it('E23 does not offer someone without a record at Mindra', async () => {
      const heads = (await optionsOf(ns, (await departmentOf(group.mindra.id, 'QC')).id)).heads;

      expect(heads.map(({ name }) => name)).not.toContain('Kế toán trưởng');
      expect(heads.map(({ name }) => name)).not.toContain('Trưởng bộ phận nhân sự');
    });

    it('R34 refuses a body that changes the code or names a company', async () => {
      const qcId = (await departmentOf(group.mindra.id, 'QC')).id;

      for (const extra of [{ code: 'QC2' }, { companyId: group.hoanLong.id }]) {
        expect((await edit(ns, qcId, { ...(await formOf(ns, qcId)), ...extra })).code).toBe(
          EApiErrorCode.ValidationFailed,
        );
      }
      expect((await create(ns, { ...newDepartment(), companyId: group.hoanLong.id })).code).toBe(
        EApiErrorCode.ValidationFailed,
      );
      expect((await departmentOf(group.mindra.id, 'QC')).companyId).toBe(group.mindra.id);
    });

    it('refuses a save over a newer one of the same person (MSG-CHUNG-03)', async () => {
      const qcId = (await departmentOf(group.mindra.id, 'QC')).id;
      const stale = await formOf(ns, qcId, { name: 'Một' });
      await edit(ns, qcId, await formOf(ns, qcId, { name: 'Hai' }));

      expect((await edit(ns, qcId, stale)).code).toBe(EApiErrorCode.RecordChangedByYou);
    });

    it('E07 creates one department when the same code is sent twice at once', async () => {
      const replies = await Promise.all([
        create(ns, newDepartment({ code: 'SAME' })),
        create(ns, newDepartment({ code: 'SAME' })),
      ]);

      expect(replies.map(({ status }) => status).sort()).toEqual([201, 400]);
      const refused = replies.find(({ status }) => status === 400);
      expect(refused && fieldErrorsOf(refused)).toEqual([
        { field: 'code', code: EApiErrorCode.DepartmentCodeTaken, mentions: ['Mindra', 'SAME'] },
      ]);
      expect(
        await app.prisma.department.count({ where: { companyId: group.mindra.id, code: 'SAME' } }),
      ).toBe(1);
    });

    it('E08 never makes a cycle when two departments are set under each other at once', async () => {
      const a = await created(ns, { code: 'A' });
      const b = await created(ns, { code: 'B' });
      const [formA, formB] = [
        await formOf(ns, a, { parentId: b }),
        await formOf(ns, b, { parentId: a }),
      ];

      const replies = await Promise.all([edit(ns, a, formA), edit(ns, b, formB)]);

      expect(replies.filter(({ status }) => status === 200).length).toBeLessThanOrEqual(1);
      const [storedA, storedB] = await Promise.all(
        [a, b].map((id) => app.prisma.department.findUniqueOrThrow({ where: { id } })),
      );
      expect(storedA?.parentId === b && storedB?.parentId === a).toBe(false);
    });
  });

  describe('deactivating, reactivating and deleting (steps 5 and 6)', () => {
    it('H26 deactivates a leaf, no longer offers it as a parent, and reactivates it, logging each', async () => {
      const leaf = await created(ns);

      const off = await deactivate(ns, leaf);
      expect(departmentSchema.parse(off.data).status).toBe(EDepartmentStatus.Inactive);
      expect((await treeOf(ns)).rows.find(({ id }) => id === leaf)?.actions).toEqual({
        ...ALL_ACTIONS,
        canDeactivate: false,
        canReactivate: true,
      });
      expect((await optionsOf(ns)).parents.map(({ id }) => id)).not.toContain(leaf);

      const on = await reactivate(ns, leaf);
      expect(departmentSchema.parse(on.data).status).toBe(EDepartmentStatus.Active);
      const lines = await app.prisma.auditLog.findMany({
        where: { objectId: leaf, action: EAuditAction.Update },
        orderBy: { seq: 'asc' },
      });
      expect(lines.map(({ after }) => after)).toEqual([
        { status: 'INACTIVE' },
        { status: 'ACTIVE' },
      ]);
      expect((await deactivate(ns, await created(ns, { code: 'KT2' }))).status).toBe(200);
      expect((await reactivate(ns, leaf)).status).toBe(200);
      expect(
        await app.prisma.auditLog.count({
          where: { objectId: leaf, action: EAuditAction.Update },
        }),
      ).toBe(2);
    });

    it('H27 deletes a department nothing uses, and logs it', async () => {
      const unused = await created(ns);

      const reply = await remove(ns, unused);

      expect(reply.status).toBe(204);
      expect((await treeOf(ns)).rows.map(({ id }) => id)).not.toContain(unused);
      expect(
        await app.prisma.auditLog.count({
          where: { objectId: unused, action: EAuditAction.Delete },
        }),
      ).toBe(1);
    });

    it('R72 names who deleted a department meanwhile to whoever opens, saves, stops or uses it again (MSG-CHUNG-10); deleted twice by one person, it is done', async () => {
      const id = await created(ns, { code: 'KT9' });
      const form = await formOf(ns, id);
      expect((await remove(ns, id)).status).toBe(204);

      for (const reply of [
        await app.api.get(`/departments/${id}/form-options`, { token: ns.token }),
        await edit(ns, id, form),
        await app.api.post(`/departments/${id}/deactivate/checks`, { ...ns, ip: HR_IP }),
        await deactivate(ns, id),
        await reactivate(ns, id),
      ]) {
        expect(reply.status).toBe(409);
        expect(mentionsSchema.parse(reply.body)).toMatchObject({
          code: EApiErrorCode.DepartmentRemoved,
          mentions: ['KT9', 'Trưởng bộ phận nhân sự', 'HR', expect.any(String)],
        });
      }
      expect((await remove(ns, id)).status).toBe(204);
      expect(
        await app.prisma.auditLog.count({ where: { objectId: id, action: EAuditAction.Delete } }),
      ).toBe(1);
    });

    it('R73 finds nothing for a department of another company, there or deleted, or that never was', async () => {
      const id = await created(ns, { code: 'KT9' });
      const atHoanLong = await openSession(app, group.people.hrHead.email, {
        ip: HR_IP,
        companyId: group.hoanLong.id,
      });
      expect((await remove(atHoanLong, id)).status).toBe(404);
      expect((await remove(ns, id)).status).toBe(204);
      expect((await remove(atHoanLong, id)).status).toBe(404);
      expect((await remove(ns, randomUUID())).status).toBe(404);
      // Someone who may only look at departments is not told who deleted one.
      const ktt = await openSession(app, chief.email, {
        ip: USER_IP,
        companyId: group.mindra.id,
      });
      expect(
        (await app.api.get(`/departments/${id}/form-options`, { token: ktt.token })).status,
      ).toBe(404);
    });

    it('R29 refuses to deactivate a department with an active child (5a)', async () => {
      const parent = (await departmentOf(group.mindra.id, 'PT')).id;
      await created(ns, { parentId: parent });

      const reply = await deactivate(ns, parent);

      expect(reply.status).toBe(409);
      expect(reply.code).toBe(EApiErrorCode.DepartmentHasActiveChildren);
    });

    it('R30 refuses to reactivate a child under an inactive parent, naming the parent (5b)', async () => {
      const parent = await created(ns, { code: 'KT2' });
      const child = await created(ns, { parentId: parent });
      await deactivate(ns, child);
      await deactivate(ns, parent);

      const reply = await reactivate(ns, child);

      expect(mentionsSchema.parse(reply.body)).toMatchObject({
        code: EApiErrorCode.DepartmentParentInactive,
        mentions: ['KT2'],
      });
      expect((await app.prisma.department.findUniqueOrThrow({ where: { id: child } })).status).toBe(
        EDepartmentStatus.Inactive,
      );
    });

    it('R31 refuses to delete a department with a working record, a resigned one, or a child (6a)', async () => {
      const working = (await departmentOf(group.mindra.id, 'QC')).id;
      const withResigned = await created(ns, { code: 'R' });
      await addEmployee(group.mindra.id, withResigned, null, EmployeeStatus.RESIGNED);
      const withChild = await created(ns, { code: 'P' });
      await created(ns, { code: 'C', parentId: withChild });

      for (const id of [working, withResigned, withChild]) {
        const reply = await remove(ns, id);
        expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.DepartmentInUse]);
        expect(await app.prisma.department.count({ where: { id } })).toBe(1);
      }
    });

    it('E09 never leaves a child under a deleted parent, nor an active child under an inactive parent', async () => {
      for (let round = 0; round < 4; round += 1) {
        const parent = await created(ns, { code: `P${round}` });
        const [removed, added] = await Promise.all([
          remove(ns, parent),
          create(ns, newDepartment({ code: `C${round}`, parentId: parent })),
        ]);
        expect(removed.status === 204 && added.status === 201).toBe(false);

        const other = await created(ns, { code: `Q${round}` });
        const child = await created(ns, { code: `D${round}`, parentId: other });
        await deactivate(ns, child);
        await Promise.all([deactivate(ns, other), reactivate(ns, child)]);
        const [p, c] = await Promise.all(
          [other, child].map((id) => app.prisma.department.findUniqueOrThrow({ where: { id } })),
        );
        expect(
          p?.status === EDepartmentStatus.Inactive && c?.status === EDepartmentStatus.Active,
        ).toBe(false);
      }
    });
  });

  describe('the change history (step 7)', () => {
    it('H28 shows someone with View of FIN-01-HR the changes of a department, newest first', async () => {
      const qcId = (await departmentOf(group.mindra.id, 'QC')).id;
      await edit(
        ns,
        qcId,
        await formOf(ns, qcId, {
          headEmployeeId: (await employeeOf(group.mindra.id, strategy)).id,
        }),
      );
      const ktt = await openSession(app, chief.email, { ip: USER_IP, companyId: group.mindra.id });
      const historyOf = async (query = '') =>
        historySchema.parse(
          (await app.api.get(`/departments/${qcId}/history${query}`, { token: ktt.token })).body,
        );

      const history = await historyOf();

      expect(history.meta.limit).toBe(ADMIN_LIST_PAGE_SIZE);
      expect(
        history.data.map(({ change, field, before, after, actorName, parentName }) => ({
          change,
          field,
          before,
          after,
          actorName,
          parentName,
        })),
      ).toEqual([
        {
          change: ERecordHistoryChange.Updated,
          field: ERecordHistoryField.Head,
          before: 'Trưởng bộ phận QC',
          after: 'Trưởng bộ phận chiến lược',
          actorName: 'Trưởng bộ phận nhân sự',
          parentName: null,
        },
        {
          change: ERecordHistoryChange.Created,
          field: null,
          before: null,
          after: 'QC · Bộ phận QC',
          actorName: null,
          parentName: null,
        },
      ]);
      expect((await historyOf(`?to=${vietnamDay(-1)}`)).data).toEqual([]);
      expect((await historyOf(`?from=${vietnamDay()}`)).data).toHaveLength(2);
    });

    it('H34, E27: gives 45 changes 20 at a time, none twice or skipped while one more is written', async () => {
      const { id } = await departmentOf(group.mindra.id, 'QC');
      const ktt = await openSession(app, chief.email, { ip: USER_IP, companyId: group.mindra.id });

      await expectHistoryInTwenties(
        app,
        {
          objectType: EAuditObjectType.Department,
          objectId: id,
          module: EAuditModule.Fin01Hr,
          nameKey: 'name',
        },
        async (query) =>
          (await app.api.get(`/departments/${id}/history${query}`, { token: ktt.token })).body,
      );
    });
  });
});
