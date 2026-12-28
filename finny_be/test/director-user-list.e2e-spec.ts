import {
  composePermissionCode,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditRejectionReason,
  ECompanyRole,
  ECompanyStatus,
  EPermissionAction,
  EUserAccountStatus,
  IWorkingCompany,
  USER_LIST_PAGE_SIZE,
} from '@finny/shared';
import { CompanyRole, User, UserStatus } from '@prisma/client';
import { z } from 'zod';
import {
  allow,
  createCompany,
  createUser,
  grantRole,
  IGroup,
  ISession,
  openSession,
  PASSWORD,
  setUpGroup,
} from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { answerOf, PROFILE_ONLY, resign } from './support/resigned';
import {
  pageMetaSchema,
  sessionUserSchema,
  userDetailSchema,
  userListFiltersSchema,
  userListItemSchema,
} from './support/schemas';

const VIEW_USERS = composePermissionCode(EAuditModule.Fin01, EPermissionAction.View);
const NOBODY_ID = '6f0c4b06-6f0e-4b53-9d0c-2f5b7a1f8f11';
const DENIED = [403, EApiErrorCode.PermissionDenied];
const LIST_PATHS = ['/users', '/users/filters'];

const pageSchema = z.strictObject({
  success: z.literal(true),
  data: z.array(userListItemSchema),
  meta: pageMetaSchema,
});

describe('FIN-01 QT-10a f: the list of users for a director without the View cell', () => {
  let app: ITestApp;
  let group: IGroup;
  /** Administrator of Hoàn Long alone. */
  let a1: User;
  /** Administrator of Mindra, locked. */
  let a3: User;
  /** Holds no role anywhere. */
  let roleless: User;
  /** The director of Hoàn Long, a requester at Mindra and working there. */
  let tgd: ISession;

  const read = ({ token }: Pick<ISession, 'token'>, path: string): Promise<IReply> =>
    app.api.get(path, { token });
  const list = async (session: ISession, query = '') =>
    pageSchema.parse((await read(session, `/users${query}`)).body);
  const namesOf = async (session: ISession, query = ''): Promise<string[]> =>
    (await list(session, query)).data.map(({ name }) => name);
  const filtersOf = async (session: ISession) =>
    userListFiltersSchema.parse((await read(session, '/users/filters')).data);
  const readLists = async (session: ISession): Promise<IReply[]> => {
    const replies: IReply[] = [];
    for (const path of LIST_PATHS) {
      replies.push(await read(session, path));
    }
    return replies;
  };
  const rejections = async (): Promise<unknown[]> =>
    (
      await app.prisma.auditLog.findMany({
        where: { action: EAuditAction.Rejected },
        orderBy: { seq: 'asc' },
      })
    ).map(({ after }) => after);
  const refusalOf = (path: string, attempted = VIEW_USERS) => ({
    path: `/api/v1${path}`,
    attempted,
    reason: EAuditRejectionReason.MissingPermission,
  });
  const directorAt = (company: Pick<IWorkingCompany, 'id'>): Promise<ISession> =>
    openSession(app, group.people.ceoHoanLong.email, { companyId: company.id });
  const createAdministrator = async (
    name: string,
    companyId: string,
    status: UserStatus = UserStatus.ACTIVE,
  ): Promise<User> => {
    const user = await createUser(app, { name, status });
    await grantRole(app, user.id, companyId, CompanyRole.COMPANY_ADMIN);
    return user;
  };
  const departmentAtMindra = (name: string) =>
    app.prisma.department.findFirstOrThrow({ where: { companyId: group.mindra.id, name } });

  beforeAll(async () => {
    app = await startApp();
  });

  afterAll(() => app.close());

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    const { hoanLong, mindra, people } = group;
    a1 = await createAdministrator('Đặng Văn Bảo', hoanLong.id);
    a3 = await createAdministrator('Lê Thị Khóa', mindra.id, UserStatus.LOCKED);
    roleless = await createUser(app, { name: 'Người chưa có vai trò' });
    await grantRole(app, people.ceoHoanLong.id, mindra.id, CompanyRole.REQUESTER);
    tgd = await directorAt(mindra);
  });

  describe('what it holds', () => {
    it('H41 lists every administrator of any company by name, and nobody else, leaving no refusal', async () => {
      const page = await list(tgd);

      expect(page.data.map(({ name, status }) => [name, status])).toEqual([
        [a1.name, EUserAccountStatus.Active],
        [a3.name, EUserAccountStatus.Locked],
        ['Quản trị viên', EUserAccountStatus.Active],
      ]);
      expect(page.meta).toEqual({ page: 1, limit: USER_LIST_PAGE_SIZE, total: 3, totalPages: 1 });
      // The two columns of the working company are empty for someone who has nothing there.
      expect(page.data[0]).toMatchObject({ email: a1.email, departmentName: null, roles: [] });
      expect(page.data[1]?.roles.map(({ role }) => role)).toEqual([ECompanyRole.CompanyAdmin]);
      await filtersOf(tgd);
      expect(await rejections()).toEqual([]);
    });

    it('H43 searches and narrows by status among the administrators alone', async () => {
      expect(await namesOf(tgd, '?q=dang%20van')).toEqual([a1.name]);
      expect(await namesOf(tgd, '?q=quantri@')).toEqual(['Quản trị viên']);
      expect(await namesOf(tgd, `?status=${EUserAccountStatus.Locked}`)).toEqual([a3.name]);
      const nothing = await list(tgd, `?q=${encodeURIComponent(group.people.qcHead.name)}`);
      expect(nothing.data).toEqual([]);
      expect(nothing.meta.total).toBe(0);
    });

    it('H44 offers the departments and roles the administrators have at the working company, and narrows by them', async () => {
      const { administrator } = group.people;
      // The administrator of the setup data heads this one, and is a manager and requester there.
      const own = await departmentAtMindra('Bộ phận Phát triển');
      await grantRole(app, administrator.id, group.mindra.id, CompanyRole.REPORT_VIEWER);
      // What an administrator holds or belongs to elsewhere is not of the working company.
      await grantRole(app, a1.id, group.hoanLong.id, CompanyRole.HR);

      const { departments, roles } = await filtersOf(tgd);

      expect(departments).toEqual([{ id: own.id, name: own.name }]);
      expect(roles.map(({ role }) => role).sort()).toEqual(
        [
          ECompanyRole.CompanyAdmin,
          ECompanyRole.Manager,
          ECompanyRole.ReportViewer,
          ECompanyRole.Requester,
        ].sort(),
      );
      expect(await namesOf(tgd, `?departmentId=${own.id}`)).toEqual([administrator.name]);
      expect(await namesOf(tgd, `?role=${ECompanyRole.ReportViewer}`)).toEqual([
        administrator.name,
      ]);
    });

    it.each([
      [USER_LIST_PAGE_SIZE, 1, 0],
      [USER_LIST_PAGE_SIZE + 1, 2, 1],
    ])(
      'E43 pages %i administrators into %i, counting nobody else',
      async (count, totalPages, onSecondPage) => {
        for (let index = 3; index < count; index += 1) {
          await createAdministrator(`Quản trị ${index}`, group.hoanLong.id);
        }
        for (let index = 0; index <= USER_LIST_PAGE_SIZE; index += 1) {
          const user = await createUser(app, { name: `Người dùng ${index}` });
          await grantRole(app, user.id, group.mindra.id, CompanyRole.REQUESTER);
        }

        const [first, second] = [await list(tgd), await list(tgd, '?page=2')];

        expect(first.data).toHaveLength(USER_LIST_PAGE_SIZE);
        expect(first.meta).toMatchObject({ total: count, totalPages });
        expect(second.data).toHaveLength(onSecondPage);
      },
    );

    it('E42 is the same from an inactive working company, and the page of an administrator opens', async () => {
      const closed = await createCompany(app, { status: ECompanyStatus.Inactive });
      await grantRole(app, tgd.userId, closed.id, CompanyRole.REQUESTER);
      const there = await directorAt(closed);

      expect(await namesOf(there)).toEqual([a1.name, a3.name, 'Quản trị viên']);
      expect(await filtersOf(there)).toEqual({ departments: [], roles: [] });
      const detail = userDetailSchema.parse((await read(there, `/users/${a1.id}`)).data);
      expect(detail.actions.canEmergencyLock).toBe(true);
    });
  });

  describe('the View cell, read on every request', () => {
    it('H45 lists and offers everything, as before, at a company where the director holds it', async () => {
      const atHoanLong = await directorAt(group.hoanLong);

      const names = await namesOf(atHoanLong);
      const { departments, roles } = await filtersOf(atHoanLong);

      expect(names).toEqual(
        expect.arrayContaining([
          a1.name,
          a3.name,
          roleless.name,
          group.people.hrHead.name,
          'Tổng giám đốc Hoàn Long',
        ]),
      );
      expect(names).not.toContain(group.people.qcHead.name);
      expect(departments).toHaveLength(
        await app.prisma.department.count({ where: { companyId: group.hoanLong.id } }),
      );
      expect(roles).toHaveLength(9);
    });

    it('E41 widens the list of an open session once it is on, and narrows it once it is off', async () => {
      const narrow = await namesOf(tgd);

      await allow(app, CompanyRole.REQUESTER, [[EAuditModule.Fin01, EPermissionAction.View]]);
      const wide = await namesOf(tgd);
      await app.prisma.rolePermission.deleteMany({
        where: { role: CompanyRole.REQUESTER, permissionCode: VIEW_USERS },
      });

      expect(wide).toEqual(expect.arrayContaining([group.people.qcHead.name, roleless.name]));
      expect(await namesOf(tgd)).toEqual(narrow);
      expect(await rejections()).toEqual([]);
    });
  });

  describe('who is refused', () => {
    it('R34 refuses someone who is no director, one line for each request', async () => {
      const qc = await openSession(app, group.people.qcHead.email);

      const replies = await readLists(qc);

      expect(replies.map(answerOf)).toEqual([DENIED, DENIED]);
      expect(await rejections()).toEqual(LIST_PATHS.map((path) => refusalOf(path)));
    });

    it('R34 answers a malformed request with 400 before asking who may read, and logs no refusal', async () => {
      const qc = await openSession(app, group.people.qcHead.email);

      const replies = [
        await read(qc, `/users?limit=${USER_LIST_PAGE_SIZE + 1}`),
        await read(qc, '/users?status=GONE'),
        // The same as the user page, whose service asks as well.
        await read(qc, '/users/not-an-id'),
      ];

      expect(replies.map(({ status, data }) => [status, data])).toEqual(
        replies.map(() => [400, undefined]),
      );
      expect(await rejections()).toEqual([]);
    });

    it('R35 refuses a session left open once the director role is gone, and a new one', async () => {
      expect((await read(tgd, '/users')).status).toBe(200);
      await app.prisma.userCompanyRole.deleteMany({
        where: { userId: tgd.userId, role: CompanyRole.CEO },
      });

      const replies = [
        ...(await readLists(tgd)),
        ...(await readLists(await directorAt(group.mindra))),
      ];

      expect(replies.map(answerOf)).toEqual([DENIED, DENIED, DENIED, DENIED]);
      expect(await rejections()).toHaveLength(4);
      const me = sessionUserSchema.parse((await read(tgd, '/auth/me')).data);
      expect(me.isActiveDirector).toBe(false);
    });

    it('R36 refuses a director who resigned everywhere, by the guard, and logs it', async () => {
      await resign(app, tgd.userId);

      const replies = await readLists(tgd);

      expect(replies.map(answerOf)).toEqual([PROFILE_ONLY, PROFILE_ONLY]);
      expect(await rejections()).toEqual(LIST_PATHS.map((path) => refusalOf(path)));
      const me = sessionUserSchema.parse((await read(tgd, '/auth/me')).data);
      expect(me).toMatchObject({ hasResigned: true, isActiveDirector: false });
    });

    it('R36 refuses a director whose account another one locked in an emergency', async () => {
      // Only an administrator is locked that way, so this director is one as well.
      await grantRole(app, tgd.userId, group.mindra.id, CompanyRole.COMPANY_ADMIN);
      const other = await openSession(app, group.people.directorMindra.email);
      const locked = await app.api.post(`/users/${tgd.userId}/emergency-lock`, {
        ...other,
        confirmPassword: PASSWORD,
      });
      expect(locked.status).toBe(200);

      expect((await readLists(tgd)).map(({ status }) => status)).toEqual([401, 401]);
    });

    it('R37 refuses a session without a working company', async () => {
      await app.prisma.session.updateMany({
        where: { userId: tgd.userId },
        data: { activeCompanyId: null },
      });

      expect((await readLists(tgd)).map(answerOf)).toEqual([DENIED, DENIED]);
      expect(await rejections()).toEqual(LIST_PATHS.map((path) => refusalOf(path)));
    });
  });

  it('H46 answers every read the page of an administrator sends for such a director, logging no refusal', async () => {
    const paths = [
      `/users/${a1.id}`,
      '/auth/me',
      '/auth/companies',
      '/auth/session',
      '/approvals/access',
      '/me/approver-status',
      '/partner-code-changes/waiting-for-me',
      '/payroll-requests/pending-for-me',
    ];

    const statuses: [string, number][] = [];
    for (const path of paths) {
      statuses.push([path, (await read(tgd, path)).status]);
    }

    expect(statuses).toEqual(paths.map((path) => [path, path === '/auth/session' ? 204 : 200]));
    expect(await rejections()).toEqual([]);
  });

  describe('what it does not open', () => {
    it('R38 refuses every other screen and every change, and logs each', async () => {
      const { qcHead } = group.people;
      const before = await app.prisma.user.findUniqueOrThrow({ where: { id: a1.id } });
      const reads = [
        `/users/${a1.id}/history`,
        `/users/${a1.id}/company-roles`,
        `/users/${qcHead.id}`,
        `/users/${roleless.id}`,
        `/users/${NOBODY_ID}`,
        '/companies',
        '/roles',
        '/access-review',
        '/access-review/sessions',
        '/access-review/login-attempts',
      ];
      const replies: IReply[] = [];
      for (const path of reads) {
        replies.push(await read(tgd, path));
      }
      const write = { ...tgd, confirmPassword: PASSWORD };
      replies.push(
        await app.api.post('/users', {
          ...write,
          body: { email: 'moi@example.vn', name: 'Người mới', phone: null },
        }),
        await app.api.patch(`/users/${a1.id}`, {
          ...write,
          body: {
            email: a1.email,
            name: 'Khác',
            phone: null,
            defaultCompanyId: null,
            updatedAt: before.updatedAt.toISOString(),
          },
        }),
        await app.api.post(`/users/${a1.id}/temporary-password`, write),
        await app.api.post(`/users/${a1.id}/lock`, write),
        await app.api.post(`/users/${a3.id}/unlock`, write),
        await app.api.delete(`/users/${a1.id}/temporary-lock`, write),
      );

      expect(replies.map(answerOf)).toEqual(replies.map(() => DENIED));
      expect(await rejections()).toHaveLength(replies.length);
      expect(await app.prisma.user.findUniqueOrThrow({ where: { id: a1.id } })).toEqual(before);
      expect(await app.prisma.user.count({ where: { email: 'moi@example.vn' } })).toBe(0);
    });

    it('R39 answers alike for an account that is no administrator and for none at all', async () => {
      const { qcHead } = group.people;
      const qcDepartment = await departmentAtMindra('Bộ phận QC');
      const queries = [
        '?q=nobody@example.vn',
        `?q=${qcHead.email}`,
        `?q=${roleless.email}`,
        `?departmentId=${qcDepartment.id}`,
        `?departmentId=${NOBODY_ID}`,
        // Held at Mindra by the head of HR, and by no administrator.
        `?role=${ECompanyRole.Hr}`,
      ];

      const answers: unknown[] = [];
      for (const query of queries) {
        const { data, meta } = await list(tgd, query);
        answers.push([data, meta.total, meta.totalPages]);
      }

      expect(answers).toEqual(queries.map(() => [[], 0, 0]));
    });
  });

  it('E46 tells the session who is an active director, whatever company it works in', async () => {
    const meOf = async (session: ISession) =>
      sessionUserSchema.parse((await read(session, '/auth/me')).data);

    expect(await meOf(tgd)).toMatchObject({ isActiveDirector: true });
    expect((await meOf(tgd)).permissions).not.toContain(VIEW_USERS);
    expect(await meOf(await directorAt(group.hoanLong))).toMatchObject({ isActiveDirector: true });
    expect(await meOf(await openSession(app, group.people.qcHead.email))).toMatchObject({
      isActiveDirector: false,
    });
  });
});
