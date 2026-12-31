import { randomUUID } from 'node:crypto';
import {
  ADMIN_LIST_PAGE_SIZE,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyRole,
  EPermissionAction,
  ERecordHistoryChange,
  ERecordHistoryField,
} from '@finny/shared';
import { AuditSource, CompanyRole, Prisma, User } from '@prisma/client';
import { z } from 'zod';
import { addDays, calendarDateOf } from '../src/common/rules/calendar';
import { ResignationJobService } from '../src/modules/scheduler/resignation-job.service';
import {
  allow,
  createEmployee,
  createUser,
  grantRole,
  IGroup,
  ISession,
  openSession,
  PASSWORD,
  setUpGroup,
  SETUP_SAMPLE,
  signIn,
} from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { parseHistoryRows } from './support/history';
import { temporaryPasswordIssueSchema, userDetailSchema } from './support/schemas';
import { TEMP_PASSWORD_TEXT } from './support/temporary-password-mail';

const MAX_ATTEMPTS = Number(process.env.LOGIN_MAX_ATTEMPTS);
const ADMIN_IP = '203.0.113.80';
const USER_IP = '203.0.113.81';
const ADMIN_NAME = SETUP_SAMPLE.people.administrator.fullName;

describe('FIN-01 UC 4.5 step 7: the change history of a user', () => {
  let app: ITestApp;
  let group: IGroup;
  let admin: User;
  let qc: User;
  /** The administrator, working in Mindra: views FIN-01 at both companies. */
  let qt: ISession;
  /** The director of Mindra: views FIN-01 there only. */
  let xb: ISession;

  const read = (session: ISession, id: string, query = ''): Promise<IReply> =>
    app.api.get(`/users/${id}/history${query}`, { token: session.token });
  const historyOf = async (session: ISession, id: string, query = '') =>
    parseHistoryRows((await read(session, id, query)).body);
  /** The rows without their id and moment, newest first. */
  const rowsOf = async (session: ISession, id: string, query = '') =>
    (await historyOf(session, id, query)).data.map(
      ({ change, field, before, after, companyName, actorName }) => [
        change,
        field,
        before,
        after,
        companyName,
        actorName,
      ],
    );
  const totalOf = async (session: ISession, id: string): Promise<number> =>
    (await historyOf(session, id)).meta.total;

  const formOf = async (id: string, changes: object = {}) => {
    const reply = await app.api.get(`/users/${id}`, { token: qt.token });
    const { email, name, phone, defaultCompanyId, updatedAt } = userDetailSchema.parse(reply.data);
    return { email, name, phone, defaultCompanyId, updatedAt, ...changes };
  };
  const succeed = async (request: Promise<IReply>): Promise<IReply> => {
    const reply = await request;
    if (reply.status >= 300) {
      throw new Error(`answered ${reply.status}: ${JSON.stringify(reply.body)}`);
    }
    return reply;
  };
  const edit = async (id: string, changes: object): Promise<IReply> =>
    succeed(
      app.api.patch(`/users/${id}`, {
        ...qt,
        body: await formOf(id, changes),
        confirmPassword: PASSWORD,
        ip: ADMIN_IP,
      }),
    );
  const act = (session: ISession, id: string, action: string): Promise<IReply> =>
    succeed(
      app.api.post(`/users/${id}/${action}`, {
        ...session,
        confirmPassword: PASSWORD,
        ip: ADMIN_IP,
      }),
    );
  const assign = (id: string, companyId: string, roles: ECompanyRole[]): Promise<IReply> =>
    succeed(
      app.api.post(`/users/${id}/company-roles/${companyId}`, {
        ...qt,
        body: { roles, isDualRoleConfirmed: true },
        confirmPassword: PASSWORD,
      }),
    );
  const failLogins = async (user: User): Promise<void> => {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      await signIn(app, user.email, { ip: USER_IP, password: 'Wrong-passw0rd' });
    }
  };

  let writtenSeq = 1_000_000;
  /** A line about an account at a given moment: only the log itself knows when it was written. */
  const writeLine = (
    userId: string,
    occurredAt: string,
    line: Partial<Prisma.AuditLogUncheckedCreateInput> = {},
  ) => {
    writtenSeq += 1;
    return app.prisma.auditLog.create({
      data: {
        seq: writtenSeq,
        occurredAt: new Date(occurredAt),
        action: EAuditAction.Update,
        module: EAuditModule.Fin01,
        objectType: EAuditObjectType.User,
        objectId: userId,
        actorId: admin.id,
        source: AuditSource.USER,
        hash: 'x'.repeat(64),
        before: { phone: null },
        after: { phone: String(writtenSeq) },
        ...line,
      },
    });
  };

  beforeAll(async () => {
    app = await startApp();
  });

  afterAll(() => app.close());

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    admin = group.people.administrator;
    qc = group.people.qcHead;
    qt = await openSession(app, admin.email, { ip: ADMIN_IP });
    xb = await openSession(app, group.people.directorMindra.email, { ip: ADMIN_IP });
  });

  describe('what each line shows', () => {
    it('H33, H34, H36, E24: the creation at the bottom, then every edit, lock and unlock, newest first', async () => {
      await edit(qc.id, {
        name: 'Trưởng phòng QC',
        phone: '0912 000 111',
        defaultCompanyId: group.mindra.id,
      });
      await act(qt, qc.id, 'lock');
      await act(qt, qc.id, 'unlock');

      const { data, meta, milestones } = await historyOf(qt, qc.id);

      expect(await rowsOf(qt, qc.id)).toEqual([
        [ERecordHistoryChange.Unlocked, null, null, null, null, ADMIN_NAME],
        [ERecordHistoryChange.Locked, null, null, null, null, ADMIN_NAME],
        [
          ERecordHistoryChange.Updated,
          ERecordHistoryField.Name,
          qc.name,
          'Trưởng phòng QC',
          null,
          ADMIN_NAME,
        ],
        [
          ERecordHistoryChange.Updated,
          ERecordHistoryField.Phone,
          null,
          '0912 000 111',
          null,
          ADMIN_NAME,
        ],
        [
          ERecordHistoryChange.Updated,
          ERecordHistoryField.DefaultCompany,
          null,
          'Mindra',
          null,
          ADMIN_NAME,
        ],
        [ERecordHistoryChange.RoleAssigned, null, null, 'Người lập phiếu', 'Mindra', null],
        [ERecordHistoryChange.RoleAssigned, null, null, 'Quản lý', 'Mindra', null],
        [ERecordHistoryChange.Created, null, null, `${qc.name} · ${qc.email}`, null, null],
      ]);
      // FIN-21 US-04 H04: one save is one milestone, whatever the number of fields it changed.
      expect(meta).toMatchObject({ page: 1, limit: ADMIN_LIST_PAGE_SIZE, total: 6 });
      expect(milestones.map(({ changes }) => changes.length)).toEqual([1, 1, 3, 1, 1, 1]);
      expect(new Set(data.slice(2, 5).map(({ id }) => id.split('-')[0])).size).toBe(1);
      // US-04 H07: the comparison of the save holds the fields its line stores, the changed marked.
      expect(
        milestones[2]?.comparison
          ?.filter(({ isChanged }) => isChanged)
          .map(({ field, after }) => [field, after]),
      ).toEqual([
        [ERecordHistoryField.Name, 'Trưởng phòng QC'],
        [ERecordHistoryField.Phone, '0912 000 111'],
        [ERecordHistoryField.DefaultCompany, 'Mindra'],
      ]);
      // US-04 E09: a lock holds no value, so nothing to compare.
      expect(milestones[0]?.comparison).toBeNull();
      expect(milestones.every(({ isValueHidden }) => !isValueHidden)).toBe(true);
    });

    it('H34: what the person changed in their own profile names them', async () => {
      const own = await openSession(app, qc.email, { ip: USER_IP });
      await succeed(
        app.api.patch('/me/profile', {
          ...own,
          body: { phone: '0987 000 222', defaultCompanyId: null },
        }),
      );

      expect((await rowsOf(qt, qc.id))[0]).toEqual([
        ERecordHistoryChange.Updated,
        ERecordHistoryField.Phone,
        null,
        '0987 000 222',
        null,
        qc.name,
      ]);
    });

    it('H35: a new email is one row, the temporary password issued with it is none', async () => {
      await app.prisma.user.update({
        where: { id: qc.id },
        data: { mustChangePassword: true, tempPasswordUntil: new Date(Date.now() + 3_600_000) },
      });
      const before = await totalOf(qt, qc.id);
      await edit(qc.id, { email: 'qc.moi@mindra.vn' });

      expect((await rowsOf(qt, qc.id))[0]).toEqual([
        ERecordHistoryChange.Updated,
        ERecordHistoryField.Email,
        qc.email,
        'qc.moi@mindra.vn',
        null,
        ADMIN_NAME,
      ]);
      expect(await totalOf(qt, qc.id)).toBe(before + 1);
    });

    it('H37: an emergency lock is told apart from a lock', async () => {
      await act(xb, admin.id, 'emergency-lock');

      expect((await rowsOf(xb, admin.id))[0]).toEqual([
        ERecordHistoryChange.EmergencyLocked,
        null,
        null,
        null,
        null,
        group.people.directorMindra.name,
      ]);
    });

    it('H38: each role assigned or removed is a row with its company', async () => {
      await assign(qc.id, group.mindra.id, [ECompanyRole.ReportViewer, ECompanyRole.Hr]);
      await succeed(
        app.api.delete(`/users/${qc.id}/company-roles/${group.mindra.id}/${ECompanyRole.Hr}`, {
          ...qt,
          confirmPassword: PASSWORD,
        }),
      );

      const rows = await rowsOf(qt, qc.id);

      expect(rows[0]).toEqual([
        ERecordHistoryChange.RoleRemoved,
        null,
        'Nhân sự',
        null,
        'Mindra',
        ADMIN_NAME,
      ]);
      expect(rows.slice(1, 3)).toEqual(
        expect.arrayContaining([
          [ERecordHistoryChange.RoleAssigned, null, null, 'Xem báo cáo', 'Mindra', ADMIN_NAME],
          [ERecordHistoryChange.RoleAssigned, null, null, 'Nhân sự', 'Mindra', ADMIN_NAME],
        ]),
      );
    });

    describe('what the job of 00:00 did on a resignation is by nobody (QT-43)', () => {
      const resignYesterday = async (): Promise<void> => {
        const yesterday = addDays(calendarDateOf(new Date()), -1);
        await app.prisma.employee.updateMany({
          where: { userId: qc.id, companyId: group.mindra.id },
          data: { resignationDate: new Date(`${yesterday}T00:00:00.000Z`) },
        });
        await app.get(ResignationJobService).run(new Date());
      };

      it('E23: the only record: the account is locked and keeps its roles (QT-43.2)', async () => {
        await resignYesterday();

        const rows = await rowsOf(qt, qc.id);

        expect(rows[0]).toEqual([ERecordHistoryChange.Locked, null, null, null, null, null]);
        expect(rows.some(([change]) => change === ERecordHistoryChange.RoleRemoved)).toBe(false);
      });

      it('E38: another record still working: the roles at the company left are removed', async () => {
        await createEmployee(app, qc.id, group.hoanLong.id);
        await resignYesterday();

        const rows = (await rowsOf(qt, qc.id)).slice(0, 2);

        expect(rows).toHaveLength(2);
        expect(rows).toEqual(
          expect.arrayContaining([
            [ERecordHistoryChange.RoleRemoved, null, 'Quản lý', null, 'Mindra', null],
            [ERecordHistoryChange.RoleRemoved, null, 'Người lập phiếu', null, 'Mindra', null],
          ]),
        );
      });
    });

    it('E24: whoever adds a company is seen taking its administrator role', async () => {
      await succeed(
        app.api.post('/companies', {
          ...qt,
          body: {
            code: 'X01',
            name: 'Công ty X',
            shortName: 'X',
            taxCode: null,
            address: null,
            parentId: group.hoanLong.id,
            ownershipRatio: '92.00',
            legalRepresentativeId: null,
            isDualRoleAllowed: false,
          },
        }),
      );

      expect((await rowsOf(qt, admin.id))[0]).toEqual([
        ERecordHistoryChange.RoleAssigned,
        null,
        null,
        'Quản trị',
        'X',
        ADMIN_NAME,
      ]);
    });

    it('E26, E32: a temporary lock, a login, ended sessions, a refusal and an unchanged save are no change', async () => {
      const before = await totalOf(qt, qc.id);
      await failLogins(qc);
      await openSession(app, qc.email, { ip: '203.0.113.90' });
      await succeed(app.api.post(`/users/${qc.id}/sessions/end`, { ...qt, body: {} }));
      await edit(qc.id, {});
      const adminBefore = await totalOf(xb, admin.id);
      const refused = await app.api.post(`/users/${group.people.directorMindra.id}/lock`, {
        ...qt,
        ip: ADMIN_IP,
      });

      expect(refused.code).toBe(EApiErrorCode.LastHolder);
      expect(await totalOf(qt, qc.id)).toBe(before);
      expect(await totalOf(xb, admin.id)).toBe(adminBefore);
      expect((await rowsOf(qt, group.people.directorMindra.id)).map(([change]) => change)).toEqual([
        ERecordHistoryChange.RoleAssigned,
        ERecordHistoryChange.Created,
      ]);
    });

    it('R31: no password, temporary password or its end, IP address, device or trace id is answered', async () => {
      app.outbox.length = 0;
      const created = await succeed(
        app.api.post('/users', {
          ...qt,
          ip: ADMIN_IP,
          body: { email: 'nguoi.moi@mindra.vn', name: 'Người mới', phone: null },
        }),
      );
      const { id } = z.object({ id: z.string() }).parse(created.data);
      const user = await app.prisma.user.findUniqueOrThrow({ where: { id } });
      const { validUntil } = temporaryPasswordIssueSchema.parse(
        (await act(qt, id, 'temporary-password')).data,
      );
      await failLogins(user);
      await succeed(app.api.delete(`/users/${id}/temporary-lock`, { ...qt, ip: ADMIN_IP }));
      await act(qt, id, 'lock');
      await act(qt, id, 'unlock');

      const text = JSON.stringify((await read(qt, id)).body);

      const password = TEMP_PASSWORD_TEXT.exec(
        app.outbox.find(({ to }) => to === user.email)?.text ?? '',
      );
      expect(password).not.toBeNull();
      [
        validUntil,
        USER_IP,
        ADMIN_IP,
        'argon2',
        'tempPassword',
        'temporaryLocks',
        'traceId',
      ].forEach((secret) => expect(text).not.toContain(secret));
      expect(await rowsOf(qt, id)).toEqual([
        // One row each: neither the unlock nor the lock tells its temporary password apart (H36).
        [ERecordHistoryChange.Unlocked, null, null, null, null, ADMIN_NAME],
        [ERecordHistoryChange.Locked, null, null, null, null, ADMIN_NAME],
        [ERecordHistoryChange.TemporaryLockRemoved, null, null, null, null, ADMIN_NAME],
        [ERecordHistoryChange.TemporaryPasswordIssued, null, null, null, null, ADMIN_NAME],
        [
          ERecordHistoryChange.Created,
          null,
          null,
          'Người mới · nguoi.moi@mindra.vn',
          null,
          ADMIN_NAME,
        ],
      ]);
    });

    it('E25: a password the owner changed is a row of theirs, without a value', async () => {
      const own = await openSession(app, qc.email, { ip: USER_IP });
      await succeed(
        app.api.post('/auth/change-password', {
          token: own.token,
          body: { currentPassword: PASSWORD, newPassword: 'M0t-mat-khau-khac!' },
          ip: USER_IP,
        }),
      );

      expect((await rowsOf(qt, qc.id))[0]).toEqual([
        ERecordHistoryChange.PasswordChanged,
        null,
        null,
        null,
        null,
        qc.name,
      ]);
    });
  });

  describe('names as they are now', () => {
    it('E29, E37: a renamed role shows its new name with the original one, a company its new short name', async () => {
      await assign(qc.id, group.mindra.id, [ECompanyRole.Hr]);
      await edit(qc.id, { defaultCompanyId: group.mindra.id });
      await succeed(
        app.api.patch(`/roles/${ECompanyRole.Hr}`, {
          ...qt,
          body: { name: 'Hành chính nhân sự', description: null },
        }),
      );
      await app.prisma.company.update({
        where: { id: group.mindra.id },
        data: { shortName: 'MDR mới' },
      });

      const rows = await rowsOf(qt, qc.id);

      expect(rows[0]?.slice(0, 5)).toEqual([
        ERecordHistoryChange.Updated,
        ERecordHistoryField.DefaultCompany,
        null,
        'MDR mới',
        null,
      ]);
      expect(rows[1]?.slice(0, 5)).toEqual([
        ERecordHistoryChange.RoleAssigned,
        null,
        null,
        'Hành chính nhân sự (Nhân sự)',
        'MDR mới',
      ]);
      // A role that kept its name has nothing in brackets.
      expect(rows[2]?.[3]).toBe('Người lập phiếu');
    });
  });

  describe('the days and the pages', () => {
    it('H39, E30: keeps the days asked for, both included, counted in Vietnam time', async () => {
      const person = await createUser(app);
      await grantRole(app, person.id, group.mindra.id, CompanyRole.REQUESTER);
      const [lateOnFifth, midnightOfSixth, onSeventh] = [
        await writeLine(person.id, '2027-01-05T16:59:00.000Z'),
        await writeLine(person.id, '2027-01-05T17:00:00.000Z'),
        await writeLine(person.id, '2027-01-07T03:00:00.000Z'),
      ].map(({ occurredAt }) => occurredAt.toISOString());
      const momentsOf = async (query: string) =>
        (await historyOf(qt, person.id, query)).data.map(({ occurredAt }) => occurredAt);

      expect(await momentsOf('?from=2027-01-05&to=2027-01-05')).toEqual([lateOnFifth]);
      expect(await momentsOf('?from=2027-01-06&to=2027-01-07')).toEqual([
        onSeventh,
        midnightOfSixth,
      ]);
      expect(await momentsOf('?from=2027-01-07')).toEqual([onSeventh]);
      expect(await momentsOf('?to=2027-01-06')).toEqual([midnightOfSixth, lateOnFifth]);
      expect(await momentsOf('')).toHaveLength(3);
      expect((await historyOf(qt, person.id, '?to=2027-01-06')).meta.total).toBe(2);
    });

    it.each([
      [20, [20]],
      [21, [20, 1]],
      [41, [20, 20, 1]],
    ])('E39: %i changes come 20 at a time, newest first', async (count, sizes) => {
      const person = await createUser(app);
      await grantRole(app, person.id, group.mindra.id, CompanyRole.REQUESTER);
      const written: string[] = [];
      for (let index = 0; index < count; index += 1) {
        written.unshift(String((await writeLine(person.id, '2027-01-05T02:00:00.000Z')).seq));
      }

      const first = await historyOf(qt, person.id, '?limit=20');
      const pages = [first];
      while (pages.length < first.meta.totalPages) {
        const query = `?limit=20&page=${pages.length + 1}&upTo=${first.data[0]?.id ?? ''}`;
        pages.push(await historyOf(qt, person.id, query));
      }

      expect(pages.map(({ data }) => data.length)).toEqual(sizes);
      expect(pages.flatMap(({ data }) => data).map(({ after }) => after)).toEqual(written);
      expect(pages.every(({ meta }) => meta.total === count)).toBe(true);
    });

    it('E40: a change written between two pages is neither repeated nor makes one skipped', async () => {
      const person = await createUser(app);
      await grantRole(app, person.id, group.mindra.id, CompanyRole.REQUESTER);
      for (let index = 0; index < 21; index += 1) {
        await writeLine(person.id, '2027-01-05T02:00:00.000Z');
      }
      const first = await historyOf(qt, person.id, '?limit=20');

      await writeLine(person.id, '2027-01-05T03:00:00.000Z');
      const second = await historyOf(
        qt,
        person.id,
        `?limit=20&page=2&upTo=${first.data[0]?.id ?? ''}`,
      );

      const ids = [...first.data, ...second.data].map(({ id }) => id);
      expect(new Set(ids).size).toBe(21);
      expect(second.meta).toMatchObject({ total: 21, totalPages: 2 });
      // Opened again, the history has it.
      expect((await historyOf(qt, person.id, '?limit=20')).meta.total).toBe(22);
    });

    it('counts every row and cuts the pages by 50 when no size is asked for', async () => {
      const person = await createUser(app);
      await grantRole(app, person.id, group.mindra.id, CompanyRole.REQUESTER);
      const [oldest] = [await writeLine(person.id, '2027-01-05T01:00:00.000Z')];
      for (let count = 1; count < ADMIN_LIST_PAGE_SIZE + 1; count += 1) {
        await writeLine(person.id, '2027-01-05T02:00:00.000Z');
      }

      const first = await historyOf(qt, person.id);
      const second = await historyOf(qt, person.id, '?page=2');

      expect(first.data).toHaveLength(ADMIN_LIST_PAGE_SIZE);
      expect(first.meta).toMatchObject({ total: ADMIN_LIST_PAGE_SIZE + 1, totalPages: 2 });
      expect(second.data.map(({ occurredAt }) => occurredAt)).toEqual([
        oldest?.occurredAt.toISOString(),
      ]);
    });
  });

  describe('who sees what (QT-34 e, QT-10a f, L-001)', () => {
    it('E27: a role at a company the viewer has no View cell at is neither shown nor counted', async () => {
      await assign(qc.id, group.hoanLong.id, [ECompanyRole.Requester]);
      await edit(qc.id, { name: 'QC mới' });

      const [seenByAdmin, seenByDirector] = [
        await historyOf(qt, qc.id),
        await historyOf(xb, qc.id),
      ];

      const companiesOf = ({ data }: typeof seenByAdmin) =>
        new Set(data.flatMap(({ companyName }) => companyName ?? []));
      expect(companiesOf(seenByAdmin)).toEqual(new Set(['Mindra', 'Hoàn Long']));
      expect(companiesOf(seenByDirector)).toEqual(new Set(['Mindra']));
      expect(seenByDirector.meta.total).toBe(seenByAdmin.meta.total - 1);
      expect(seenByDirector.data[0]?.field).toBe(ERecordHistoryField.Name);
    });

    it('E28: an active director opens the history of an administrator elsewhere, without the roles there', async () => {
      const other = z.object({ id: z.string() }).parse(
        (
          await succeed(
            app.api.post('/users', {
              ...qt,
              body: { email: 'quantri2@mindra.vn', name: 'Quản trị hai', phone: null },
            }),
          )
        ).data,
      );
      await assign(other.id, group.mindra.id, [ECompanyRole.CompanyAdmin]);
      const tgd = await openSession(app, group.people.ceoHoanLong.email, { ip: ADMIN_IP });

      // The first role also fills in the default company (QT-08 c), which the page itself shows.
      expect((await rowsOf(tgd, other.id)).map(([change, field]) => [change, field])).toEqual([
        [ERecordHistoryChange.Updated, ERecordHistoryField.DefaultCompany],
        [ERecordHistoryChange.Created, null],
      ]);
    });

    it('R23: without the View cell of FIN-01 nothing is answered, and the refusal is logged', async () => {
      const requester = await openSession(app, qc.email, { ip: USER_IP });

      const reply = await read(requester, qc.id);

      expect(reply.status).toBe(403);
      expect(reply.code).toBe(EApiErrorCode.PermissionDenied);
      expect(
        await app.prisma.auditLog.count({
          where: { action: EAuditAction.Rejected, actorId: qc.id },
        }),
      ).toBe(1);
    });

    it('R24: a director without the cell at the working company opens the page, not the history', async () => {
      const ceo = group.people.ceoHoanLong;
      await grantRole(app, ceo.id, group.mindra.id, CompanyRole.REQUESTER);
      const atMindra = await openSession(app, ceo.email, {
        ip: ADMIN_IP,
        companyId: group.mindra.id,
      });

      expect((await app.api.get(`/users/${admin.id}`, { token: atMindra.token })).status).toBe(200);
      expect((await read(atMindra, admin.id)).status).toBe(403);
    });

    it('R25, R27: an account out of reach is not found, as its page; so is an unknown id', async () => {
      const elsewhere = group.people.ceoHoanLong.id;

      expect((await app.api.get(`/users/${elsewhere}`, { token: xb.token })).status).toBe(404);
      expect((await read(xb, elsewhere)).status).toBe(404);
      expect((await read(qt, randomUUID())).status).toBe(404);
      expect((await read(qt, 'abc')).status).toBe(400);
    });

    it('R26: the cell is read again on every request, in a session already open and in a new one', async () => {
      await allow(app, CompanyRole.ACCOUNTANT, [[EAuditModule.Fin01, EPermissionAction.View]]);
      const chief = group.people.chiefAccountant;
      const open = await openSession(app, chief.email, {
        ip: USER_IP,
        companyId: group.mindra.id,
      });
      expect((await read(open, qc.id)).status).toBe(200);

      await succeed(
        app.api.put(`/roles/${ECompanyRole.Accountant}/matrix`, {
          ...qt,
          confirmPassword: PASSWORD,
          body: {
            version: 0,
            changes: [{ module: EAuditModule.Fin01, action: EPermissionAction.View, isOn: false }],
          },
        }),
      );

      expect((await read(open, qc.id, '?from=2027-01-01')).status).toBe(403);
      const fresh = await openSession(app, chief.email, {
        ip: USER_IP,
        companyId: group.mindra.id,
      });
      expect((await read(fresh, qc.id)).status).toBe(403);
    });

    it.each(['?from=05/01/2027', '?to=2027-02-30', '?limit=51', '?page=0', '?upTo=abc'])(
      'R28: refuses %s',
      async (query) => {
        const reply = await read(qt, qc.id, query);

        expect(reply.status).toBe(400);
        expect(reply.data).toBeUndefined();
      },
    );
  });
});
