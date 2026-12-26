import { EApiErrorCode, EAuditAction, EAuditObjectType, EDepartmentStatus } from '@finny/shared';
import { OutboxStatus, User } from '@prisma/client';
import { IGroup, ISession, openSession, setUpGroup, waitFor } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { departmentSchema, departmentTreeSchema, fieldsRejectedSchema } from './support/schemas';

const CONTROL_SUBJECT = 'Finny: thông báo kiểm soát';
const TIME = String.raw`\d{2}:\d{2} \d{2}\/\d{2}\/\d{4}`;
const TAIL = `lúc ${TIME}\\. Hãy xem lại nếu việc này không theo chỉ đạo$`;

/**
 * TASK-1353, FIN-01 UC 4.7 steps 3, 4 and 3f (QT-17 h): the mark "Là Bộ phận Nhân sự". One
 * department a company at most, even when two saves meet; setting it or taking it off is reported
 * at once to the director of the company.
 */
describe('FIN-01 UC 4.7: the mark "Là Bộ phận Nhân sự" (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let director: User;
  /** Trưởng bộ phận nhân sự, holding the HR role, working in Mindra. */
  let ns: ISession;

  const settled = (): Promise<void> =>
    waitFor(
      async () =>
        (await app.prisma.notificationOutbox.count({ where: { status: OutboxStatus.PENDING } })) ===
        0,
    );
  const controlMailsTo = async (user: User): Promise<string[]> => {
    await settled();
    return app.outbox
      .filter(({ subject, to }) => subject === CONTROL_SUBJECT && to === user.email)
      .map(({ text }) => text);
  };
  const create = (session: ISession, body: object): Promise<IReply> =>
    app.api.post('/departments', { ...session, body });
  const edit = (session: ISession, id: string, body: object): Promise<IReply> =>
    app.api.patch(`/departments/${id}`, { ...session, body });
  const newDepartment = (changes: object = {}) => ({
    code: 'NS',
    name: 'Phòng Nhân sự',
    parentId: null,
    headEmployeeId: null,
    ...changes,
  });
  const treeOf = async (session: ISession) =>
    departmentTreeSchema.parse((await app.api.get('/departments', { token: session.token })).data);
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
  const departmentOf = (companyId: string, code: string) =>
    app.prisma.department.findUniqueOrThrow({ where: { companyId_code: { companyId, code } } });
  const employeeIdOf = async (companyId: string, user: User): Promise<string> =>
    (
      await app.prisma.employee.findUniqueOrThrow({
        where: { companyId_userId: { companyId, userId: user.id } },
      })
    ).id;
  const markedIn = async (companyId: string): Promise<string[]> =>
    (
      await app.prisma.department.findMany({
        where: { companyId, isHrDepartment: true },
        orderBy: { code: 'asc' },
      })
    ).map(({ code }) => code);

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    director = group.people.directorMindra;
    ns = await openSession(app, group.people.hrHead.email, { companyId: group.mindra.id });
  });

  afterEach(() => settled());

  afterAll(() => app.close());

  it('H73 sets up Hoàn Long with its HR department marked, and Mindra with none (QT-47.2 a)', async () => {
    expect(await markedIn(group.hoanLong.id)).toEqual(['NS']);
    expect(await markedIn(group.mindra.id)).toEqual([]);
  });

  it('H70 marks a new department, shows the mark in the tree, logs it and tells the director who its head is', async () => {
    const headEmployeeId = await employeeIdOf(group.mindra.id, group.people.strategyHead);

    const reply = await create(ns, newDepartment({ headEmployeeId, isHrDepartment: true }));

    expect(reply.status).toBe(201);
    const { id } = departmentSchema.parse(reply.data);
    expect((await treeOf(ns)).rows.find((row) => row.id === id)).toMatchObject({
      isHrDepartment: true,
    });
    const line = await app.prisma.auditLog.findFirstOrThrow({
      where: { objectType: EAuditObjectType.Department, objectId: id },
    });
    expect(line).toMatchObject({ action: EAuditAction.Create, after: { isHrDepartment: true } });
    expect(await controlMailsTo(director)).toContainEqual(
      expect.stringMatching(
        new RegExp(
          `^Trưởng bộ phận nhân sự vừa đặt dấu Bộ phận Nhân sự cho phòng ban Phòng Nhân sự tại Mindra, trưởng phòng hiện tại là Trưởng bộ phận chiến lược, ${TAIL}`,
        ),
      ),
    );
    expect(await controlMailsTo(group.people.strategyHead)).toEqual([]);
  });

  it('H71 tells the director when the mark is taken off, and when it goes on a department without a head', async () => {
    const { id: qcId } = await departmentOf(group.mindra.id, 'QC');
    const { id: boardId } = await departmentOf(group.mindra.id, 'BGD');
    await edit(ns, qcId, await formOf(ns, qcId, { isHrDepartment: true }));
    await settled();
    app.outbox.length = 0;

    const off = await edit(ns, qcId, await formOf(ns, qcId, { isHrDepartment: false }));
    const on = await edit(ns, boardId, await formOf(ns, boardId, { isHrDepartment: true }));

    expect([off.status, on.status]).toEqual([200, 200]);
    expect(await markedIn(group.mindra.id)).toEqual(['BGD']);
    const mails = await controlMailsTo(director);
    expect(mails).toContainEqual(
      expect.stringMatching(
        new RegExp(
          `^Trưởng bộ phận nhân sự vừa bỏ dấu Bộ phận Nhân sự của phòng ban Bộ phận QC tại Mindra ${TAIL}`,
        ),
      ),
    );
    expect(mails).toContainEqual(
      expect.stringMatching(
        new RegExp(
          `^Trưởng bộ phận nhân sự vừa đặt dấu Bộ phận Nhân sự cho phòng ban Ban Giám đốc tại Mindra, phòng chưa có trưởng phòng, ${TAIL}`,
        ),
      ),
    );
    const lines = await app.prisma.auditLog.findMany({
      where: {
        objectType: EAuditObjectType.Department,
        objectId: qcId,
        action: EAuditAction.Update,
      },
      orderBy: { seq: 'asc' },
    });
    expect(lines.map(({ before, after }) => [before, after])).toEqual([
      [{ isHrDepartment: false }, { isHrDepartment: true }],
      [{ isHrDepartment: true }, { isHrDepartment: false }],
    ]);
  });

  it('keeps the mark, and tells nobody, on a save that does not name it or leaves it as it is', async () => {
    const { id } = await departmentOf(group.mindra.id, 'QC');
    await edit(ns, id, await formOf(ns, id, { isHrDepartment: true }));
    await settled();
    app.outbox.length = 0;

    const renamed = await edit(ns, id, await formOf(ns, id, { name: 'Bộ phận Kiểm thử' }));
    const same = await edit(ns, id, await formOf(ns, id, { isHrDepartment: true }));

    expect([renamed.status, same.status]).toEqual([200, 200]);
    expect(await markedIn(group.mindra.id)).toEqual(['QC']);
    expect(await controlMailsTo(director)).toEqual([]);
  });

  it('R63 refuses a second marked department, naming the company and the one that carries the mark (3f)', async () => {
    const hr = await openSession(app, group.people.hrHead.email, { companyId: group.hoanLong.id });
    const { id } = await departmentOf(group.hoanLong.id, 'KD');
    app.outbox.length = 0;

    const edited = await edit(hr, id, await formOf(hr, id, { isHrDepartment: true }));
    const added = await create(hr, newDepartment({ code: 'NS2', isHrDepartment: true }));

    for (const reply of [edited, added]) {
      expect(fieldsRejectedSchema.parse(reply.body).fieldErrors).toEqual([
        {
          field: 'isHrDepartment',
          code: EApiErrorCode.DepartmentHrFlagTaken,
          mentions: ['Hoàn Long', 'NS'],
        },
      ]);
    }
    expect(await markedIn(group.hoanLong.id)).toEqual(['NS']);
    expect(await controlMailsTo(group.people.ceoHoanLong)).toEqual([]);
  });

  it('R77 keeps the mark on a stopped department until an edit takes it off, and tells the director (issue #125)', async () => {
    const hr = await openSession(app, group.people.hrHead.email, { companyId: group.hoanLong.id });
    const ceo = group.people.ceoHoanLong;
    const { id: markedId } = await departmentOf(group.hoanLong.id, 'NS');
    const { id: salesId } = await departmentOf(group.hoanLong.id, 'KD');
    await app.prisma.department.update({
      where: { id: markedId },
      data: { status: EDepartmentStatus.Inactive, headUserId: null },
    });
    app.outbox.length = 0;

    const blocked = await edit(hr, salesId, await formOf(hr, salesId, { isHrDepartment: true }));
    expect(fieldsRejectedSchema.parse(blocked.body).fieldErrors).toEqual([
      {
        field: 'isHrDepartment',
        code: EApiErrorCode.DepartmentHrFlagTaken,
        mentions: ['Hoàn Long', 'NS'],
      },
    ]);
    expect(await controlMailsTo(ceo)).toEqual([]);

    const off = await edit(hr, markedId, await formOf(hr, markedId, { isHrDepartment: false }));
    const on = await edit(hr, salesId, await formOf(hr, salesId, { isHrDepartment: true }));

    expect([off.status, on.status]).toEqual([200, 200]);
    expect(await markedIn(group.hoanLong.id)).toEqual(['KD']);
    const mails = await controlMailsTo(ceo);
    expect(mails).toHaveLength(2);
    expect(mails).toContainEqual(
      expect.stringMatching(
        /vừa bỏ dấu Bộ phận Nhân sự của phòng ban Bộ phận Nhân sự tại Hoàn Long /,
      ),
    );
    expect(mails).toContainEqual(
      expect.stringMatching(
        /vừa đặt dấu Bộ phận Nhân sự cho phòng ban Bộ phận Kinh doanh tại Hoàn Long, /,
      ),
    );
  });

  it('E38 marks one department when two saves mark two at the same moment, and sends one notice', async () => {
    const { id: qcId } = await departmentOf(group.mindra.id, 'QC');
    const { id: strategyId } = await departmentOf(group.mindra.id, 'CL');
    const [qcForm, strategyForm] = [
      await formOf(ns, qcId, { isHrDepartment: true }),
      await formOf(ns, strategyId, { isHrDepartment: true }),
    ];

    const replies = await Promise.all([edit(ns, qcId, qcForm), edit(ns, strategyId, strategyForm)]);

    expect(replies.map(({ status }) => status).sort()).toEqual([200, 400]);
    const refused = replies.find(({ status }) => status === 400);
    const [winner] = await markedIn(group.mindra.id);
    expect(await markedIn(group.mindra.id)).toHaveLength(1);
    expect(fieldsRejectedSchema.parse(refused?.body).fieldErrors).toEqual([
      {
        field: 'isHrDepartment',
        code: EApiErrorCode.DepartmentHrFlagTaken,
        mentions: ['Mindra', winner],
      },
    ]);
    const mails = await controlMailsTo(director);
    expect(mails.filter((text) => text.includes('đặt dấu Bộ phận Nhân sự'))).toHaveLength(1);
  });

  it('R68 refuses the mark, like any other write, to someone with View only and to an administrator', async () => {
    const { id } = await departmentOf(group.mindra.id, 'QC');
    const form = await formOf(ns, id, { isHrDepartment: true });
    const viewer = await openSession(app, group.people.chiefAccountant.email, {
      companyId: group.mindra.id,
    });
    const admin = await openSession(app, group.people.administrator.email, {
      companyId: group.mindra.id,
    });

    const replies = [await edit(viewer, id, form), await edit(admin, id, form)];

    expect(replies.map(({ status }) => status)).toEqual([403, 403]);
    expect(await markedIn(group.mindra.id)).toEqual([]);
  });
});
