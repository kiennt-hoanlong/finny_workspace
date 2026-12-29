import { execFileSync } from 'node:child_process';
import path from 'node:path';
import {
  composePermissionCode,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECatalogStatus,
  ECompanyStatus,
  EExpenseItemStatus,
  EExpenseNature,
  EJournalIssueCode,
  EPermissionAction,
  EProjectStatus,
  foldSearchText,
  PROJECT_COST_ITEM_CODE,
} from '@finny/shared';
import { CompanyRole, EmployeeStatus, ExpenseItem, Partner, Prisma, User } from '@prisma/client';
import { z } from 'zod';
import { allow, createCompany, createEmployee, createUser, registerAt } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { assertTestDatabase, resetDatabase } from './support/database';
import { UNREAL_DAYS } from './support/days';
import {
  addJournalCatalogues,
  dropJournalCatalogues,
  entryOf,
  IJournalBooks,
  IJournalCatalogues,
  journalApi,
  lineOf,
  openJournalBooks,
} from './support/journal-books';
import { issuesRefusalSchema } from './support/journal-schemas';
import { mentionsSchema } from './support/schemas';
import { versionOf } from './support/versions';

const IP = '203.0.113.150';
const ROOT = path.join(__dirname, '..');
const SEED = path.join(
  ROOT,
  'prisma/migrations/20261221090000_fin02_seed_expense_items/migration.sql',
);

const { Fin02 } = EAuditModule;
const { View, Create, Update, Delete } = EPermissionAction;
const { InProgress, Closed } = EProjectStatus;

const projectSchema = z.looseObject({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  customer: z.looseObject({ id: z.uuid(), code: z.string() }).nullable(),
  manager: z
    .looseObject({ id: z.uuid(), fullName: z.string(), isResigned: z.boolean() })
    .nullable(),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
  status: z.enum(EProjectStatus),
  isUsed: z.boolean(),
});

const subItemSchema = z.looseObject({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  status: z.enum(ECatalogStatus),
  isUsed: z.boolean(),
  costType: z.looseObject({
    id: z.uuid(),
    code: z.string(),
    status: z.enum(EExpenseItemStatus),
    isDeductible: z.boolean(),
    deductionCondition: z.string().nullable(),
    requiredDocuments: z.array(z.string()),
  }),
});

const detailSchema = projectSchema.extend({ subItems: z.array(subItemSchema) });

const formOptionsSchema = z.looseObject({
  customers: z.array(z.looseObject({ id: z.uuid(), code: z.string() })),
  managers: z.array(z.looseObject({ id: z.uuid(), isResigned: z.boolean() })),
  costTypes: z.array(subItemSchema.shape.costType),
  projectCost: z.looseObject({
    code: z.string(),
    nature: z.enum(EExpenseNature),
    suggestedAccount: z.looseObject({ code: z.string() }).nullable(),
  }),
});

type TProjectReply = z.infer<typeof projectSchema>;
type TSubItemReply = z.infer<typeof subItemSchema>;

interface ISession {
  token: string;
  companyId: string;
}

/** The catalogues of the story: partners, managers and cost types (TC file, dữ liệu dựng sẵn). */
interface IFixtures {
  anPhat: Partner;
  saoMai: Partner;
  minhLong: Partner;
  leader: User;
  leaver: User;
  group: ExpenseItem;
  dvNgoai: ExpenseItem;
  ctPhi: ExpenseItem;
  tbMua: ExpenseItem;
  vpDien: ExpenseItem;
  projectCost: ExpenseItem;
}

describe('FIN-02 UC 4.15: projects and their sub items', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let kt: ISession;
  let f: IFixtures;

  const codeOf = (reply: IReply) => mentionsSchema.parse(reply.body).code;
  const mentionsOf = (reply: IReply) => mentionsSchema.parse(reply.body).mentions;
  const projectOf = (reply: IReply): TProjectReply => projectSchema.parse(reply.data);
  const subItemOf = (reply: IReply): TSubItemReply => subItemSchema.parse(reply.data);

  const runSeed = (): void => {
    assertTestDatabase(process.env.DATABASE_URL);
    execFileSync(
      path.join(ROOT, 'node_modules/.bin/prisma'),
      ['db', 'execute', '--file', SEED, '--url', process.env.DATABASE_URL ?? ''],
      { cwd: ROOT, stdio: 'pipe', timeout: 60_000 },
    );
  };

  const addFixtures = async (): Promise<IFixtures> => {
    const { prisma } = app;
    const partner = (
      code: string,
      name: string,
      data: Partial<Prisma.PartnerUncheckedCreateInput>,
    ) =>
      prisma.partner.create({
        data: {
          code,
          name,
          createdById: books.accountant.userId,
          updatedById: books.accountant.userId,
          ...data,
        },
      });
    const person = async (name: string, status: EmployeeStatus): Promise<User> => {
      const user = await createUser(app, { name });
      await createEmployee(app, user.id, books.company.id, status);
      return user;
    };
    const group = await prisma.expenseItem.create({
      data: {
        code: 'VP',
        name: 'Văn phòng',
        nameFold: 'van phong',
        level: 1,
        nature: 'ADMIN',
        status: 'ACTIVE',
      },
    });
    const item = (
      code: string,
      name: string,
      data: Partial<Prisma.ExpenseItemUncheckedCreateInput> = {},
    ) =>
      prisma.expenseItem.create({
        data: {
          code,
          name,
          nameFold: foldSearchText(name),
          parentId: group.id,
          level: 2,
          nature: 'ADMIN',
          status: 'ACTIVE',
          ...data,
        },
      });
    return {
      anPhat: await partner('KH-AP', 'Công ty An Phát', { isCustomer: true }),
      saoMai: await partner('KH-SM', 'Công ty Sao Mai', { isCustomer: true, status: 'INACTIVE' }),
      minhLong: await partner('NCC-ML', 'Công ty Minh Long', { isSupplier: true }),
      leader: await person('Trưởng bộ phận phát triển', EmployeeStatus.ACTIVE),
      leaver: await person('Nguyễn Văn B', EmployeeStatus.RESIGNED),
      group,
      dvNgoai: await item('DV-NGOAI', 'Dịch vụ thuê ngoài', {
        deductionCondition: 'Có hợp đồng, hóa đơn',
        documents: {
          create: [{ name: 'Hợp đồng', isRequired: true, requiredAt: 'ON_SUBMIT', sortOrder: 1 }],
        },
      }),
      ctPhi: await item('CT-PHI', 'Công tác phí', {
        isDeductible: false,
        deductionCondition: 'Chi không có hóa đơn',
      }),
      tbMua: await item('TB-MUA', 'Mua thiết bị', { status: 'INACTIVE' }),
      vpDien: await item('VP-DIEN', 'Điện văn phòng', { status: 'NOT_ACTIVATED' }),
      projectCost: await prisma.expenseItem.findUniqueOrThrow({
        where: { code: PROJECT_COST_ITEM_CODE },
      }),
    };
  };

  const projectBody = (overrides: object = {}) => ({
    code: 'DA-2027-01',
    name: 'Cổng thanh toán',
    customerPartnerId: f.anPhat.id,
    managerUserId: f.leader.id,
    startDate: '2027-01-04',
    endDate: '2027-06-30',
    ...overrides,
  });
  const addProject = (session: ISession, overrides: object = {}): Promise<IReply> =>
    app.api.post('/projects', { ...session, ip: IP, body: projectBody(overrides) });
  /** The version of the project or the sub item a route is about, as whoever reads it now has it. */
  const versionAt = (route: string): Promise<string> => {
    const [, , projectId = '', , subItemId] = route.split('/');
    return subItemId
      ? versionOf(app, 'projectSubItem', subItemId)
      : versionOf(app, 'project', projectId);
  };
  const editProject = async (
    session: ISession,
    id: string,
    overrides: object = {},
  ): Promise<IReply> => {
    const expectedUpdatedAt = await versionOf(app, 'project', id);
    const body = { ...projectBody(overrides), expectedUpdatedAt };
    return app.api.patch(`/projects/${id}`, { ...session, ip: IP, body });
  };
  /** `/projects/:id/:action`, `/projects/:id/sub-items/:subItemId/:action`. */
  const act = async (session: ISession, route: string): Promise<IReply> => {
    const expectedUpdatedAt = await versionAt(route);
    return app.api.post(route, { ...session, ip: IP, body: { expectedUpdatedAt } });
  };
  const remove = async (session: ISession, route: string): Promise<IReply> => {
    const query = new URLSearchParams({ expectedUpdatedAt: await versionAt(route) });
    return app.api.delete(`${route}?${query.toString()}`, { ...session, ip: IP });
  };
  const newProject = async (overrides: object = {}): Promise<TProjectReply> => {
    const reply = await addProject(kt, overrides);
    expect(reply.status).toBe(201);
    return projectOf(reply);
  };

  const subItemBody = (overrides: object = {}) => ({
    code: 'GD',
    name: 'Thiết kế giao diện',
    costTypeId: f.dvNgoai.id,
    ...overrides,
  });
  const addSubItem = (session: ISession, projectId: string, overrides: object = {}) =>
    app.api.post(`/projects/${projectId}/sub-items`, {
      ...session,
      ip: IP,
      body: subItemBody(overrides),
    });
  const editSubItem = async (
    session: ISession,
    projectId: string,
    id: string,
    overrides: object = {},
  ): Promise<IReply> => {
    const expectedUpdatedAt = await versionOf(app, 'projectSubItem', id);
    return app.api.patch(`/projects/${projectId}/sub-items/${id}`, {
      ...session,
      ip: IP,
      body: { ...subItemBody(overrides), expectedUpdatedAt },
    });
  };
  const newSubItem = async (projectId: string, overrides: object = {}) => {
    const reply = await addSubItem(kt, projectId, overrides);
    expect(reply.status).toBe(201);
    return subItemOf(reply);
  };
  const subItemRoute = (projectId: string, id: string, action = '') =>
    `/projects/${projectId}/sub-items/${id}${action}`;

  /** A draft of FIN-13 with a line of "Chi phí cho dự án" naming the project (QT-14a e). */
  const draftNaming = (projectId: string, projectItemId: string | null = null): Promise<IReply> =>
    journalApi(app.api, books.accountant).create(
      entryOf(
        books,
        [
          lineOf(
            books.accounts.expense,
            { debit: 1_000_000 },
            { expenseItemId: f.projectCost.id, projectId, projectItemId },
          ),
          lineOf(
            books.accounts.payable,
            { credit: 1_000_000 },
            { partnerId: books.partners.songHong.id },
          ),
        ],
        { documentTypeId: null, documentDate: null },
      ),
    );
  const markUsed = async (projectId: string, projectItemId: string | null = null) => {
    expect((await draftNaming(projectId, projectItemId)).status).toBe(201);
  };
  const issueCodesOf = (reply: IReply) =>
    issuesRefusalSchema.parse(reply.body).details.map(({ code, field }) => [code, field]);

  /** Someone at the company of the books whose role holds only `actions` of FIN-02. */
  const sessionWith = async (role: CompanyRole, actions: EPermissionAction[]) => {
    await allow(
      app,
      role,
      actions.map((action): [EAuditModule, EPermissionAction] => [Fin02, action]),
    );
    const actor = await registerAt(app, books.company, [role]);
    return { token: actor.accessToken, companyId: books.company.id };
  };

  const statusOf = async (id: string) =>
    (await app.prisma.project.findUniqueOrThrow({ where: { id } })).status;

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    await allow(
      app,
      CompanyRole.ACCOUNTANT,
      [View, Create, Update, Delete].map((action): [EAuditModule, EPermissionAction] => [
        Fin02,
        action,
      ]),
    );
    kt = { token: books.accountant.token, companyId: books.company.id };
    runSeed();
    f = await addFixtures();
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  describe('projects', () => {
    it('US-02 R57: a day that does not exist adds nothing and leaves the saved dates', async () => {
      const project = await newProject();
      const wrong = ['startDate', 'endDate'].flatMap((field) =>
        [...UNREAL_DAYS, ''].map((day) => ({ [field]: day })),
      );
      for (const over of wrong) {
        const added = await addProject(kt, { code: 'DA-2027-09', ...over });
        const edited = await editProject(kt, project.id, over);
        expect([over, added.status, edited.status]).toEqual([over, 400, 400]);
      }
      const rows = await app.prisma.project.findMany({
        select: { startDate: true, endDate: true },
      });
      expect(rows).toEqual([
        { startDate: new Date('2027-01-04'), endDate: new Date('2027-06-30') },
      ]);

      const cleared = await editProject(kt, project.id, { startDate: null, endDate: null });
      expect(projectOf(cleared)).toMatchObject({ startDate: null, endDate: null });
    });

    it('E11 offers active customers, active managers and active cost types of level 2', async () => {
      const reply = await app.api.get('/projects/form-options', { token: kt.token });

      expect(reply.status).toBe(200);
      const options = formOptionsSchema.parse(reply.data);
      expect(options.customers.map(({ code }) => code)).toEqual(['KH-AP']);
      expect(options.managers).toEqual([
        expect.objectContaining({ id: f.leader.id, isResigned: false }),
      ]);
      // Every active item of level 2 but CP-DUAN, LUONG loaded by Finny included.
      expect(options.costTypes.map(({ code }) => code)).toEqual(['CT-PHI', 'DV-NGOAI', 'LUONG']);
      expect(options.costTypes.find(({ code }) => code === 'DV-NGOAI')).toMatchObject({
        isDeductible: true,
        deductionCondition: null,
        requiredDocuments: ['Hợp đồng'],
      });
      expect(options.costTypes.find(({ code }) => code === 'CT-PHI')).toMatchObject({
        isDeductible: false,
        deductionCondition: 'Chi không có hóa đơn',
        requiredDocuments: [],
      });
      expect(options.projectCost).toMatchObject({
        code: PROJECT_COST_ITEM_CODE,
        nature: EExpenseNature.DirectService,
      });
    });

    it('H02, H01 adds a project in progress, logs it and lists it', async () => {
      const project = await newProject();

      expect(project).toMatchObject({
        code: 'DA-2027-01',
        status: InProgress,
        customer: { id: f.anPhat.id },
        manager: { id: f.leader.id, isResigned: false },
        startDate: '2027-01-04',
        endDate: '2027-06-30',
        isUsed: false,
      });
      expect(
        await app.prisma.auditLog.count({
          where: {
            objectType: EAuditObjectType.Project,
            objectId: project.id,
            action: EAuditAction.Create,
            companyId: books.company.id,
          },
        }),
      ).toBe(1);
      const list = await app.api.get('/projects', { token: kt.token });
      expect(
        z
          .array(projectSchema)
          .parse(list.data)
          .map(({ id }) => id),
      ).toEqual([project.id]);
    });

    it('H03, E01, E02 adds an internal project with code and name only, at the limits', async () => {
      const project = await newProject({
        code: 'A'.repeat(30),
        name: 'Ư'.repeat(255),
        customerPartnerId: null,
        managerUserId: null,
        startDate: null,
        endDate: null,
      });

      expect([project.customer, project.manager, project.status]).toEqual([null, null, InProgress]);
    });

    it('R01, R02, R03, R07, R08, R09 3c and the code rule refuse the form, adding nothing', async () => {
      const replies = await Promise.all([
        addProject(kt, { code: undefined }),
        addProject(kt, { name: '' }),
        addProject(kt, { code: '   ' }),
        addProject(kt, { code: 'DÁ-01' }),
        addProject(kt, { code: 'A'.repeat(31) }),
        addProject(kt, { name: 'Ư'.repeat(256) }),
      ]);

      expect(replies.map(({ status }) => status)).toEqual([400, 400, 400, 400, 400, 400]);
      // Sent around the form, a blank field and a code character outside the rule still get the
      // texts of 3c and mục 2.3 dòng 15.
      expect(codeOf(replies[1])).toBe(EApiErrorCode.ProjectFieldRequired);
      expect(mentionsOf(replies[1])).toEqual(['name']);
      expect(codeOf(replies[2])).toBe(EApiErrorCode.ProjectFieldRequired);
      expect(mentionsOf(replies[2])).toEqual(['code']);
      expect(codeOf(replies[3])).toBe(EApiErrorCode.ProjectCodeInvalid);
      expect(await app.prisma.project.count()).toBe(0);
    });

    it('R04, E04 3a refuses a code the company has, not one another company has', async () => {
      await newProject();

      const taken = await addProject(kt, { name: 'Khác' });
      expect(codeOf(taken)).toBe(EApiErrorCode.ProjectCodeTaken);
      expect(mentionsOf(taken)).toEqual(['DA-2027-01']);

      const other = await createCompany(app);
      const stranger = await registerAt(app, other, [CompanyRole.ACCOUNTANT]);
      // The manager is of the first company: the other one names none.
      const elsewhere = await addProject(
        { token: stranger.accessToken, companyId: other.id },
        { managerUserId: null },
      );
      expect(elsewhere.status).toBe(201);
      const list = await app.api.get('/projects', { token: stranger.accessToken });
      expect(
        z
          .array(projectSchema)
          .parse(list.data)
          .map(({ id }) => id),
      ).toEqual([projectOf(elsewhere).id]);
    });

    it('R05, E07 3b refuses an end before the start; the same day or one date is fine', async () => {
      expect(codeOf(await addProject(kt, { startDate: '2027-01-05', endDate: '2027-01-04' }))).toBe(
        EApiErrorCode.ProjectEndBeforeStart,
      );
      expect((await addProject(kt, { code: 'E07-1', endDate: '2027-01-04' })).status).toBe(201);
      expect((await addProject(kt, { code: 'E07-2', startDate: null })).status).toBe(201);
    });

    it('R10, R11 refuse a customer or a manager the pickers do not offer', async () => {
      const replies = [
        await addProject(kt, { customerPartnerId: f.saoMai.id }),
        await addProject(kt, { customerPartnerId: f.minhLong.id }),
        await addProject(kt, { managerUserId: f.leaver.id }),
      ];

      expect(replies.map(({ status }) => status)).toEqual([400, 400, 400]);
      expect(replies.map(codeOf)).toEqual([
        EApiErrorCode.ProjectCustomerNotSelectable,
        EApiErrorCode.ProjectCustomerNotSelectable,
        EApiErrorCode.ProjectManagerNotSelectable,
      ]);
      expect(await app.prisma.project.count()).toBe(0);
    });

    it('H04, E12, H17 edit keeps the customer and manager the project already has', async () => {
      const project = await newProject();
      await app.prisma.partner.update({ where: { id: f.anPhat.id }, data: { status: 'INACTIVE' } });
      await app.prisma.employee.updateMany({
        where: { userId: f.leader.id },
        data: { status: EmployeeStatus.RESIGNED },
      });

      const reply = await editProject(kt, project.id, { name: 'Cổng thanh toán mới' });

      expect(reply.status).toBe(200);
      expect(projectOf(reply)).toMatchObject({
        name: 'Cổng thanh toán mới',
        customer: { id: f.anPhat.id },
        manager: { id: f.leader.id, isResigned: true },
      });
      const line = await app.prisma.auditLog.findFirstOrThrow({
        where: { objectId: project.id, action: EAuditAction.Update },
      });
      expect([line.before, line.after]).toEqual([
        expect.objectContaining({ name: 'Cổng thanh toán' }),
        expect.objectContaining({ name: 'Cổng thanh toán mới' }),
      ]);
    });

    it('R12 refuses a status sent with the edit form', async () => {
      const project = await newProject();

      const reply = await app.api.patch(`/projects/${project.id}`, {
        ...kt,
        ip: IP,
        body: {
          ...projectBody(),
          expectedUpdatedAt: await versionOf(app, 'project', project.id),
          status: Closed,
        },
      });

      expect(reply.status).toBe(400);
      expect(await statusOf(project.id)).toBe(InProgress);
    });

    it('H05, H06, H18, R31, R32 close, rename while closed, reopen; the wrong status is refused', async () => {
      const project = await newProject();
      const route = (action: string) => `/projects/${project.id}/${action}`;

      const reopenOpen = await act(kt, route('reopen'));
      expect(codeOf(reopenOpen)).toBe(EApiErrorCode.ProjectStatusChanged);
      expect(mentionsOf(reopenOpen)).toEqual(['DA-2027-01', InProgress]);

      expect(projectOf(await act(kt, route('close'))).status).toBe(Closed);
      // The same person again is told it is done; someone else that it was done before them.
      expect(projectOf(await act(kt, route('close'))).status).toBe(Closed);
      const other = await sessionWith(CompanyRole.MANAGER, [View, Update, Delete]);
      const closedBefore = await act(other, route('close'));
      expect(codeOf(closedBefore)).toBe(EApiErrorCode.ProjectStatusChanged);
      expect(mentionsOf(closedBefore)).toEqual(['DA-2027-01', Closed]);
      const renamed = await editProject(kt, project.id, { name: 'Đã xong' });
      expect(projectOf(renamed)).toMatchObject({ name: 'Đã xong', status: Closed });
      // Hạng mục con bước 4: a closed project changes its name only.
      const moved = await editProject(kt, project.id, { name: 'Đã xong', managerUserId: null });
      expect(codeOf(moved)).toBe(EApiErrorCode.ProjectClosedNameOnly);

      expect(projectOf(await act(kt, route('reopen'))).status).toBe(InProgress);
      expect(
        await app.prisma.auditLog.count({
          where: { objectId: project.id, action: EAuditAction.Update },
        }),
      ).toBe(3);
    });

    it('H07 deletes an unused project with its sub items, and logs it', async () => {
      const project = await newProject();
      await newSubItem(project.id);

      expect((await remove(kt, `/projects/${project.id}`)).status).toBe(204);
      expect(await app.prisma.project.count()).toBe(0);
      expect(await app.prisma.projectSubItem.count()).toBe(0);
      const line = await app.prisma.auditLog.findFirstOrThrow({
        where: { objectId: project.id, action: EAuditAction.Delete },
        select: { before: true },
      });
      // The sub items go with the project: the one line of the delete names them.
      expect(line.before).toMatchObject({ subItems: [expect.objectContaining({ code: 'GD' })] });
    });

    it('R13, R14, E15 a used project is not deleted, its code is locked, the rest is edited', async () => {
      const project = await newProject();
      await markUsed(project.id);

      expect(codeOf(await remove(kt, `/projects/${project.id}`))).toBe(EApiErrorCode.ProjectInUse);
      expect(codeOf(await editProject(kt, project.id, { code: 'DA-2027-09' }))).toBe(
        EApiErrorCode.ProjectCodeLocked,
      );
      const renamed = await editProject(kt, project.id, { name: 'Tên mới' });
      expect(projectOf(renamed)).toMatchObject({ code: 'DA-2027-01', isUsed: true });
    });
  });

  describe('sub items', () => {
    let project: TProjectReply;

    beforeEach(async () => {
      project = await newProject();
    });

    it('H08, E03 adds a sub item in use with its cost type, at the limits, and logs it', async () => {
      const subItem = await newSubItem(project.id);
      const long = await newSubItem(project.id, { code: 'B'.repeat(30), name: 'Ư'.repeat(255) });

      expect(subItem).toMatchObject({
        code: 'GD',
        status: ECatalogStatus.Active,
        isUsed: false,
        costType: { code: 'DV-NGOAI', requiredDocuments: ['Hợp đồng'] },
      });
      expect(long.code).toHaveLength(30);
      expect(
        await app.prisma.auditLog.count({
          where: {
            objectType: EAuditObjectType.ProjectSubItem,
            objectId: subItem.id,
            action: EAuditAction.Create,
            companyId: books.company.id,
          },
        }),
      ).toBe(1);
      const detail = detailSchema.parse(
        (await app.api.get(`/projects/${project.id}`, { token: kt.token })).data,
      );
      expect(detail.subItems.map(({ code }) => code)).toEqual(['B'.repeat(30), 'GD']);
    });

    it('R15, R16, R17, R18 1a, 1b refuse a code or a near name of the project, stopped too', async () => {
      const subItem = await newSubItem(project.id);

      const sameCode = await addSubItem(kt, project.id, { name: 'Khác' });
      expect(codeOf(sameCode)).toBe(EApiErrorCode.ProjectSubItemCodeTaken);
      expect(mentionsOf(sameCode)).toEqual(['DA-2027-01']);
      const nearName = await addSubItem(kt, project.id, {
        code: 'GD2',
        name: '  thiet KE giao  dien ',
      });
      expect(codeOf(nearName)).toBe(EApiErrorCode.ProjectSubItemNameTaken);
      expect(mentionsOf(nearName)).toEqual(['Thiết kế giao diện', 'DA-2027-01']);

      await act(kt, subItemRoute(project.id, subItem.id, '/deactivate'));
      expect(
        codeOf(await addSubItem(kt, project.id, { code: 'GD3', name: 'thiết kế giao diện' })),
      ).toBe(EApiErrorCode.ProjectSubItemNameTaken);
    });

    it('E05, E06 takes the code and name another project has', async () => {
      await newSubItem(project.id);
      const other = await newProject({ code: 'DA-2027-04' });

      expect((await addSubItem(kt, other.id)).status).toBe(201);
    });

    it('R19, R20 1c, 1d refuse a closed or internal project', async () => {
      const internal = await newProject({ code: 'DA-2027-02', customerPartnerId: null });
      await act(kt, `/projects/${project.id}/close`);

      const closed = await addSubItem(kt, project.id);
      expect(codeOf(closed)).toBe(EApiErrorCode.ProjectClosed);
      expect(mentionsOf(closed)).toEqual(['DA-2027-01']);
      const inside = await addSubItem(kt, internal.id);
      expect(codeOf(inside)).toBe(EApiErrorCode.ProjectInternal);
      expect(mentionsOf(inside)).toEqual(['DA-2027-02']);
      expect(await app.prisma.projectSubItem.count()).toBe(0);
    });

    it('E25 a project that lost its customer refuses the edit of its sub items (1d)', async () => {
      const subItem = await newSubItem(project.id);
      expect((await editProject(kt, project.id, { customerPartnerId: null })).status).toBe(200);

      const edited = await editSubItem(kt, project.id, subItem.id, { name: 'Thiết kế web' });
      expect(codeOf(edited)).toBe(EApiErrorCode.ProjectInternal);
      expect(mentionsOf(edited)).toEqual(['DA-2027-01']);
    });

    it('R21, R22 to R28 refuse what the form and the cost type rules do not allow', async () => {
      const replies = {
        noCode: await addSubItem(kt, project.id, { code: '' }),
        badCode: await addSubItem(kt, project.id, { code: 'G D' }),
        longCode: await addSubItem(kt, project.id, { code: 'B'.repeat(31) }),
        longName: await addSubItem(kt, project.id, { name: 'Ư'.repeat(256) }),
        noCostType: await addSubItem(kt, project.id, { costTypeId: null }),
        stopped: await addSubItem(kt, project.id, { costTypeId: f.tbMua.id }),
        notActivated: await addSubItem(kt, project.id, { costTypeId: f.vpDien.id }),
        projectCost: await addSubItem(kt, project.id, { costTypeId: f.projectCost.id }),
        group: await addSubItem(kt, project.id, { costTypeId: f.group.id }),
      };

      expect(codeOf(replies.noCode)).toBe(EApiErrorCode.ProjectSubItemFieldRequired);
      expect(codeOf(replies.badCode)).toBe(EApiErrorCode.ProjectSubItemCodeInvalid);
      expect(
        [replies.noCode, replies.badCode, replies.longCode, replies.longName].map(
          ({ status }) => status,
        ),
      ).toEqual([400, 400, 400, 400]);
      expect(codeOf(replies.noCostType)).toBe(EApiErrorCode.ProjectSubItemCostTypeRequired);
      expect(codeOf(replies.stopped)).toBe(EApiErrorCode.ProjectSubItemCostTypeNotActive);
      expect(mentionsOf(replies.stopped)).toEqual([
        'TB-MUA',
        'Mua thiết bị',
        EExpenseItemStatus.Inactive,
      ]);
      expect(mentionsOf(replies.notActivated)).toEqual([
        'VP-DIEN',
        'Điện văn phòng',
        EExpenseItemStatus.NotActivated,
      ]);
      expect(codeOf(replies.projectCost)).toBe(EApiErrorCode.ProjectSubItemCostTypeNotItem);
      expect(codeOf(replies.group)).toBe(EApiErrorCode.ProjectSubItemCostTypeNotItem);
      expect(await app.prisma.projectSubItem.count()).toBe(0);
    });

    it('H10, H19, R30 1g: a kept stopped cost type saves, a new stopped one does not', async () => {
      const subItem = await newSubItem(project.id);
      const changed = await editSubItem(kt, project.id, subItem.id, {
        name: 'Thiết kế giao diện web',
        costTypeId: f.ctPhi.id,
      });
      expect(subItemOf(changed)).toMatchObject({
        name: 'Thiết kế giao diện web',
        costType: { code: 'CT-PHI' },
      });

      await app.prisma.expenseItem.update({
        where: { id: f.ctPhi.id },
        data: { status: 'INACTIVE' },
      });
      const kept = await editSubItem(kt, project.id, subItem.id, {
        name: 'Thiết kế web',
        costTypeId: f.ctPhi.id,
      });
      expect(subItemOf(kept).costType.status).toBe(EExpenseItemStatus.Inactive);

      const other = await editSubItem(kt, project.id, subItem.id, { costTypeId: f.tbMua.id });
      expect(codeOf(other)).toBe(EApiErrorCode.ProjectSubItemCostTypeNotActive);
    });

    it('R38, E16 a used sub item keeps its code; its name and cost type change', async () => {
      const subItem = await newSubItem(project.id, { code: 'LT', name: 'Lập trình' });
      await markUsed(project.id, subItem.id);

      expect(codeOf(await editSubItem(kt, project.id, subItem.id, { code: 'LT2' }))).toBe(
        EApiErrorCode.ProjectSubItemCodeLocked,
      );
      const edited = await editSubItem(kt, project.id, subItem.id, {
        code: 'LT',
        name: 'Lập trình web',
        costTypeId: f.ctPhi.id,
      });
      expect(subItemOf(edited)).toMatchObject({ isUsed: true, costType: { code: 'CT-PHI' } });
    });

    it('H11, H13, R34 stops a used sub item and uses it again; deleting it is refused', async () => {
      const subItem = await newSubItem(project.id, { code: 'LT', name: 'Lập trình' });
      await markUsed(project.id, subItem.id);

      const refused = await remove(kt, subItemRoute(project.id, subItem.id));
      expect(codeOf(refused)).toBe(EApiErrorCode.ProjectSubItemInUse);
      const stopped = await act(kt, subItemRoute(project.id, subItem.id, '/deactivate'));
      expect(subItemOf(stopped).status).toBe(ECatalogStatus.Inactive);
      const again = await act(kt, subItemRoute(project.id, subItem.id, '/reactivate'));
      expect(subItemOf(again).status).toBe(ECatalogStatus.Active);
    });

    it('H12, R33 deletes an unused sub item; a second stop or a use of one in use is refused', async () => {
      const subItem = await newSubItem(project.id);
      const other = await sessionWith(CompanyRole.MANAGER, [View, Update, Delete]);

      await act(kt, subItemRoute(project.id, subItem.id, '/deactivate'));
      const twice = await act(other, subItemRoute(project.id, subItem.id, '/deactivate'));
      expect(codeOf(twice)).toBe(EApiErrorCode.ProjectSubItemStatusChanged);
      expect(mentionsOf(twice)).toEqual(['Thiết kế giao diện', ECatalogStatus.Inactive]);
      await act(kt, subItemRoute(project.id, subItem.id, '/reactivate'));
      expect(codeOf(await act(other, subItemRoute(project.id, subItem.id, '/reactivate')))).toBe(
        EApiErrorCode.ProjectSubItemStatusChanged,
      );

      expect((await remove(kt, subItemRoute(project.id, subItem.id))).status).toBe(204);
      expect(await app.prisma.projectSubItem.count()).toBe(0);
    });

    it('R35 1c a sub item of a closed project is not used again', async () => {
      const subItem = await newSubItem(project.id);
      await act(kt, subItemRoute(project.id, subItem.id, '/deactivate'));
      await act(kt, `/projects/${project.id}/close`);

      const reply = await act(kt, subItemRoute(project.id, subItem.id, '/reactivate'));

      expect(codeOf(reply)).toBe(EApiErrorCode.ProjectClosed);
      expect(
        (await app.prisma.projectSubItem.findUniqueOrThrow({ where: { id: subItem.id } })).status,
      ).toBe(ECatalogStatus.Inactive);
    });

    it('E23 a sub item of a closed project changes its name only, and is still deleted', async () => {
      const subItem = await newSubItem(project.id);
      await act(kt, `/projects/${project.id}/close`);

      const renamed = await editSubItem(kt, project.id, subItem.id, { name: 'Giao diện web' });
      expect(subItemOf(renamed)).toMatchObject({ name: 'Giao diện web' });
      const moved = await editSubItem(kt, project.id, subItem.id, { costTypeId: f.ctPhi.id });
      expect(codeOf(moved)).toBe(EApiErrorCode.ProjectClosedNameOnly);
      expect((await remove(kt, subItemRoute(project.id, subItem.id))).status).toBe(204);
    });

    it('R37 a sub item is not reached through another project', async () => {
      const subItem = await newSubItem(project.id);
      const other = await newProject({ code: 'DA-2027-04' });

      expect((await editSubItem(kt, other.id, subItem.id, { name: 'Khác' })).status).toBe(404);
      expect((await remove(kt, subItemRoute(other.id, subItem.id))).status).toBe(404);
      expect(await app.prisma.projectSubItem.count()).toBe(1);
    });
  });

  describe('permissions and companies', () => {
    it('R43, R45 View only reads; Create adds but does not edit; Update edits but does not add', async () => {
      const project = await newProject();
      const role = CompanyRole.MANAGER;
      const viewer = await sessionWith(role, [View]);

      expect((await app.api.get('/projects', { token: viewer.token })).status).toBe(200);
      const viewerWrites = [
        await addProject(viewer, { code: 'R43' }),
        await editProject(viewer, project.id, { name: 'Khác' }),
        await act(viewer, `/projects/${project.id}/close`),
        await remove(viewer, `/projects/${project.id}`),
        await addSubItem(viewer, project.id),
      ];
      expect(viewerWrites.map(({ status }) => status)).toEqual([403, 403, 403, 403, 403]);

      await allow(app, role, [[Fin02, Create]]);
      expect((await addProject(viewer, { code: 'R45' })).status).toBe(201);
      expect((await addSubItem(viewer, project.id)).status).toBe(201);
      expect((await editProject(viewer, project.id, { name: 'Khác' })).status).toBe(403);
      expect((await act(viewer, `/projects/${project.id}/close`)).status).toBe(403);

      await app.prisma.rolePermission.deleteMany({
        where: { role, permissionCode: composePermissionCode(Fin02, Create) },
      });
      await allow(app, role, [[Fin02, Update]]);
      expect((await editProject(viewer, project.id, { name: 'Khác' })).status).toBe(200);
      expect((await addProject(viewer, { code: 'R45-2' })).status).toBe(403);
      expect((await remove(viewer, `/projects/${project.id}`)).status).toBe(403);
    });

    it('R47 a project of another company is not found', async () => {
      const project = await newProject();
      const other = await createCompany(app);
      const stranger = await registerAt(app, other, [CompanyRole.ACCOUNTANT]);
      const elsewhere = { token: stranger.accessToken, companyId: other.id };

      const replies = [
        await app.api.get(`/projects/${project.id}`, { token: elsewhere.token }),
        await editProject(elsewhere, project.id, { name: 'Khác' }),
        await act(elsewhere, `/projects/${project.id}/close`),
        await remove(elsewhere, `/projects/${project.id}`),
        await addSubItem(elsewhere, project.id),
      ];

      expect(replies.map(({ status }) => status)).toEqual([404, 404, 404, 404, 404]);
      expect(await statusOf(project.id)).toBe(InProgress);
    });

    it('R49 an inactive company only reads', async () => {
      await newProject();
      await app.prisma.company.update({
        where: { id: books.company.id },
        data: { status: ECompanyStatus.Inactive },
      });

      expect((await app.api.get('/projects', { token: kt.token })).status).toBe(200);
      expect((await addProject(kt, { code: 'R49' })).code).toBe(EApiErrorCode.CompanyInactive);
      expect(await app.prisma.project.count()).toBe(1);
    });
  });

  describe('FIN-13 lines (QT-40 b, c, QT-57 b, QT-58 c)', () => {
    it('R39 3d refuses a line naming an internal project', async () => {
      const internal = await newProject({ code: 'DA-2027-02', customerPartnerId: null });

      const reply = await draftNaming(internal.id);

      expect(reply.status).toBe(422);
      expect(issueCodesOf(reply)).toContainEqual([
        EJournalIssueCode.ProjectWithoutCustomer,
        'projectId',
      ]);
    });

    it('R40, H14 a closed project is refused until it is used again', async () => {
      const project = await newProject();
      await act(kt, `/projects/${project.id}/close`);

      expect(issueCodesOf(await draftNaming(project.id))).toContainEqual([
        EJournalIssueCode.LineReferenceInactive,
        'projectId',
      ]);
      await act(kt, `/projects/${project.id}/reopen`);
      expect((await draftNaming(project.id)).status).toBe(201);
    });

    it('R42, H20 a sub item stopped, or whose cost type stopped, is refused', async () => {
      const project = await newProject();
      const stopped = await newSubItem(project.id, { code: 'LT', name: 'Lập trình' });
      const design = await newSubItem(project.id);
      await act(kt, subItemRoute(project.id, stopped.id, '/deactivate'));
      await app.prisma.expenseItem.update({
        where: { id: f.dvNgoai.id },
        data: { status: 'INACTIVE' },
      });

      expect(issueCodesOf(await draftNaming(project.id, stopped.id))).toContainEqual([
        EJournalIssueCode.LineReferenceInactive,
        'projectItemId',
      ]);
      expect(issueCodesOf(await draftNaming(project.id, design.id))).toContainEqual([
        EJournalIssueCode.LineReferenceInactive,
        'projectItemId',
      ]);
      await editSubItem(kt, project.id, design.id, { costTypeId: f.ctPhi.id });
      expect((await draftNaming(project.id, design.id)).status).toBe(201);
    });
  });

  describe('at the same time', () => {
    it('E18 two adds of one code keep one project', async () => {
      const replies = await Promise.all([addProject(kt), addProject(kt, { name: 'Khác' })]);

      expect(replies.map(({ status }) => status).sort()).toEqual([201, 409]);
      expect(replies.map(({ code }) => code)).toContain(EApiErrorCode.ProjectCodeTaken);
      expect(await app.prisma.project.count({ where: { code: 'DA-2027-01' } })).toBe(1);
    });

    it('E19 two adds of names the same once folded keep one sub item', async () => {
      const project = await newProject();

      const replies = await Promise.all([
        addSubItem(kt, project.id, { code: 'KT1', name: 'Kiem thu' }),
        addSubItem(kt, project.id, { code: 'KT2', name: 'Kiểm thử' }),
      ]);

      expect(replies.map(({ status }) => status).sort()).toEqual([201, 409]);
      expect(replies.map(({ code }) => code)).toContain(EApiErrorCode.ProjectSubItemNameTaken);
      expect(await app.prisma.projectSubItem.count()).toBe(1);
    });

    it('E20 no sub item is added after its project is closed', async () => {
      const project = await newProject();

      const [closed, added] = await Promise.all([
        act(kt, `/projects/${project.id}/close`),
        addSubItem(kt, project.id),
      ]);

      expect(closed.status).toBe(200);
      if (added.status !== 201) {
        expect(codeOf(added)).toBe(EApiErrorCode.ProjectClosed);
        return;
      }
      // Both committed: serializable runs the add first, so the sub item was taken while the
      // project was open. The order of the log lines proves nothing, so it is not checked.
      expect(subItemOf(added).status).toBe(ECatalogStatus.Active);
      expect(
        await app.prisma.project.findUniqueOrThrow({
          where: { id: project.id },
          select: { status: true },
        }),
      ).toEqual({ status: Closed });
    });

    it('E21 a project is deleted, or a line names it, never both', async () => {
      const project = await newProject();

      const [removed, drafted] = await Promise.all([
        remove(kt, `/projects/${project.id}`),
        draftNaming(project.id),
      ]);

      if (removed.status === 204) {
        expect(drafted.status).not.toBe(201);
      } else {
        expect(codeOf(removed)).toBe(EApiErrorCode.ProjectInUse);
        expect(drafted.status).toBe(201);
      }
      const lines = await app.prisma.journalEntryLine.count({ where: { projectId: project.id } });
      expect(lines).toBe(removed.status === 204 ? 0 : 1);
    });

    it('E22 a second close, by someone else, changes nothing and logs once', async () => {
      const project = await newProject();
      const other = await sessionWith(CompanyRole.MANAGER, [View, Update, Delete]);

      const replies = await Promise.all([
        act(kt, `/projects/${project.id}/close`),
        act(other, `/projects/${project.id}/close`),
      ]);

      expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
      expect(replies.map(({ code }) => code)).toContain(EApiErrorCode.ProjectStatusChanged);
      expect(
        await app.prisma.auditLog.count({
          where: { objectId: project.id, action: EAuditAction.Update },
        }),
      ).toBe(1);
    });
  });
});
