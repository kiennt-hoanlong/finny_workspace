import {
  ADMIN_LIST_PAGE_SIZE,
  COMPANY_SEARCH_MAX_LENGTH,
  composePermissionCode,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditRejectionReason,
  ECompanyStatus,
  EPermissionAction,
  ERecordHistoryChange,
  ERecordHistoryField,
  IWorkingCompany,
  UPLOAD_FILE_MAX_BYTES,
} from '@finny/shared';
import {
  CompanyRole,
  LockStatus,
  OutboxStatus,
  SessionEndReason,
  User,
  UserStatus,
} from '@prisma/client';
import { z } from 'zod';
import { COMPANY_EVIDENCE_FOLDER, FileStorageService } from '../src/storage/file-storage.service';
import {
  createCompany,
  createUser,
  grantRole,
  IGroup,
  ISession,
  openSession,
  setUpGroup,
  signIn,
  waitFor,
} from './support/actors';
import { IReply, uploadFile } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { BLANK_PDF } from './support/documents';
import { expectHistoryInTwenties } from './support/history';
import {
  companyCreateOptionsSchema,
  companyDeactivationPreviewSchema,
  companyDetailSchema,
  companyEditOptionsSchema,
  companyListItemSchema,
  fieldsRejectedSchema,
  mentionsSchema,
  pageMetaSchema,
  recordHistoryEntrySchema,
} from './support/schemas';

const MAX_ATTEMPTS = Number(process.env.LOGIN_MAX_ATTEMPTS);
const ADMIN_IP = '203.0.113.80';
const USER_IP = '203.0.113.81';
const WRONG = 'Wrong-passw0rd';
const TIME = String.raw`\d{2}:\d{2} \d{2}\/\d{2}\/\d{4}`;
const CONTROL_SUBJECT = 'Finny: thông báo kiểm soát';
const TAIL = `lúc ${TIME}\\. Hãy xem lại nếu việc này không theo chỉ đạo$`;
const NO_ACTIONS = {
  canEdit: false,
  canUploadEvidence: false,
  canDeactivate: false,
  canReactivate: false,
};

const pageSchema = z.strictObject({
  success: z.literal(true),
  data: z.array(companyListItemSchema),
  meta: pageMetaSchema,
});
const historySchema = z.strictObject({
  success: z.literal(true),
  data: z.array(recordHistoryEntrySchema),
  meta: pageMetaSchema,
});

/** Today in Vietnam, as the history filter reads days. */
const vietnamDay = (offsetDays = 0): string =>
  new Date(Date.now() + 7 * 3_600_000 + offsetDays * 86_400_000).toISOString().slice(0, 10);

describe('FIN-01 UC 4.6: companies', () => {
  let app: ITestApp;
  let group: IGroup;
  let admin: User;
  let ceo: User;
  let director: User;
  let chief: User;
  let qc: User;
  let strategy: User;
  /** The administrator: holds the role at Hoàn Long and Mindra, works in Mindra. */
  let qt: ISession;

  const settled = (): Promise<void> =>
    waitFor(
      async () =>
        (await app.prisma.notificationOutbox.count({ where: { status: OutboxStatus.PENDING } })) ===
        0,
    );
  const controlMailsTo = (user: User) =>
    app.outbox.filter((mail) => mail.to === user.email && mail.subject === CONTROL_SUBJECT);
  const list = async (session: ISession, query = '') =>
    pageSchema.parse((await app.api.get(`/companies${query}`, { token: session.token })).body);
  const detailOf = async (session: ISession, id: string) =>
    companyDetailSchema.parse(
      (await app.api.get(`/companies/${id}`, { token: session.token })).data,
    );
  const create = (session: ISession, body: object): Promise<IReply> =>
    app.api.post('/companies', { ...session, body, ip: ADMIN_IP });
  const edit = (session: ISession, id: string, body: object): Promise<IReply> =>
    app.api.patch(`/companies/${id}`, { ...session, body, ip: ADMIN_IP });
  const deactivate = (session: ISession, id: string): Promise<IReply> =>
    app.api.post(`/companies/${id}/deactivate`, { ...session, ip: ADMIN_IP });
  const reactivate = (session: ISession, id: string): Promise<IReply> =>
    app.api.post(`/companies/${id}/reactivate`, { ...session, ip: ADMIN_IP });
  /** The Add dialog filled in: a company under Hoàn Long, without dual roles. */
  const newCompany = (changes: object = {}) => ({
    code: 'X01',
    name: 'Công ty X',
    shortName: 'Công ty X',
    taxCode: null,
    address: null,
    parentId: group.hoanLong.id,
    ownershipRatio: '92.00',
    legalRepresentativeId: null,
    isDualRoleAllowed: false,
    ...changes,
  });
  /** The Edit dialog as the page would send it back, with some fields changed. */
  const formOf = async (id: string, changes: object = {}) => {
    const detail = await detailOf(qt, id);
    return {
      name: detail.name,
      shortName: detail.shortName,
      taxCode: detail.taxCode,
      address: detail.address,
      parentId: detail.parent?.id ?? null,
      ownershipRatio: detail.ownershipRatio,
      chiefAccountantId: detail.chiefAccountant?.id ?? null,
      legalRepresentativeId: detail.legalRepresentative?.id ?? null,
      isDualRoleAllowed: detail.isDualRoleAllowed,
      updatedAt: detail.updatedAt,
      ...changes,
    };
  };
  const fieldErrorsOf = (reply: IReply) =>
    fieldsRejectedSchema
      .parse(reply.body)
      .fieldErrors.map(({ field, code, mentions }) => ({ field, code, mentions }));
  const fieldCodesOf = (reply: IReply) =>
    fieldErrorsOf(reply).map(({ field, code }) => [field, code]);
  const statusOf = async (id: string) =>
    (await app.prisma.company.findUniqueOrThrow({ where: { id } })).status;
  const rejections = () =>
    app.prisma.auditLog.findMany({
      where: { action: EAuditAction.Rejected },
      orderBy: { seq: 'asc' },
    });
  /** A company made straight in the database, under Hoàn Long unless told otherwise. */
  const companyX = (data: Parameters<typeof createCompany>[1] = {}): Promise<IWorkingCompany> =>
    createCompany(app, { code: 'X', name: 'Công ty X', ...data });
  /** A company made through the API by the administrator, who then holds the role there. */
  const createdByQt = async (changes: object = {}): Promise<string> => {
    const reply = await create(qt, newCompany(changes));
    if (reply.status !== 201) {
      throw new Error(`create answered ${reply.status}: ${JSON.stringify(reply.body)}`);
    }
    return companyDetailSchema.parse(reply.data).id;
  };
  const isOpen = async (token: string): Promise<boolean> =>
    (await app.api.get('/auth/me', { token })).status === 200;

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    app.refusedAddresses.clear();
    group = await setUpGroup(app);
    ({
      administrator: admin,
      ceoHoanLong: ceo,
      directorMindra: director,
      chiefAccountant: chief,
      qcHead: qc,
      strategyHead: strategy,
    } = group.people);
    qt = await openSession(app, admin.email, { ip: ADMIN_IP });
  });

  afterEach(() => settled());

  afterAll(() => app.close());

  describe('the list and the page of a company (Bảng 3.8)', () => {
    it('H01 lists every company by code, 50 to a page, with its parent, ratio and dual roles', async () => {
      const page = await list(qt);

      expect(page.meta).toEqual({ page: 1, limit: ADMIN_LIST_PAGE_SIZE, total: 2, totalPages: 1 });
      expect(page.data).toEqual([
        expect.objectContaining({
          code: 'HL',
          parent: null,
          ownershipRatio: null,
          isDualRoleAllowed: true,
        }),
        expect.objectContaining({
          code: 'MDR',
          parent: { id: group.hoanLong.id, code: 'HL', name: 'Hoàn Long' },
          ownershipRatio: '92.00',
          isDualRoleAllowed: true,
          status: ECompanyStatus.Active,
        }),
      ]);
    });

    it('H02 filters the list by status', async () => {
      const inactive = await companyX({ status: ECompanyStatus.Inactive });

      expect((await list(qt, '?status=ACTIVE')).data.map(({ code }) => code)).toEqual([
        'HL',
        'MDR',
      ]);
      expect((await list(qt, '?status=INACTIVE')).data.map(({ id }) => id)).toEqual([inactive.id]);
      expect((await app.api.get('/companies?limit=51', { token: qt.token })).code).toBe(
        EApiErrorCode.ValidationFailed,
      );
    });

    it('H38 finds companies by a part of the code, the name or the tax code, whatever the accents and the case', async () => {
      await companyX({ code: 'X01', name: 'Công ty Đầu tư Bình Minh', taxCode: '0312345678' });
      await companyX({
        code: 'X02',
        name: 'Công ty Bình An',
        taxCode: '0398765432-001',
        status: ECompanyStatus.Inactive,
      });
      const find = async (q: string, more = ''): Promise<string[]> =>
        (await list(qt, `?q=${encodeURIComponent(q)}${more}`)).data.map(({ code }) => code);

      expect(await find('mdr')).toEqual(['MDR']);
      expect(await find('  BINH ')).toEqual(['X01', 'X02']);
      expect(await find('đầu TƯ')).toEqual(['X01']);
      expect(await find('dau tu')).toEqual(['X01']);
      expect(await find('5432-0')).toEqual(['X02']);
      // Together with the filters, and the total counts what is found.
      expect(await find('binh', '&status=ACTIVE')).toEqual(['X01']);
      expect(await find('mdr', '&evidenceMissing=true')).toEqual(['MDR']);
      expect(await find('binh', '&evidenceMissing=true')).toEqual([]);
      expect((await list(qt, '?q=binh')).meta.total).toBe(2);
      expect(await find('   ')).toHaveLength(4);
    });

    it('H39 R42 answers an empty page when nothing matches, takes % and _ as text, and refuses a search too long', async () => {
      expect((await list(qt, '?q=khong-co')).data).toEqual([]);
      expect((await list(qt, '?q=%25')).data).toEqual([]);
      expect((await list(qt, '?q=_')).data).toEqual([]);
      const longest = 'x'.repeat(COMPANY_SEARCH_MAX_LENGTH);
      expect((await list(qt, `?q=${longest}`)).data).toEqual([]);
      const reply = await app.api.get(`/companies?q=${longest}x`, { token: qt.token });
      expect([reply.status, reply.code]).toEqual([400, EApiErrorCode.ValidationFailed]);
    });

    it('H03 shows the administrator at Hoàn Long every write of Mindra, though they work in Mindra', async () => {
      const mindra = await detailOf(qt, group.mindra.id);

      expect(mindra).toMatchObject({
        code: 'MDR',
        isRoot: false,
        parent: { code: 'HL' },
        ownershipRatio: '92.00',
        currency: 'VND',
        accountingRegime: 'TT99',
        chiefAccountant: { id: chief.id, name: 'Kế toán trưởng' },
        legalRepresentative: { id: director.id, name: 'Giám đốc Mindra' },
        isDualRoleAllowed: true,
        evidences: [],
        actions: {
          canEdit: true,
          canUploadEvidence: true,
          canDeactivate: true,
          canReactivate: false,
        },
      });
      expect((await app.api.get('/companies/actions', { token: qt.token })).data).toEqual({
        canCreate: true,
      });
    });

    it('R20 never offers to deactivate Hoàn Long, refuses it, and refuses it a parent', async () => {
      const hoanLong = await detailOf(qt, group.hoanLong.id);
      expect(hoanLong).toMatchObject({ isRoot: true, parent: null });
      expect(hoanLong.actions.canDeactivate).toBe(false);

      const reply = await deactivate(qt, group.hoanLong.id);
      expect(reply.status).toBe(409);
      expect(reply.code).toBe(EApiErrorCode.CompanyIsRoot);

      const withParent = await edit(
        qt,
        group.hoanLong.id,
        await formOf(group.hoanLong.id, { parentId: group.mindra.id }),
      );
      expect(fieldCodesOf(withParent)).toEqual([
        ['parentId', EApiErrorCode.CompanyRootHasNoParent],
      ]);
      expect(await statusOf(group.hoanLong.id)).toBe(ECompanyStatus.Active);
    });

    it('R02 refuses the list to someone without View of FIN-01', async () => {
      const atMindra = await openSession(app, qc.email, { ip: USER_IP });

      const reply = await app.api.get('/companies', { token: atMindra.token });

      expect(reply.status).toBe(403);
      expect(reply.code).toBe(EApiErrorCode.PermissionDenied);
    });

    it('R18 has no route that deletes a company or an evidence file', async () => {
      const company = await app.api.delete(`/companies/${group.mindra.id}`, qt);
      const evidence = await app.api.delete(
        `/companies/${group.mindra.id}/evidences/${group.mindra.id}`,
        qt,
      );

      expect([company.status, evidence.status]).toEqual([404, 404]);
      expect(await statusOf(group.mindra.id)).toBe(ECompanyStatus.Active);
    });
  });

  describe('who may change companies (QT-32)', () => {
    const { HardLock, MissingPermission } = EAuditRejectionReason;
    /** Switches a FIN-01 cell of the administrator role off in the matrix (QT-40 b). */
    const switchOff = (action: EPermissionAction) =>
      app.prisma.rolePermission.deleteMany({
        where: {
          role: CompanyRole.COMPANY_ADMIN,
          permissionCode: composePermissionCode(EAuditModule.Fin01, action),
        },
      });

    it('R01 refuses every write to an administrator of Mindra only and to the director, and logs each', async () => {
      await grantRole(app, strategy.id, group.mindra.id, CompanyRole.COMPANY_ADMIN);
      const mindraAdmin = await openSession(app, strategy.email, {
        ip: USER_IP,
        companyId: group.mindra.id,
      });
      const ceoAtHoanLong = await openSession(app, ceo.email, { ip: USER_IP });

      expect((await app.api.get('/companies/actions', { token: mindraAdmin.token })).data).toEqual({
        canCreate: false,
      });
      expect((await detailOf(mindraAdmin, group.mindra.id)).actions).toEqual(NO_ACTIONS);
      const inactive = await companyX({ status: ECompanyStatus.Inactive });
      const replies = [
        await create(mindraAdmin, newCompany()),
        await edit(mindraAdmin, group.mindra.id, await formOf(group.mindra.id, { name: 'M' })),
        await deactivate(mindraAdmin, group.mindra.id),
        await reactivate(mindraAdmin, inactive.id),
        await create(ceoAtHoanLong, newCompany({ code: 'X02' })),
      ];

      expect(replies.map(({ status, code }) => [status, code])).toEqual(
        replies.map(() => [403, EApiErrorCode.PermissionDenied]),
      );
      const refused = await rejections();
      expect(refused).toHaveLength(5);
      expect(refused.map(({ actorId }) => actorId)).toEqual([
        strategy.id,
        strategy.id,
        strategy.id,
        strategy.id,
        ceo.id,
      ]);
      expect(refused.every(({ module }) => module === EAuditModule.Fin01)).toBe(true);
      // The administrator of Mindra would pass with the role at Hoàn Long: a missing permission.
      // No change of the matrix could let the director through: a hard lock.
      expect(refused.map(({ after }) => after)).toEqual([
        { path: '/api/v1/companies', attempted: 'FIN-01.create', reason: MissingPermission },
        {
          path: `/api/v1/companies/${group.mindra.id}`,
          attempted: 'FIN-01.update',
          reason: MissingPermission,
        },
        {
          path: `/api/v1/companies/${group.mindra.id}/deactivate`,
          attempted: 'FIN-01.delete',
          reason: MissingPermission,
        },
        {
          path: `/api/v1/companies/${inactive.id}/reactivate`,
          attempted: 'FIN-01.delete',
          reason: MissingPermission,
        },
        { path: '/api/v1/companies', attempted: 'FIN-01.create', reason: HardLock },
      ]);
      expect(await app.prisma.company.count()).toBe(3);
    });

    it('R38 follows the Create cell of the administrator role: off, no Add button and the write is refused and logged', async () => {
      await switchOff(EPermissionAction.Create);

      expect((await app.api.get('/companies/actions', { token: qt.token })).data).toEqual({
        canCreate: false,
      });
      const reply = await create(qt, newCompany());

      expect([reply.status, reply.code]).toEqual([403, EApiErrorCode.PermissionDenied]);
      const refused = await rejections();
      expect(refused.map(({ actorId, module, after }) => [actorId, module, after])).toEqual([
        [
          admin.id,
          EAuditModule.Fin01,
          { path: '/api/v1/companies', attempted: 'FIN-01.create', reason: MissingPermission },
        ],
      ]);
      expect(await app.prisma.company.count()).toBe(2);
      // The other cells still work.
      expect((await detailOf(qt, group.mindra.id)).actions).toMatchObject({
        canEdit: true,
        canDeactivate: true,
      });
    });

    it('R39 follows the Delete cell of the administrator role: off, no Deactivate or Reactivate and both are refused and logged', async () => {
      await switchOff(EPermissionAction.Delete);
      const inactive = await companyX({ status: ECompanyStatus.Inactive });

      expect((await detailOf(qt, group.mindra.id)).actions).toEqual({
        ...NO_ACTIONS,
        canEdit: true,
        canUploadEvidence: true,
      });
      expect((await detailOf(qt, inactive.id)).actions).toEqual(NO_ACTIONS);
      const replies = [await deactivate(qt, group.mindra.id), await reactivate(qt, inactive.id)];

      expect(replies.map(({ status, code }) => [status, code])).toEqual([
        [403, EApiErrorCode.PermissionDenied],
        [403, EApiErrorCode.PermissionDenied],
      ]);
      expect((await rejections()).map(({ after }) => after)).toEqual([
        {
          path: `/api/v1/companies/${group.mindra.id}/deactivate`,
          attempted: 'FIN-01.delete',
          reason: MissingPermission,
        },
        {
          path: `/api/v1/companies/${inactive.id}/reactivate`,
          attempted: 'FIN-01.delete',
          reason: MissingPermission,
        },
      ]);
      expect(await statusOf(group.mindra.id)).toBe(ECompanyStatus.Active);
      expect(await statusOf(inactive.id)).toBe(ECompanyStatus.Inactive);
    });

    it('asks a write for the working company in the header, like every other write', async () => {
      const reply = await app.api.post('/companies', {
        token: qt.token,
        body: newCompany(),
        ip: ADMIN_IP,
      });

      expect(reply.status).toBe(409);
      expect(reply.code).toBe(EApiErrorCode.WorkingCompanyChanged);
    });
  });

  describe('adding a company (sequence diagram 13)', () => {
    it('H04 H05 H07 saves the company with the administrator role of its creator, keeps the session and tells every director', async () => {
      const reply = await create(qt, newCompany());

      expect(reply.status).toBe(201);
      const created = companyDetailSchema.parse(reply.data);
      expect(created).toMatchObject({
        code: 'X01',
        name: 'Công ty X',
        parent: { id: group.hoanLong.id },
        ownershipRatio: '92.00',
        currency: 'VND',
        accountingRegime: 'TT99',
        status: ECompanyStatus.Active,
        isDualRoleAllowed: false,
        chiefAccountant: null,
      });
      const role = await app.prisma.userCompanyRole.findUniqueOrThrow({
        where: {
          userId_companyId_role: {
            userId: admin.id,
            companyId: created.id,
            role: CompanyRole.COMPANY_ADMIN,
          },
        },
      });
      expect(role.assignedById).toBeNull();
      expect(await isOpen(qt.token)).toBe(true);
      const lines = await app.prisma.auditLog.findMany({
        where: { action: EAuditAction.Create, companyId: created.id },
        orderBy: { seq: 'asc' },
      });
      expect(
        lines.map(({ objectType, objectId, actorId }) => [objectType, objectId, actorId]),
      ).toEqual([
        [EAuditObjectType.Company, created.id, admin.id],
        [EAuditObjectType.UserCompanyRole, `${admin.id}:${created.id}:COMPANY_ADMIN`, admin.id],
      ]);

      await settled();
      const text = new RegExp(
        `^Quản trị viên vừa gán vai trò Quản trị cho Quản trị viên tại Công ty X ${TAIL}`,
      );
      for (const told of [ceo, director]) {
        expect(controlMailsTo(told).map(({ text: body }) => body)).toEqual([
          expect.stringMatching(text),
        ]);
      }
      expect(controlMailsTo(admin)).toEqual([]);

      const moved = await app.api.post('/auth/active-company', {
        token: qt.token,
        body: { companyId: created.id },
      });
      expect(moved.status).toBeLessThan(300);
      expect((await app.api.get('/companies', { token: qt.token })).status).toBe(200);
    });

    it('saves the address and the legal representative, and tells the director of Hoàn Long about the latter (QT-38 g)', async () => {
      const reply = await create(
        qt,
        newCompany({ address: ' Hà Nội ', legalRepresentativeId: strategy.id }),
      );

      expect(reply.status).toBe(201);
      const created = companyDetailSchema.parse(reply.data);
      expect(created).toMatchObject({
        address: 'Hà Nội',
        legalRepresentative: { id: strategy.id, name: 'Trưởng bộ phận chiến lược' },
        chiefAccountant: null,
        dualRoleHolderCount: 0,
      });
      const line = await app.prisma.auditLog.findFirstOrThrow({
        where: { action: EAuditAction.Create, objectId: created.id },
      });
      expect(line.after).toMatchObject({ address: 'Hà Nội', legalRepId: strategy.id });

      await settled();
      expect(controlMailsTo(ceo).map(({ text }) => text)).toContainEqual(
        expect.stringMatching(
          new RegExp(
            `^Quản trị viên vừa đổi người đại diện theo pháp luật của Công ty X từ trống sang Trưởng bộ phận chiến lược ${TAIL}`,
          ),
        ),
      );
      expect(controlMailsTo(strategy)).toEqual([]);
    });

    it('offers every active user as legal representative, and refuses a locked one by name (S1d)', async () => {
      await app.prisma.user.update({
        where: { id: strategy.id },
        data: { status: UserStatus.LOCKED },
      });

      const options = companyCreateOptionsSchema.parse(
        (await app.api.get('/companies/form-options', { token: qt.token })).data,
      );
      expect(options.legalRepresentatives.map(({ id }) => id)).toContain(director.id);
      expect(options.legalRepresentatives.map(({ id }) => id)).not.toContain(strategy.id);
      expect(options.legalRepresentatives.every(({ isLocked }) => !isLocked)).toBe(true);

      const reply = await create(qt, newCompany({ legalRepresentativeId: strategy.id }));
      expect(fieldErrorsOf(reply)).toEqual([
        {
          field: 'legalRepresentativeId',
          code: EApiErrorCode.UserLocked,
          mentions: ['Trưởng bộ phận chiến lược'],
        },
      ]);
      expect(await app.prisma.company.count({ where: { code: 'X01' } })).toBe(0);
    });

    it('R03 R09 names every missing or malformed field at once and saves nothing', async () => {
      const reply = await create(qt, newCompany({ code: '', name: '   ', taxCode: '010987654' }));

      expect(reply.status).toBe(400);
      expect(fieldCodesOf(reply)).toEqual([
        ['code', EApiErrorCode.FieldRequired],
        ['name', EApiErrorCode.FieldRequired],
        ['taxCode', EApiErrorCode.CompanyTaxCodeInvalid],
      ]);
      for (const taxCode of ['0109876543001', '01098765ab']) {
        expect(fieldCodesOf(await create(qt, newCompany({ taxCode })))).toEqual([
          ['taxCode', EApiErrorCode.CompanyTaxCodeInvalid],
        ]);
      }
      expect(await app.prisma.company.count()).toBe(2);
    });

    it('R04 R05 refuses a code or a tax code already used, naming the code that has it', async () => {
      await app.prisma.company.update({
        where: { id: group.mindra.id },
        data: { taxCode: '0109876543' },
      });

      expect(fieldErrorsOf(await create(qt, newCompany({ code: ' MDR ' })))).toEqual([
        { field: 'code', code: EApiErrorCode.CompanyCodeTaken, mentions: ['MDR'] },
      ]);
      expect(fieldErrorsOf(await create(qt, newCompany({ taxCode: '0109876543' })))).toEqual([
        { field: 'taxCode', code: EApiErrorCode.CompanyTaxCodeTaken, mentions: ['MDR'] },
      ]);
      const x = await companyX();
      expect(
        fieldErrorsOf(await edit(qt, x.id, await formOf(x.id, { taxCode: '0109876543' }))),
      ).toEqual([{ field: 'taxCode', code: EApiErrorCode.CompanyTaxCodeTaken, mentions: ['MDR'] }]);
    });

    it('R06 refuses a company without a parent, or under an inactive one', async () => {
      const inactive = await companyX({ status: ECompanyStatus.Inactive });

      expect(
        fieldCodesOf(await create(qt, newCompany({ parentId: null, ownershipRatio: null }))),
      ).toEqual([['parentId', EApiErrorCode.CompanyParentRequired]]);
      expect(fieldCodesOf(await create(qt, newCompany({ parentId: inactive.id })))).toEqual([
        ['parentId', EApiErrorCode.CompanyParentRequired],
      ]);
      expect(await app.prisma.company.count({ where: { code: 'X01' } })).toBe(0);
    });

    it('R08 refuses every ratio out of range, with too many decimals or not a number, never rounding', async () => {
      for (const ownershipRatio of ['100.01', '92.005', '49.999', '-5', '92,5', 'abc']) {
        expect(fieldCodesOf(await create(qt, newCompany({ ownershipRatio })))).toEqual([
          ['ownershipRatio', EApiErrorCode.OwnershipRatioInvalid],
        ]);
      }
      const forRoot = await edit(
        qt,
        group.hoanLong.id,
        await formOf(group.hoanLong.id, { ownershipRatio: '50' }),
      );
      expect(fieldCodesOf(forRoot)).toEqual([
        ['ownershipRatio', EApiErrorCode.OwnershipRatioInvalid],
      ]);
    });

    it('R50 refuses a ratio of 50 or less with a sentence of its own, and takes 50.01', async () => {
      for (const ownershipRatio of ['0', '0.01', '50', '50.00']) {
        expect(fieldCodesOf(await create(qt, newCompany({ ownershipRatio })))).toEqual([
          ['ownershipRatio', EApiErrorCode.OwnershipRatioTooLow],
        ]);
      }
      expect((await create(qt, newCompany({ ownershipRatio: '50.01' }))).status).toBe(201);
    });

    it('E40 keeps a ratio stored before the rule when another field is edited, and refuses a new one of 50 or less', async () => {
      const id = await createdByQt();
      await app.prisma.company.update({ where: { id }, data: { ownershipRatio: 0.5 } });

      const kept = await edit(qt, id, await formOf(id, { address: 'Hà Nội' }));
      expect(kept.status).toBe(200);
      expect(companyDetailSchema.parse(kept.data).ownershipRatio).toBe('50.00');
      expect(fieldCodesOf(await edit(qt, id, await formOf(id, { ownershipRatio: '40' })))).toEqual([
        ['ownershipRatio', EApiErrorCode.OwnershipRatioTooLow],
      ]);
    });

    it('R51 refuses a code with a space, a mark or any other character, and takes - _ .', async () => {
      for (const code of ['HL 01', 'HĐ01', 'HL,01', 'HL/01']) {
        expect(fieldCodesOf(await create(qt, newCompany({ code })))).toEqual([
          ['code', EApiErrorCode.CompanyCodeInvalid],
        ]);
      }
      expect((await create(qt, newCompany({ code: 'H-L_0.1' }))).status).toBe(201);
    });

    it('R52 refuses a code that differs from another by its case only, naming the one there is (QT-12 a)', async () => {
      expect(fieldErrorsOf(await create(qt, newCompany({ code: 'mdr' })))).toEqual([
        { field: 'code', code: EApiErrorCode.CompanyCodeTaken, mentions: ['MDR'] },
      ]);
      // "_" is a character of a code, not "any character".
      expect((await create(qt, newCompany({ code: 'M_R' }))).status).toBe(201);
    });

    it('E41 creates one company when two codes that differ by their case are sent at once', async () => {
      const replies = await Promise.all(
        ['Twin', 'TWIN'].map((code) => create(qt, newCompany({ code }))),
      );

      expect(replies.map(({ status }) => status).sort()).toEqual([201, 400]);
      expect(replies.flatMap((reply) => (reply.status === 400 ? fieldCodesOf(reply) : []))).toEqual(
        [['code', EApiErrorCode.CompanyCodeTaken]],
      );
      expect(await app.prisma.company.count({ where: { code: { in: ['Twin', 'TWIN'] } } })).toBe(1);
    });

    it('E42 still edits the two companies whose codes differed by their case before the rule', async () => {
      const twins = await Promise.all(
        ['TW', 'tw'].map((code) =>
          createCompany(app, { code, parentCompanyId: group.hoanLong.id }),
        ),
      );

      for (const { id } of twins) {
        expect((await edit(qt, id, await formOf(id, { address: 'Hà Nội' }))).status).toBe(200);
      }
      expect(fieldErrorsOf(await create(qt, newCompany({ code: 'Tw' })))).toEqual([
        { field: 'code', code: EApiErrorCode.CompanyCodeTaken, mentions: [expect.any(String)] },
      ]);
    });

    it('E43 R53 takes an address of 500 characters, refuses 501, and leaves a longer one stored before alone', async () => {
      const id = await createdByQt({ code: 'X09' });
      const longest = 'Đ'.repeat(500);
      expect((await edit(qt, id, await formOf(id, { address: longest }))).status).toBe(200);
      const tooLong = { address: `${longest}x` };
      expect(fieldCodesOf(await edit(qt, id, await formOf(id, tooLong)))).toEqual([
        ['address', EApiErrorCode.CompanyAddressTooLong],
      ]);
      expect(fieldCodesOf(await create(qt, newCompany(tooLong)))).toEqual([
        ['address', EApiErrorCode.CompanyAddressTooLong],
      ]);

      await app.prisma.company.update({ where: { id }, data: tooLong });
      expect((await edit(qt, id, await formOf(id, { name: 'Tên mới' }))).status).toBe(200);
    });

    it('R17 refuses a body that sets the currency or the regime', async () => {
      for (const extra of [{ currency: 'USD' }, { accountingRegime: 'TT200' }]) {
        const reply = await create(qt, { ...newCompany(), ...extra });
        expect(reply.code).toBe(EApiErrorCode.ValidationFailed);
      }
      expect(await app.prisma.company.count({ where: { code: 'X01' } })).toBe(0);
    });

    it('E11 E12 takes the longest values, a ratio of 100 and of 50.01, and two companies without tax code', async () => {
      const first = await create(
        qt,
        newCompany({
          code: 'C'.repeat(20),
          name: 'Ê'.repeat(255),
          shortName: 'S'.repeat(100),
          taxCode: '0109876543-001',
          ownershipRatio: '100.00',
        }),
      );
      expect(first.status).toBe(201);
      const created = companyDetailSchema.parse(first.data);
      expect(created.ownershipRatio).toBe('100.00');

      const edited = await edit(
        qt,
        created.id,
        await formOf(created.id, { ownershipRatio: '50.01' }),
      );
      expect(companyDetailSchema.parse(edited.data).ownershipRatio).toBe('50.01');

      const second = await create(qt, newCompany({ code: 'X02', taxCode: null }));
      const third = await create(qt, newCompany({ code: 'X03', taxCode: null }));
      expect([second.status, third.status]).toEqual([201, 201]);
      expect((await create(qt, newCompany({ code: 'C'.repeat(21) }))).code).toBe(
        EApiErrorCode.ValidationFailed,
      );
    });

    it('E01 creates one company and one role when the same code is sent twice at once', async () => {
      const replies = await Promise.all([
        create(qt, newCompany({ code: 'SAME' })),
        create(qt, newCompany({ code: 'SAME' })),
      ]);

      expect(replies.map(({ status }) => status).sort()).toEqual([201, 400]);
      const refused = replies.find(({ status }) => status === 400);
      expect(refused && fieldErrorsOf(refused)).toEqual([
        { field: 'code', code: EApiErrorCode.CompanyCodeTaken, mentions: ['SAME'] },
      ]);
      const companies = await app.prisma.company.findMany({ where: { code: 'SAME' } });
      expect(companies).toHaveLength(1);
      expect(
        await app.prisma.userCompanyRole.count({ where: { companyId: companies[0]?.id } }),
      ).toBe(1);
    });

    it('E02 creates one of two companies sent at once with the same tax code', async () => {
      const replies = await Promise.all([
        create(qt, newCompany({ code: 'A01', taxCode: '0101010101' })),
        create(qt, newCompany({ code: 'B01', taxCode: '0101010101' })),
      ]);

      expect(replies.map(({ status }) => status).sort()).toEqual([201, 400]);
      const refused = replies.find(({ status }) => status === 400);
      expect(refused && fieldCodesOf(refused)).toEqual([
        ['taxCode', EApiErrorCode.CompanyTaxCodeTaken],
      ]);
      expect(await app.prisma.company.count({ where: { taxCode: '0101010101' } })).toBe(1);
    });
  });

  describe('editing a company (sequence diagram 14, Sửa)', () => {
    it('H09 saves at once, keeps the code, logs before and after, and tells nobody', async () => {
      const reply = await edit(
        qt,
        group.mindra.id,
        await formOf(group.mindra.id, {
          name: 'Công ty TNHH Mindra',
          shortName: 'Mindra JSC',
          address: '25 Duy Tân, Cầu Giấy, Hà Nội',
          ownershipRatio: '95.5',
        }),
      );

      expect(reply.status).toBe(200);
      expect(companyDetailSchema.parse(reply.data)).toMatchObject({
        code: 'MDR',
        name: 'Công ty TNHH Mindra',
        shortName: 'Mindra JSC',
        address: '25 Duy Tân, Cầu Giấy, Hà Nội',
        ownershipRatio: '95.50',
      });
      const [line] = await app.prisma.auditLog.findMany({
        where: { objectId: group.mindra.id, action: EAuditAction.Update },
      });
      expect(line?.before).toEqual({
        name: 'Mindra',
        shortName: null,
        address: null,
        ownershipRatio: '0.92',
      });
      expect(line?.after).toEqual({
        name: 'Công ty TNHH Mindra',
        shortName: 'Mindra JSC',
        address: '25 Duy Tân, Cầu Giấy, Hà Nội',
        ownershipRatio: '0.955',
      });
      await settled();
      expect(app.outbox.filter(({ subject }) => subject === CONTROL_SUBJECT)).toEqual([]);
    });

    it('R17 refuses a body that changes the code, the currency or the regime', async () => {
      for (const extra of [{ code: 'NEW' }, { currency: 'USD' }, { accountingRegime: 'TT200' }]) {
        const reply = await edit(qt, group.mindra.id, {
          ...(await formOf(group.mindra.id)),
          ...extra,
        });
        expect(reply.code).toBe(EApiErrorCode.ValidationFailed);
      }
      expect(await detailOf(qt, group.mindra.id)).toMatchObject({ code: 'MDR', currency: 'VND' });
    });

    it('refuses a save over a newer one of the same person (MSG-CHUNG-03)', async () => {
      const stale = await formOf(group.mindra.id, { name: 'One' });
      await edit(qt, group.mindra.id, await formOf(group.mindra.id, { name: 'Two' }));

      const reply = await edit(qt, group.mindra.id, stale);

      expect(reply.code).toBe(EApiErrorCode.RecordChangedByYou);
      expect((await detailOf(qt, group.mindra.id)).name).toBe('Two');
    });

    it('H10 tells the director of Mindra once about a new chief accountant and legal representative', async () => {
      await grantRole(app, qc.id, group.mindra.id, CompanyRole.CHIEF_ACCOUNTANT);

      const reply = await edit(
        qt,
        group.mindra.id,
        await formOf(group.mindra.id, {
          chiefAccountantId: qc.id,
          legalRepresentativeId: strategy.id,
        }),
      );

      expect(reply.status).toBe(200);
      await settled();
      expect(controlMailsTo(director).map(({ text }) => text)).toEqual([
        expect.stringMatching(
          new RegExp(
            `^Quản trị viên vừa đổi kế toán trưởng của Mindra từ Kế toán trưởng sang Trưởng bộ phận QC, đổi người đại diện theo pháp luật của Mindra từ Giám đốc Mindra sang Trưởng bộ phận chiến lược ${TAIL}`,
          ),
        ),
      ]);
      expect([...controlMailsTo(ceo), ...controlMailsTo(qc), ...controlMailsTo(strategy)]).toEqual(
        [],
      );
    });

    it('does not tell the person just named, and tells the next in line instead (QT-46.7)', async () => {
      const x = await companyX();
      await grantRole(app, director.id, x.id, CompanyRole.CEO);

      await edit(qt, x.id, await formOf(x.id, { legalRepresentativeId: director.id }));

      await settled();
      expect(controlMailsTo(director)).toEqual([]);
      expect(controlMailsTo(ceo)).toHaveLength(1);
    });

    it('E19 tells the director of Hoàn Long about a company without one, and the other director when he is locked', async () => {
      const x = await companyX();
      await grantRole(app, chief.id, x.id, CompanyRole.CHIEF_ACCOUNTANT);
      await grantRole(app, qc.id, x.id, CompanyRole.CHIEF_ACCOUNTANT);

      await edit(qt, x.id, await formOf(x.id, { chiefAccountantId: chief.id }));
      await settled();
      expect(controlMailsTo(ceo)).toHaveLength(1);
      expect(controlMailsTo(director)).toEqual([]);

      await app.prisma.user.update({ where: { id: ceo.id }, data: { status: UserStatus.LOCKED } });
      await edit(qt, x.id, await formOf(x.id, { chiefAccountantId: qc.id }));
      await settled();
      expect(controlMailsTo(director)).toHaveLength(1);
    });

    it('R10 refuses a chief accountant who does not hold that role at the company, by name', async () => {
      const reply = await edit(
        qt,
        group.mindra.id,
        await formOf(group.mindra.id, { chiefAccountantId: qc.id }),
      );

      expect(fieldErrorsOf(reply)).toEqual([
        {
          field: 'chiefAccountantId',
          code: EApiErrorCode.ChiefAccountantRoleMissing,
          mentions: ['Trưởng bộ phận QC'],
        },
      ]);
      expect((await detailOf(qt, group.mindra.id)).chiefAccountant?.id).toBe(chief.id);
    });

    it('R12 refuses a locked person as chief accountant and as legal representative', async () => {
      await grantRole(app, qc.id, group.mindra.id, CompanyRole.CHIEF_ACCOUNTANT);
      await app.prisma.user.update({ where: { id: qc.id }, data: { status: UserStatus.LOCKED } });

      const reply = await edit(
        qt,
        group.mindra.id,
        await formOf(group.mindra.id, { chiefAccountantId: qc.id, legalRepresentativeId: qc.id }),
      );

      expect(fieldErrorsOf(reply)).toEqual([
        {
          field: 'chiefAccountantId',
          code: EApiErrorCode.UserLocked,
          mentions: ['Trưởng bộ phận QC'],
        },
        {
          field: 'legalRepresentativeId',
          code: EApiErrorCode.UserLocked,
          mentions: ['Trưởng bộ phận QC'],
        },
      ]);
    });

    it('E15 keeps a locked chief accountant offered and saved until replaced; other locked people are not offered', async () => {
      await app.prisma.user.updateMany({
        where: { id: { in: [chief.id, strategy.id] } },
        data: { status: UserStatus.LOCKED },
      });

      const options = companyEditOptionsSchema.parse(
        (await app.api.get(`/companies/${group.mindra.id}/form-options`, { token: qt.token })).data,
      );
      expect(options.chiefAccountants.filter(({ isLocked }) => isLocked)).toEqual([
        { id: chief.id, name: 'Kế toán trưởng', isLocked: true },
      ]);
      expect(options.chiefAccountants.map(({ id }) => id)).not.toContain(strategy.id);
      expect(options.legalRepresentatives.map(({ id }) => id)).not.toContain(chief.id);
      expect(options.parentCompanies.map(({ code }) => code)).toEqual(['HL']);

      const reply = await edit(
        qt,
        group.mindra.id,
        await formOf(group.mindra.id, { address: 'Hà Nội' }),
      );
      expect(reply.status).toBe(200);
    });

    it('H43 offers as chief accountant only who holds that role at the company and is active, nobody when there is none (S1d)', async () => {
      const chiefsOf = async (id: string) =>
        companyEditOptionsSchema
          .parse((await app.api.get(`/companies/${id}/form-options`, { token: qt.token })).data)
          .chiefAccountants.map((person) => person.id);
      const x = await createdByQt();
      expect(await chiefsOf(x)).toEqual([]);
      expect(await chiefsOf(group.mindra.id)).toEqual([chief.id]);

      await grantRole(app, qc.id, x, CompanyRole.CHIEF_ACCOUNTANT);
      await grantRole(app, strategy.id, x, CompanyRole.ACCOUNTANT);
      expect(await chiefsOf(x)).toEqual([qc.id]);
      expect(await chiefsOf(group.mindra.id)).toEqual([chief.id]);
      await app.prisma.user.update({ where: { id: qc.id }, data: { status: UserStatus.LOCKED } });
      expect(await chiefsOf(x)).toEqual([]);
    });

    describe('someone with a last working day at the company (QT-43.7 b)', () => {
      const leaveOn = (companyId: string, userId: string, date: string | null) =>
        app.prisma.employee.update({
          where: { companyId_userId: { companyId, userId } },
          data: { resignationDate: date === null ? null : new Date(date) },
        });
      const optionsOf = async (id: string) => {
        const options = companyEditOptionsSchema.parse(
          (await app.api.get(`/companies/${id}/form-options`, { token: qt.token })).data,
        );
        return {
          chiefs: options.chiefAccountants.map((person) => person.id),
          representatives: options.legalRepresentatives.map((person) => person.id),
        };
      };

      it('H121 R121 is offered neither as chief accountant nor as legal representative, and is refused by name', async () => {
        await grantRole(app, qc.id, group.mindra.id, CompanyRole.CHIEF_ACCOUNTANT);
        const before = await optionsOf(group.mindra.id);
        expect(before.chiefs).toContain(qc.id);
        expect(before.representatives).toContain(qc.id);

        await leaveOn(group.mindra.id, qc.id, '2027-01-20');

        const after = await optionsOf(group.mindra.id);
        expect(after.chiefs).not.toContain(qc.id);
        expect(after.representatives).not.toContain(qc.id);
        const reply = await edit(
          qt,
          group.mindra.id,
          await formOf(group.mindra.id, { chiefAccountantId: qc.id, legalRepresentativeId: qc.id }),
        );
        const mentions = ['Trưởng bộ phận QC', '2027-01-20', 'Mindra'];
        expect(fieldErrorsOf(reply)).toEqual([
          { field: 'chiefAccountantId', code: EApiErrorCode.PersonHasResignation, mentions },
          { field: 'legalRepresentativeId', code: EApiErrorCode.PersonHasResignation, mentions },
        ]);
        expect((await detailOf(qt, group.mindra.id)).chiefAccountant?.id).toBe(chief.id);

        await leaveOn(group.mindra.id, qc.id, null);
        expect((await optionsOf(group.mindra.id)).chiefs).toContain(qc.id);
      });

      it('E121 stays offered and saved while named, until replaced', async () => {
        await leaveOn(group.hoanLong.id, chief.id, '2027-01-20');
        await app.prisma.company.update({
          where: { id: group.hoanLong.id },
          data: { chiefAccountantId: chief.id, legalRepId: chief.id },
        });

        const options = await optionsOf(group.hoanLong.id);
        const reply = await edit(
          qt,
          group.hoanLong.id,
          await formOf(group.hoanLong.id, { address: 'Hà Nội' }),
        );

        expect(options.chiefs).toContain(chief.id);
        expect(options.representatives).toContain(chief.id);
        expect(reply.status).toBe(200);
      });

      it('E122 is still offered at a company where the record has no last working day', async () => {
        await grantRole(app, qc.id, group.hoanLong.id, CompanyRole.CHIEF_ACCOUNTANT);
        await leaveOn(group.mindra.id, qc.id, '2027-01-20');

        const options = await optionsOf(group.hoanLong.id);

        expect(options.chiefs).toContain(qc.id);
        expect(options.representatives).toContain(qc.id);
      });
    });

    it('E16 still offers someone under a temporary lock', async () => {
      await grantRole(app, qc.id, group.mindra.id, CompanyRole.CHIEF_ACCOUNTANT);
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
        await signIn(app, qc.email, { ip: USER_IP, password: WRONG });
      }

      const options = companyEditOptionsSchema.parse(
        (await app.api.get(`/companies/${group.mindra.id}/form-options`, { token: qt.token })).data,
      );

      expect(options.chiefAccountants).toContainEqual({
        id: qc.id,
        name: 'Trưởng bộ phận QC',
        isLocked: false,
      });
    });

    it('R07 refuses a parent below the company or the company itself', async () => {
      const parent = await companyX({ code: 'P' });
      const child = await companyX({ code: 'C', parentCompanyId: parent.id });

      for (const parentId of [child.id, parent.id]) {
        const reply = await edit(qt, parent.id, await formOf(parent.id, { parentId }));
        expect(fieldCodesOf(reply)).toEqual([['parentId', EApiErrorCode.CompanyParentCycle]]);
      }
      const options = companyEditOptionsSchema.parse(
        (await app.api.get(`/companies/${parent.id}/form-options`, { token: qt.token })).data,
      );
      expect(options.parentCompanies.map(({ code }) => code)).toEqual(['HL', 'MDR']);
    });

    it('E03 never makes a cycle when two companies are set under each other at once', async () => {
      const a = await companyX({ code: 'A' });
      const b = await companyX({ code: 'B' });
      const [formA, formB] = [
        await formOf(a.id, { parentId: b.id }),
        await formOf(b.id, { parentId: a.id }),
      ];

      const replies = await Promise.all([edit(qt, a.id, formA), edit(qt, b.id, formB)]);

      expect(replies.filter(({ status }) => status === 200).length).toBeLessThanOrEqual(1);
      const [storedA, storedB] = await Promise.all(
        [a, b].map(({ id }) => app.prisma.company.findUniqueOrThrow({ where: { id } })),
      );
      expect(storedA?.parentCompanyId === b.id && storedB?.parentCompanyId === a.id).toBe(false);
    });

    it('R13 refuses to edit an inactive company and offers only to reactivate it (S1e)', async () => {
      const x = await companyX({ status: ECompanyStatus.Inactive });

      expect((await detailOf(qt, x.id)).actions).toEqual({ ...NO_ACTIONS, canReactivate: true });
      const reply = await edit(qt, x.id, await formOf(x.id, { name: 'Again' }));
      expect(reply.status).toBe(403);
      expect(reply.code).toBe(EApiErrorCode.CompanyInactive);
    });
  });

  describe('dual roles and evidence files (QT-36, QT-36c)', () => {
    const storeEvidence = (companyId: string, fileName = 'Xac-nhan-sieu-nho-2027.pdf') =>
      app.prisma.companyDualRoleEvidence.create({
        data: { companyId, fileKey: fileName, fileName, sizeBytes: 1024, uploadedById: admin.id },
      });

    const PDF_NAME = 'Xac-nhan-sieu-nho-2028.pdf';
    const PDF_BYTES = BLANK_PDF;
    const upload = (session: ISession, fileName = PDF_NAME, bytes = PDF_BYTES) =>
      uploadFile(app.baseUrl, session, '/companies/attachments/upload', fileName, bytes);
    const uploaded = async (fileName = PDF_NAME): Promise<string> =>
      z.object({ storedFileId: z.uuid() }).parse((await upload(qt, fileName)).data).storedFileId;
    const add = (session: ISession, id: string, evidenceFileId: string): Promise<IReply> =>
      app.api.post(`/companies/${id}/evidences`, {
        ...session,
        body: { evidenceFileId },
        ip: ADMIN_IP,
      });
    const missing = async () =>
      (await list(qt, '?evidenceMissing=true')).data.map(({ code }) => code);

    it('S1f turns dual roles on without a file: saved, listed as "Thiếu tệp", the director told', async () => {
      const x = await companyX();

      const reply = await edit(qt, x.id, await formOf(x.id, { isDualRoleAllowed: true }));

      expect(reply.status).toBe(200);
      expect(await missing()).toContain('X');
      expect((await list(qt)).data.find(({ code }) => code === 'X')).toMatchObject({
        isEvidenceMissing: true,
      });
      await settled();
      expect(controlMailsTo(ceo).map(({ text }) => text)).toEqual([
        expect.stringMatching(/vừa đánh dấu Được kiêm nhiệm cho Công ty X/),
      ]);
    });

    it('S1f takes an evidence file sent twice by one person as done, once (mục 6 dòng 12)', async () => {
      const x = await companyX();
      expect((await edit(qt, x.id, await formOf(x.id, { isDualRoleAllowed: true }))).status).toBe(
        200,
      );
      const [alone, withForm] = [await uploaded(), await uploaded()];
      const form = await formOf(x.id, { evidenceFileId: withForm });
      const twice = async (send: () => Promise<IReply>): Promise<number[]> =>
        [...(await Promise.all([send(), send()])), await send()].map(({ status }) => status);

      const added = await twice(() => add(qt, x.id, alone));
      expect(new Set(added).size).toBe(1);
      expect(added[0]).toBeLessThan(300);
      expect(await twice(() => edit(qt, x.id, form))).toEqual([200, 200, 200]);
      expect((await detailOf(qt, x.id)).evidences).toHaveLength(2);
    });

    it('S1f adds a company with the mark, with and without a file, and tells the director once', async () => {
      const bare = await createdByQt({ isDualRoleAllowed: true });
      const full = await createdByQt({
        code: 'X02',
        name: 'Công ty Y',
        shortName: 'Công ty Y',
        isDualRoleAllowed: true,
        evidenceFileId: await uploaded(),
      });

      expect((await detailOf(qt, bare)).evidences).toEqual([]);
      expect((await detailOf(qt, full)).evidences).toEqual([
        expect.objectContaining({ fileName: PDF_NAME, isCurrent: true }),
      ]);
      const listed = await missing();
      expect(listed).toContain('X01');
      expect(listed).not.toContain('X02');
      await settled();
      const texts = controlMailsTo(ceo).map(({ text }) => text);
      expect(texts.filter((text) => text.includes('Được kiêm nhiệm cho Công ty Y'))).toHaveLength(
        1,
      );
      expect(texts.filter((text) => text.includes('tệp căn cứ'))).toEqual([]);
    });

    it('step 3 adds a new file as the one in use, keeps the old, serves it, logs it and tells the director', async () => {
      const x = await companyX({ allowDualRoles: true });
      await storeEvidence(x.id);

      const reply = await add(qt, x.id, await uploaded());

      expect(reply.status).toBe(201);
      const { evidences } = companyDetailSchema.parse(reply.data);
      expect(evidences.map(({ fileName, isCurrent }) => [fileName, isCurrent])).toEqual([
        [PDF_NAME, true],
        ['Xac-nhan-sieu-nho-2027.pdf', false],
      ]);
      const file = await fetch(
        `${app.baseUrl}/companies/${x.id}/evidences/${evidences[0]?.id}/file`,
        { headers: { Authorization: `Bearer ${qt.token}` } },
      );
      expect(Buffer.from(await file.arrayBuffer()).equals(PDF_BYTES)).toBe(true);
      // Moved out of the uploads: the 02:00 job has nothing of it to remove.
      expect(await app.prisma.storedFile.count()).toBe(0);
      const history = historySchema.parse(
        (await app.api.get(`/companies/${x.id}/history`, { token: qt.token })).body,
      );
      expect(history.data[0]).toMatchObject({
        change: ERecordHistoryChange.EvidenceUploaded,
        after: PDF_NAME,
      });
      await settled();
      expect(controlMailsTo(ceo).map(({ text }) => text)).toEqual([
        expect.stringMatching(
          /vừa tải tệp căn cứ Được kiêm nhiệm Xac-nhan-sieu-nho-2028\.pdf cho Công ty X lúc/,
        ),
      ]);
    });

    it('saves a new file from the Edit dialog, with no other field changed', async () => {
      const x = await companyX({ allowDualRoles: true });

      const reply = await edit(qt, x.id, await formOf(x.id, { evidenceFileId: await uploaded() }));

      expect(companyDetailSchema.parse(reply.data).evidences).toHaveLength(1);
      expect(await missing()).not.toContain('X');
    });

    it('S1f keeps no file of another type, of another content, cut short or over 20 MB', async () => {
      const replies = [
        await upload(qt, 'xac-nhan.docx'),
        await upload(qt, 'xac-nhan.pdf', Buffer.from('MZ')),
        await upload(qt, 'xac-nhan.pdf', PDF_BYTES.subarray(0, PDF_BYTES.length - 10)),
        await upload(qt, 'xac-nhan.pdf', Buffer.alloc(UPLOAD_FILE_MAX_BYTES + 1)),
        await upload(qt),
      ];

      expect(replies.map(({ status, code }) => [status, code])).toEqual([
        [400, EApiErrorCode.UploadFileTypeNotAllowed],
        [400, EApiErrorCode.UploadFileInvalid],
        [400, EApiErrorCode.UploadFileInvalid],
        [413, EApiErrorCode.UploadFileTooLarge],
        [201, undefined],
      ]);
      expect(await app.prisma.storedFile.count()).toBe(1);
    });

    it('S1f keeps nothing when the file storage fails', async () => {
      const save = jest
        .spyOn(app.get(FileStorageService), 'save')
        .mockRejectedValueOnce(new Error('storage down'));

      const reply = await upload(qt);

      save.mockRestore();
      expect([reply.status, reply.code]).toEqual([503, EApiErrorCode.UploadFileNotStored]);
      expect(await app.prisma.storedFile.count()).toBe(0);
    });

    it('takes a file once when two saves send it at once', async () => {
      const x = await companyX({ allowDualRoles: true });
      const fileId = await uploaded();

      const replies = await Promise.all([add(qt, x.id, fileId), add(qt, x.id, fileId)]);

      expect(replies.map(({ status }) => status).sort()).toEqual([201, 201]);
      expect(await app.prisma.companyDualRoleEvidence.count({ where: { companyId: x.id } })).toBe(
        1,
      );
    });

    it('E10 keeps two files sent at once, one of them in use', async () => {
      const x = await companyX({ allowDualRoles: true });
      const [first, second] = [await uploaded('a.pdf'), await uploaded('b.pdf')];

      const replies = await Promise.all([add(qt, x.id, first), add(qt, x.id, second)]);

      expect(replies.map(({ status }) => status)).toEqual([201, 201]);
      const { evidences } = await detailOf(qt, x.id);
      expect(evidences.filter(({ isCurrent }) => isCurrent)).toHaveLength(1);
      expect(evidences).toHaveLength(2);
    });

    it('refuses a file for a company without the mark or inactive, a file of another use, and gives it back', async () => {
      const unmarked = await companyX();
      const inactive = await companyX({
        code: 'Z',
        allowDualRoles: true,
        status: ECompanyStatus.Inactive,
      });
      const marked = await companyX({ code: 'W', allowDualRoles: true });
      const fileId = await uploaded();
      const bankDocument = await app.prisma.storedFile.create({
        data: {
          storageKey: 'bank-document/00000000-0000-4000-8000-000000000000',
          fileName: 'bank.pdf',
          contentType: 'application/pdf',
          sizeBytes: 1,
          uploadedById: admin.id,
        },
      });

      const replies = [
        await add(qt, unmarked.id, fileId),
        await add(qt, inactive.id, fileId),
        await add(qt, marked.id, bankDocument.id),
        await create(qt, newCompany({ evidenceFileId: fileId })),
      ];

      expect(replies.map(({ status, code }) => [status, code])).toEqual([
        [409, EApiErrorCode.RecordChanged],
        [403, EApiErrorCode.CompanyInactive],
        [400, EApiErrorCode.FieldsRejected],
        [400, EApiErrorCode.FieldsRejected],
      ]);
      expect(await app.prisma.storedFile.count()).toBe(2);
    });

    it('R01 refuses an upload and a new file to anyone but the administrator at Hoàn Long, and logs both', async () => {
      const x = await companyX({ allowDualRoles: true });
      const tgd = await openSession(app, ceo.email, { ip: USER_IP });

      const replies = [await upload(tgd), await add(tgd, x.id, await uploaded())];

      expect(replies.map(({ status, code }) => [status, code])).toEqual([
        [403, EApiErrorCode.PermissionDenied],
        [403, EApiErrorCode.PermissionDenied],
      ]);
      expect(await rejections()).toHaveLength(2);
    });

    it('H13 turns dual roles on once a file is stored, shows the file in use and tells the director', async () => {
      const x = await companyX();
      await storeEvidence(x.id);

      const reply = await edit(qt, x.id, await formOf(x.id, { isDualRoleAllowed: true }));

      expect(reply.status).toBe(200);
      expect(companyDetailSchema.parse(reply.data).evidences).toEqual([
        expect.objectContaining({
          fileName: 'Xac-nhan-sieu-nho-2027.pdf',
          uploadedByName: 'Quản trị viên',
          isCurrent: true,
        }),
      ]);
      await settled();
      expect(controlMailsTo(ceo).map(({ text }) => text)).toEqual([
        expect.stringMatching(
          new RegExp(`^Quản trị viên vừa đánh dấu Được kiêm nhiệm cho Công ty X ${TAIL}`),
        ),
      ]);
    });

    it('H14 turns dual roles off while nobody holds a pair they allow; the files stay', async () => {
      const x = await companyX({ allowDualRoles: true });
      await storeEvidence(x.id);

      const reply = await edit(qt, x.id, await formOf(x.id, { isDualRoleAllowed: false }));

      expect(reply.status).toBe(200);
      expect(companyDetailSchema.parse(reply.data)).toMatchObject({
        isDualRoleAllowed: false,
        evidences: [expect.objectContaining({ isCurrent: true })],
      });
    });

    it('R11 refuses to turn dual roles off, naming everyone holding such a pair, and logs it', async () => {
      await grantRole(app, chief.id, group.mindra.id, CompanyRole.CASHIER);
      expect((await detailOf(qt, group.mindra.id)).dualRoleHolderCount).toBe(2);
      expect(
        (await list(qt)).data.find(({ id }) => id === group.mindra.id)?.dualRoleHolderCount,
      ).toBe(2);

      const reply = await edit(
        qt,
        group.mindra.id,
        await formOf(group.mindra.id, { isDualRoleAllowed: false }),
      );

      expect(fieldErrorsOf(reply)).toEqual([
        {
          field: 'isDualRoleAllowed',
          code: EApiErrorCode.DualRoleHoldersRemain,
          mentions: ['Kế toán trưởng', 'Quản trị viên'],
        },
      ]);
      expect((await detailOf(qt, group.mindra.id)).isDualRoleAllowed).toBe(true);
      const [refused] = await rejections();
      expect(refused).toMatchObject({
        objectType: EAuditObjectType.Company,
        objectId: group.mindra.id,
        companyId: group.mindra.id,
      });
      expect(refused?.after).toMatchObject({ reason: EAuditRejectionReason.DualRolesNotAllowed });
    });

    describe('opening an evidence file (step 4, QT-36c f)', () => {
      const PDF = Buffer.from('%PDF-1.7 evidence');
      const FILE_NAME = 'Xác nhận siêu nhỏ 2028.pdf';
      const uploadEvidence = async (companyId: string) => {
        const fileKey = await app.get(FileStorageService).save(PDF, COMPANY_EVIDENCE_FOLDER);
        return app.prisma.companyDualRoleEvidence.create({
          data: {
            companyId,
            fileKey,
            fileName: FILE_NAME,
            sizeBytes: PDF.length,
            uploadedById: admin.id,
          },
        });
      };
      const open = (session: ISession, companyId: string, evidenceId: string) =>
        fetch(`${app.baseUrl}/companies/${companyId}/evidences/${evidenceId}/file`, {
          headers: { Authorization: `Bearer ${session.token}` },
        });

      it('serves the file to someone with View of FIN-01, inline, under its name and type', async () => {
        const evidence = await uploadEvidence(group.mindra.id);

        const response = await open(qt, group.mindra.id, evidence.id);

        expect(response.status).toBe(200);
        expect(response.headers.get('content-type')).toBe('application/pdf');
        expect(response.headers.get('content-disposition')).toBe(
          `inline; filename*=UTF-8''${encodeURIComponent(FILE_NAME)}`,
        );
        expect(Buffer.from(await response.arrayBuffer())).toEqual(PDF);
      });

      it('answers 404 for a file of another company or one that does not exist', async () => {
        const evidence = await uploadEvidence(group.mindra.id);

        const [otherCompany, missing] = await Promise.all([
          open(qt, group.hoanLong.id, evidence.id),
          open(qt, group.mindra.id, '00000000-0000-4000-8000-000000000000'),
        ]);

        expect([otherCompany.status, missing.status]).toEqual([404, 404]);
      });

      it('refuses the file to someone without View of FIN-01', async () => {
        const evidence = await uploadEvidence(group.mindra.id);
        const atMindra = await openSession(app, qc.email, { ip: USER_IP });

        const reply = await app.api.get(
          `/companies/${group.mindra.id}/evidences/${evidence.id}/file`,
          { token: atMindra.token },
        );

        expect(reply.status).toBe(403);
        expect(reply.code).toBe(EApiErrorCode.PermissionDenied);
      });
    });

    it('E14 edits a company set up with dual roles and no file, as long as the box is left alone', async () => {
      const reply = await edit(
        qt,
        group.hoanLong.id,
        await formOf(group.hoanLong.id, { shortName: 'HL Group' }),
      );

      expect(reply.status).toBe(200);
    });
  });

  describe('deactivating and reactivating (sequence diagram 14)', () => {
    /** X under Hoàn Long, with the administrator and Kế toán trưởng holding roles there. */
    const setUpX = async (): Promise<string> => {
      const id = await createdByQt();
      await grantRole(app, chief.id, id, CompanyRole.CHIEF_ACCOUNTANT);
      // The notices of the creation are not what these tests count.
      await settled();
      app.outbox.length = 0;
      return id;
    };

    it('H15 H16 H17 E17 ends every session working there, and only those, then tells the directors and its chief accountant', async () => {
      const x = await setUpX();
      await grantRole(app, qc.id, x, CompanyRole.ACCOUNTANT);
      await grantRole(app, strategy.id, x, CompanyRole.ACCOUNTANT);
      const atX = [
        await openSession(app, qc.email, { ip: USER_IP, companyId: x }),
        await openSession(app, strategy.email, { ip: USER_IP, companyId: x }),
        await openSession(app, chief.email, { ip: USER_IP, companyId: x }),
      ];
      const qcAtMindra = await openSession(app, qc.email, {
        ip: USER_IP,
        companyId: group.mindra.id,
      });

      const preview = companyDeactivationPreviewSchema.parse(
        (await app.api.get(`/companies/${x}/deactivation-preview`, { token: qt.token })).data,
      );
      expect(preview.openSessionCount).toBe(3);

      const reply = await deactivate(qt, x);

      expect(reply.status).toBe(200);
      expect(companyDetailSchema.parse(reply.data)).toMatchObject({
        status: ECompanyStatus.Inactive,
        actions: { ...NO_ACTIONS, canReactivate: true },
      });
      for (const session of atX) {
        expect(await isOpen(session.token)).toBe(false);
      }
      expect(await isOpen(qcAtMindra.token)).toBe(true);
      expect(await isOpen(qt.token)).toBe(true);
      const ended = await app.prisma.session.findMany({ where: { activeCompanyId: x } });
      expect(ended.map(({ endReason, endedById }) => [endReason, endedById])).toEqual(
        atX.map(() => [SessionEndReason.COMPANY_DEACTIVATED, admin.id]),
      );
      const [line] = await app.prisma.auditLog.findMany({
        where: { objectId: x, action: EAuditAction.Update },
      });
      expect([line?.before, line?.after]).toEqual([{ status: 'ACTIVE' }, { status: 'INACTIVE' }]);

      await settled();
      const text = new RegExp(`^Quản trị viên vừa ngừng hoạt động pháp nhân Công ty X ${TAIL}`);
      for (const told of [ceo, director, chief]) {
        expect(controlMailsTo(told).map(({ text: body }) => body)).toEqual([
          expect.stringMatching(text),
        ]);
      }
      expect(controlMailsTo(admin)).toEqual([]);
    });

    it('H41 names the periods that ended and are not locked, and no other', async () => {
      const x = await setUpX();
      const today = vietnamDay();
      const [year = '', month = ''] = today.split('-');
      const monthAt = (offset: number) => new Date(Date.UTC(+year, +month - 1 + offset, 1));
      const label = (offset: number) => monthAt(offset).toISOString().slice(0, 7);
      const fiscalYear = await app.prisma.fiscalYear.create({
        data: { companyId: x, year: +year, startDate: monthAt(-3), endDate: monthAt(1) },
      });
      const periods = [-3, -2, -1, 0].map((offset, index) => ({
        companyId: x,
        fiscalYearId: fiscalYear.id,
        number: index + 1,
        startDate: monthAt(offset),
        endDate: new Date(monthAt(offset + 1).getTime() - 86_400_000),
        status: offset === -2 ? LockStatus.LOCKED : LockStatus.OPEN,
      }));
      await app.prisma.accountingPeriod.createMany({ data: periods });
      const previewOf = async (id: string) =>
        companyDeactivationPreviewSchema.parse(
          (await app.api.get(`/companies/${id}/deactivation-preview`, { token: qt.token })).data,
        ).openPeriods;

      expect(await previewOf(x)).toEqual([label(-3), label(-1)]);
      expect(await previewOf(group.mindra.id)).toEqual([]);
    });

    it('H18 lets someone holding a role there pick the inactive company and only look', async () => {
      const x = await setUpX();
      await deactivate(qt, x);

      const atX = await openSession(app, admin.email, { ip: USER_IP, companyId: x });

      expect(atX.companyId).toBe(x);
      expect((await app.api.get('/companies', { token: atX.token })).status).toBe(200);
      // Being reactivated is all that is left to it (QT-16.2 a), whatever company is looked at from here.
      expect((await detailOf(atX, x)).actions).toEqual({ ...NO_ACTIONS, canReactivate: true });
      expect((await detailOf(atX, group.mindra.id)).actions).toEqual(NO_ACTIONS);
      expect((await app.api.get('/companies/actions', { token: atX.token })).data).toEqual({
        canCreate: false,
      });
      const mindra = await formOf(group.mindra.id, { name: 'M' });
      for (const write of [
        await edit(atX, group.mindra.id, mindra),
        await create(atX, newCompany({ code: 'X02' })),
        await deactivate(atX, group.mindra.id),
      ]) {
        expect(write.code).toBe(EApiErrorCode.CompanyInactive);
      }
    });

    it('H42 reactivates the inactive company from inside it, for an administrator at Hoàn Long (QT-16.2 a, QT-32 b)', async () => {
      const x = await setUpX();
      await deactivate(qt, x);
      const atX = await openSession(app, admin.email, { ip: USER_IP, companyId: x });

      const reply = await reactivate(atX, x);

      expect(reply.status).toBe(200);
      expect(await statusOf(x)).toBe(ECompanyStatus.Active);
      expect((await edit(atX, x, await formOf(x, { address: 'Hà Nội' }))).status).toBe(200);
    });

    it('R54 offers nothing to an administrator of the inactive company only, and refuses them', async () => {
      const x = await setUpX();
      await grantRole(app, qc.id, x, CompanyRole.COMPANY_ADMIN);
      await deactivate(qt, x);
      const atX = await openSession(app, qc.email, { ip: USER_IP, companyId: x });

      expect((await detailOf(atX, x)).actions).toEqual(NO_ACTIONS);
      expect((await reactivate(atX, x)).code).toBe(EApiErrorCode.PermissionDenied);
      expect(await statusOf(x)).toBe(ECompanyStatus.Inactive);
    });

    it('H19 reactivates a company whose parent is active and which has an active administrator', async () => {
      const x = await setUpX();
      await deactivate(qt, x);
      await settled();
      app.outbox.length = 0;

      const reply = await reactivate(qt, x);

      expect(reply.status).toBe(200);
      expect(companyDetailSchema.parse(reply.data)).toMatchObject({
        status: ECompanyStatus.Active,
        actions: { canEdit: true, canDeactivate: true, canReactivate: false },
      });
      await settled();
      const text = new RegExp(`^Quản trị viên vừa hoạt động lại pháp nhân Công ty X ${TAIL}`);
      for (const told of [ceo, director, chief]) {
        expect(controlMailsTo(told).map(({ text: body }) => body)).toEqual([
          expect.stringMatching(text),
        ]);
      }
    });

    it('R19 refuses to deactivate the company the caller works in, and ends no session', async () => {
      const x = await setUpX();
      const atX = await openSession(app, admin.email, { ip: ADMIN_IP, companyId: x });

      const reply = await deactivate(atX, x);

      expect(reply.status).toBe(409);
      expect(reply.code).toBe(EApiErrorCode.CompanyIsWorkingCompany);
      expect(await statusOf(x)).toBe(ECompanyStatus.Active);
      expect(await isOpen(atX.token)).toBe(true);
    });

    it('R21 refuses to deactivate the parent of an active company, naming it', async () => {
      const parent = await companyX({ code: 'P' });
      await companyX({ code: 'C', name: 'Công ty C', shortName: 'C', parentCompanyId: parent.id });

      const reply = await deactivate(qt, parent.id);

      expect(reply.status).toBe(409);
      expect(mentionsSchema.parse(reply.body)).toMatchObject({
        code: EApiErrorCode.CompanyHasActiveSubsidiaries,
        mentions: ['C'],
      });
      expect(await statusOf(parent.id)).toBe(ECompanyStatus.Active);
    });

    it('R22 refuses to reactivate a company under an inactive parent, naming its code', async () => {
      const parent = await companyX({ code: 'P', status: ECompanyStatus.Inactive });
      const child = await companyX({
        code: 'C',
        parentCompanyId: parent.id,
        status: ECompanyStatus.Inactive,
      });
      await grantRole(app, admin.id, child.id, CompanyRole.COMPANY_ADMIN);

      const reply = await reactivate(qt, child.id);

      expect(mentionsSchema.parse(reply.body)).toMatchObject({
        code: EApiErrorCode.CompanyParentInactive,
        mentions: ['P'],
      });
      expect(await statusOf(child.id)).toBe(ECompanyStatus.Inactive);
    });

    it('R23 refuses to reactivate a company without an active administrator, and logs it', async () => {
      const x = await companyX({ status: ECompanyStatus.Inactive });
      await grantRole(app, strategy.id, x.id, CompanyRole.COMPANY_ADMIN);
      await app.prisma.user.update({
        where: { id: strategy.id },
        data: { status: UserStatus.LOCKED },
      });

      const reply = await reactivate(qt, x.id);

      expect(reply.status).toBe(409);
      expect(reply.code).toBe(EApiErrorCode.CompanyHasNoActiveAdministrator);
      expect(await statusOf(x.id)).toBe(ECompanyStatus.Inactive);
      const [refused] = await rejections();
      expect(refused).toMatchObject({ objectId: x.id, actorId: admin.id });
      expect(refused?.after).toMatchObject({ reason: EAuditRejectionReason.LastHolder });
    });

    it('tells a status nobody was logged to have changed as done by someone else (MSG-CHUNG-04)', async () => {
      const x = await companyX();

      expect((await reactivate(qt, x.id)).code).toBe(EApiErrorCode.CompanyStatusChanged);
    });

    it('R36 keeps the company inactive when the mail server refuses a notice, and marks it failed', async () => {
      const x = await setUpX();
      app.refusedAddresses.add(ceo.email);

      const reply = await deactivate(qt, x);

      expect(reply.status).toBe(200);
      expect(await statusOf(x)).toBe(ECompanyStatus.Inactive);
      await waitFor(
        async () =>
          (await app.prisma.notificationOutbox.count({
            where: { recipientUserIds: { has: ceo.id }, status: OutboxStatus.FAILED },
          })) === 1,
      );
      const failed = await app.prisma.notificationOutbox.findFirstOrThrow({
        where: { recipientUserIds: { has: ceo.id }, status: OutboxStatus.FAILED },
      });
      expect(failed.lastError).toContain('refused');
    });

    it('E06 changes the status once when the same company is deactivated twice at once', async () => {
      const x = await setUpX();

      const replies = await Promise.all([deactivate(qt, x), deactivate(qt, x)]);

      expect(replies.map(({ status }) => status).sort()).toEqual([200, 200]);
      expect(
        await app.prisma.auditLog.count({ where: { objectId: x, action: EAuditAction.Update } }),
      ).toBe(1);
      await settled();
      expect(controlMailsTo(ceo)).toHaveLength(1);
    });

    it('E04 never leaves an active company under an inactive parent', async () => {
      for (let round = 0; round < 4; round += 1) {
        const parent = await companyX({ code: `P${round}` });
        const child = await companyX({
          code: `C${round}`,
          parentCompanyId: parent.id,
          status: ECompanyStatus.Inactive,
        });
        await grantRole(app, admin.id, child.id, CompanyRole.COMPANY_ADMIN);

        await Promise.all([deactivate(qt, parent.id), reactivate(qt, child.id)]);

        const [p, c] = [await statusOf(parent.id), await statusOf(child.id)];
        expect(p === ECompanyStatus.Inactive && c === ECompanyStatus.Active).toBe(false);
      }
    });

    it('E05 never leaves an active company without an active administrator', async () => {
      for (let round = 0; round < 4; round += 1) {
        const x = await companyX({ code: `X${round}`, status: ECompanyStatus.Inactive });
        const only = await createUser(app, { name: `Only ${round}` });
        await grantRole(app, only.id, x.id, CompanyRole.COMPANY_ADMIN);
        await grantRole(app, only.id, group.mindra.id, CompanyRole.REQUESTER);

        await Promise.all([
          reactivate(qt, x.id),
          app.api.post(`/users/${only.id}/lock`, { ...qt, ip: ADMIN_IP }),
        ]);

        const isActive = (await statusOf(x.id)) === ECompanyStatus.Active;
        const isLocked =
          (await app.prisma.user.findUniqueOrThrow({ where: { id: only.id } })).status ===
          UserStatus.LOCKED;
        expect(isActive && isLocked).toBe(false);
        await settled();
      }
    });

    it('E18 locks the only active director of an inactive company', async () => {
      const x = await companyX({ status: ECompanyStatus.Inactive });
      const only = await createUser(app, { name: 'Giám đốc X' });
      await grantRole(app, only.id, x.id, CompanyRole.CEO);
      await grantRole(app, only.id, group.mindra.id, CompanyRole.REQUESTER);

      const reply = await app.api.post(`/users/${only.id}/lock`, { ...qt, ip: ADMIN_IP });

      expect(reply.status).toBe(200);
    });
  });

  describe('the change history (QT-34 e)', () => {
    it('H29 lists the changes of Mindra newest first, with before and after, filtered by days', async () => {
      await grantRole(app, qc.id, group.mindra.id, CompanyRole.CHIEF_ACCOUNTANT);
      await edit(qt, group.mindra.id, await formOf(group.mindra.id, { name: 'Mindra JSC' }));
      await edit(qt, group.mindra.id, await formOf(group.mindra.id, { chiefAccountantId: qc.id }));
      const ceoAtHoanLong = await openSession(app, ceo.email, { ip: USER_IP });
      const historyOf = async (query = '') =>
        historySchema.parse(
          (
            await app.api.get(`/companies/${group.mindra.id}/history${query}`, {
              token: ceoAtHoanLong.token,
            })
          ).body,
        );

      const history = await historyOf();

      expect(
        history.data.map(({ change, field, before, after, actorName }) => ({
          change,
          field,
          before,
          after,
          actorName,
        })),
      ).toEqual([
        {
          change: ERecordHistoryChange.Updated,
          field: ERecordHistoryField.ChiefAccountant,
          before: 'Kế toán trưởng',
          after: 'Trưởng bộ phận QC',
          actorName: 'Quản trị viên',
        },
        {
          change: ERecordHistoryChange.Updated,
          field: ERecordHistoryField.Name,
          before: 'Mindra',
          after: 'Mindra JSC',
          actorName: 'Quản trị viên',
        },
        {
          change: ERecordHistoryChange.Created,
          field: null,
          before: null,
          after: 'MDR · Mindra',
          actorName: null,
        },
      ]);
      expect(history.meta.limit).toBe(ADMIN_LIST_PAGE_SIZE);
      expect((await historyOf(`?from=${vietnamDay()}&to=${vietnamDay()}`)).data).toHaveLength(3);
      expect((await historyOf(`?from=${vietnamDay(1)}`)).data).toEqual([]);
      expect(
        (await app.api.get(`/companies/${group.mindra.id}/history?from=05-01-2027`, qt)).code,
      ).toBe(EApiErrorCode.ValidationFailed);
    });

    it('H33, E27: gives 45 changes 20 at a time, none twice or skipped while one more is written', async () => {
      const ceoAtHoanLong = await openSession(app, ceo.email, { ip: USER_IP });
      const { id } = group.mindra;

      await expectHistoryInTwenties(
        app,
        {
          objectType: EAuditObjectType.Company,
          objectId: id,
          module: EAuditModule.Fin01,
          nameKey: 'name',
        },
        async (query) =>
          (await app.api.get(`/companies/${id}/history${query}`, { token: ceoAtHoanLong.token }))
            .body,
      );
    });
  });
});
