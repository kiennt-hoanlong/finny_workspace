import { randomUUID } from 'node:crypto';
import {
  composeFileLinkKey,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditSource,
  EPermissionAction,
  ERecordHistoryChange,
  ERecordHistoryField,
} from '@finny/shared';
import { CompanyRole, User } from '@prisma/client';
import { z } from 'zod';
import { composeSystemAuditContext } from '../src/common/decorators/audit-context.decorator';
import { AuditLogService, IAuditEntry } from '../src/modules/audit-log/audit-log.service';
import {
  allow,
  grantRole,
  ICompanyActor,
  IGroup,
  ISession,
  openSession,
  registerAt,
  setUpGroup,
} from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { flattenMilestones } from './support/history';
import { answerOf, deactivate, PROFILE_ONLY, resign } from './support/resigned';
import { pageMetaSchema, recordHistoryEntrySchema } from './support/schemas';

const HR_IP = '203.0.113.90';

/** Nothing but these fields may leave the route (FIN-21 UC-03, "Luôn đúng"). */
const answerSchema = z.strictObject({
  objectType: z.enum(EAuditObjectType),
  objectId: z.string(),
  objectLabel: z.string().nullable(),
  isDeleted: z.boolean(),
  items: z.array(recordHistoryEntrySchema),
  meta: pageMetaSchema,
});

describe('FIN-21 UC-02 step 6, UC-03: the history of a record, opened from the audit log', () => {
  let app: ITestApp;
  let group: IGroup;
  let qc: User;
  /** Giám đốc Mindra: views FIN-21, FIN-01 and FIN-01-HR at Mindra. */
  let director: ISession;
  /** Trưởng bộ phận nhân sự, working in Mindra. */
  let hr: ISession;

  const path = (objectType: string, objectId: string, query = ''): string =>
    `/audit-record-history?objectType=${encodeURIComponent(objectType)}&objectId=${encodeURIComponent(objectId)}${query}`;
  const read = (
    session: Pick<ISession, 'token'>,
    objectType: string,
    objectId: string,
    query = '',
  ): Promise<IReply> => app.api.get(path(objectType, objectId, query), { token: session.token });
  const historyOf = async (
    session: Pick<ISession, 'token'>,
    objectType: string,
    objectId: string,
    query = '',
  ) => {
    const reply = await read(session, objectType, objectId, query);
    if (reply.status !== 200) {
      throw new Error(`history answered ${reply.status}: ${JSON.stringify(reply.body)}`);
    }
    return answerSchema.parse(reply.data);
  };
  /** Lines written as a command would, about records the test names. */
  const write = (entries: IAuditEntry[]): Promise<void> =>
    app.prisma.$transaction((tx) =>
      app
        .get(AuditLogService)
        .record(tx, composeSystemAuditContext(EAuditSource.AdminCommand), entries),
    );
  const lineCount = (): Promise<number> => app.prisma.auditLog.count();
  const rejections = (userId: string): Promise<number> =>
    app.prisma.auditLog.count({ where: { action: EAuditAction.Rejected, actorId: userId } });
  const tokenOf = ({ accessToken }: ICompanyActor): Pick<ISession, 'token'> => ({
    token: accessToken,
  });
  const departmentOf = (companyId: string, code: string) =>
    app.prisma.department.findUniqueOrThrow({ where: { companyId_code: { companyId, code } } });
  const newDepartment = async (): Promise<string> => {
    const reply = await app.api.post('/departments', {
      ...hr,
      ip: HR_IP,
      body: { code: 'KT', name: 'Nhóm Kiểm thử', parentId: null, headEmployeeId: null },
    });
    if (reply.status !== 201) {
      throw new Error(`create answered ${reply.status}: ${JSON.stringify(reply.body)}`);
    }
    return z.object({ id: z.uuid() }).parse(reply.data).id;
  };
  const rename = (objectId: string, companyId: string, from: number, to: number): IAuditEntry[] =>
    Array.from({ length: to - from + 1 }, (_, index) => ({
      action: EAuditAction.Update,
      objectType: EAuditObjectType.Department,
      objectId,
      module: EAuditModule.Fin01Hr,
      companyId,
      before: { name: `Tên ${from + index - 1}` },
      after: { name: `Tên ${from + index}` },
    }));

  beforeAll(async () => {
    app = await startApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    qc = group.people.qcHead;
    director = await openSession(app, group.people.directorMindra.email);
    hr = await openSession(app, group.people.hrHead.email, { companyId: group.mindra.id });
  });

  describe('what it shows', () => {
    it('H11, H12, E25: the milestones of a department, newest first, and reading writes no line', async () => {
      const id = await newDepartment();
      await write(rename(id, group.mindra.id, 1, 2));
      const before = await lineCount();

      const history = await historyOf(director, EAuditObjectType.Department, id);

      expect(history).toMatchObject({
        objectType: EAuditObjectType.Department,
        objectId: id,
        objectLabel: 'KT Nhóm Kiểm thử',
        isDeleted: false,
        meta: { page: 1, total: 3, totalPages: 1 },
      });
      expect(history.items.map(({ action }) => action)).toEqual([
        EAuditAction.Update,
        EAuditAction.Update,
        EAuditAction.Create,
      ]);
      expect(history.items[0]).toMatchObject({
        actorName: null,
        isValueHidden: false,
        changes: [{ field: ERecordHistoryField.Name, before: 'Tên 1', after: 'Tên 2' }],
      });
      // H08: a creation compares against nothing before.
      const created = history.items[2];
      expect(created?.changes[0]?.change).toBe(ERecordHistoryChange.Created);
      expect(created?.comparison?.every(({ before: was }) => was === null)).toBe(true);
      expect(await lineCount()).toBe(before);
    });

    it('H15, H08: a deleted record says so, with its deletion on top and every value from before', async () => {
      const id = await newDepartment();
      const gone = await app.api.delete(`/departments/${id}`, { ...hr, ip: HR_IP });
      expect(gone.status).toBe(204);

      const history = await historyOf(director, EAuditObjectType.Department, id);

      expect(history.isDeleted).toBe(true);
      expect(history.objectLabel).toBe('KT Nhóm Kiểm thử');
      expect(history.items.map(({ action }) => action)).toEqual([
        EAuditAction.Delete,
        EAuditAction.Create,
      ]);
      const [deletion] = history.items;
      expect(deletion?.changes).toMatchObject([
        { change: ERecordHistoryChange.Deleted, before: 'KT · Nhóm Kiểm thử', after: null },
      ]);
      expect(deletion?.comparison).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: ERecordHistoryField.Name,
            before: 'Nhóm Kiểm thử',
            after: null,
          }),
        ]),
      );
      expect(deletion?.comparison?.every(({ after }) => after === null)).toBe(true);
      // E18: the days leave the deletion out, the record is still told as deleted.
      const earlier = await historyOf(director, EAuditObjectType.Department, id, '&to=2020-01-01');
      expect(earlier).toMatchObject({ isDeleted: true, items: [], meta: { total: 0 } });
    });

    it('H03: the files linked to the record are milestones of it, and of no other record', async () => {
      const { id } = await departmentOf(group.mindra.id, 'QC');
      const other = await departmentOf(group.mindra.id, 'CL');
      const link = (recordId: string, action: EAuditAction, isBefore: boolean): IAuditEntry => ({
        action,
        objectType: EAuditObjectType.FileLink,
        objectId: composeFileLinkKey(EAuditObjectType.Department, recordId, 'file-1'),
        module: EAuditModule.Fin01Hr,
        companyId: group.mindra.id,
        ...(isBefore ? { before: { fileName: 'to-trinh.pdf' } } : {}),
        ...(action === EAuditAction.Delete ? {} : { after: { fileName: 'to-trinh.pdf' } }),
      });
      const before = (await historyOf(director, EAuditObjectType.Department, id)).meta.total;
      await write([
        link(id, EAuditAction.Create, false),
        link(id, EAuditAction.Update, true),
        link(id, EAuditAction.Delete, true),
        link(other.id, EAuditAction.Create, false),
      ]);

      const history = await historyOf(director, EAuditObjectType.Department, id);

      expect(history.meta.total).toBe(before + 3);
      expect(history.items.slice(0, 3).map(({ changes }) => changes[0])).toMatchObject([
        { change: ERecordHistoryChange.FileDetached, before: 'to-trinh.pdf', after: null },
        { change: ERecordHistoryChange.FileEdited, after: 'to-trinh.pdf' },
        { change: ERecordHistoryChange.FileAttached, before: null, after: 'to-trinh.pdf' },
      ]);
      // H14: a line about the link opens the history of the record it is linked to.
      const viaLink = await historyOf(
        director,
        EAuditObjectType.FileLink,
        composeFileLinkKey(EAuditObjectType.Department, id, 'file-1'),
      );
      expect(viaLink).toMatchObject({ objectType: EAuditObjectType.Department, objectId: id });
      expect(viaLink.meta.total).toBe(before + 3);
    });

    it('E01, E02: only what changed data is a milestone', async () => {
      const { id } = await departmentOf(group.mindra.id, 'QC');
      const before = (await historyOf(director, EAuditObjectType.Department, id)).meta.total;
      const about = (action: EAuditAction): IAuditEntry => ({
        action,
        objectType: EAuditObjectType.Department,
        objectId: id,
        module: EAuditModule.Fin01Hr,
        companyId: group.mindra.id,
        before: { name: 'A' },
        after: { name: 'B' },
      });
      await write(
        [
          EAuditAction.Reveal,
          EAuditAction.Rejected,
          EAuditAction.Export,
          EAuditAction.Print,
          EAuditAction.TempLock,
        ].map(about),
      );

      expect((await historyOf(director, EAuditObjectType.Department, id)).meta.total).toBe(before);

      await write([about(EAuditAction.Update)]);
      expect((await historyOf(director, EAuditObjectType.Department, id)).meta.total).toBe(
        before + 1,
      );
    });

    it('E05: a line written without a module is read by the module of its kind of record', async () => {
      const { id } = await departmentOf(group.mindra.id, 'QC');
      await write([{ ...rename(id, group.mindra.id, 1, 1)[0]!, module: null }]);

      const [newest] = (await historyOf(director, EAuditObjectType.Department, id)).items;

      expect(newest).toMatchObject({
        isValueHidden: false,
        changes: [{ field: ERecordHistoryField.Name, after: 'Tên 1' }],
      });
    });

    it('H06, E06, E08: 45 milestones come 20 at a time, none twice or skipped while one more is written', async () => {
      const { id } = await departmentOf(group.mindra.id, 'QC');
      const { total } = (await historyOf(director, EAuditObjectType.Department, id)).meta;
      await write(rename(id, group.mindra.id, total + 1, 45));

      const first = await historyOf(director, EAuditObjectType.Department, id, '&limit=20');
      await write(rename(id, group.mindra.id, 46, 46));
      const upTo = first.items[0]?.id ?? '';
      const rest = [
        await historyOf(director, EAuditObjectType.Department, id, `&limit=20&page=2&upTo=${upTo}`),
        await historyOf(director, EAuditObjectType.Department, id, `&limit=20&page=3&upTo=${upTo}`),
      ];

      const pages = [first, ...rest];
      expect(pages.map(({ items }) => items.length)).toEqual([20, 20, 5]);
      expect(pages.every(({ meta }) => meta.total === 45 && meta.totalPages === 3)).toBe(true);
      expect(new Set(pages.flatMap(({ items }) => items.map(({ id: seq }) => seq))).size).toBe(45);
      const reopened = await historyOf(director, EAuditObjectType.Department, id, '&limit=20');
      expect(reopened.items[0]?.changes[0]?.after).toBe('Tên 46');
    });

    it('E26: a record of 2,000 lines answers a page within a second', async () => {
      const { id } = await departmentOf(group.mindra.id, 'QC');
      await write(rename(id, group.mindra.id, 1, 2000));

      const startedAt = Date.now();
      const page = await historyOf(director, EAuditObjectType.Department, id, '&limit=20&page=5');
      const elapsed = Date.now() - startedAt;

      expect(page.items).toHaveLength(20);
      expect(page.meta.total).toBeGreaterThanOrEqual(2000);
      expect(elapsed).toBeLessThan(1000);
    }, 120_000);
  });

  describe('whose values show (UC-03 E3)', () => {
    it('R06, H14: without the View cell of FIN-01 the milestones of a user stay, their values do not', async () => {
      // An accountant views FIN-21 and FIN-01-HR at Hoàn Long, and no FIN-01 anywhere.
      const accountant = await registerAt(app, group.hoanLong, [CompanyRole.ACCOUNTANT]);
      await write([
        {
          action: EAuditAction.Update,
          objectType: EAuditObjectType.User,
          objectId: qc.id,
          module: EAuditModule.Fin01,
          companyId: null,
          before: { name: 'Tên bí mật cũ' },
          after: { name: 'Tên bí mật mới' },
        },
        {
          action: EAuditAction.Create,
          objectType: EAuditObjectType.UserCompanyRole,
          objectId: `${qc.id}:${group.hoanLong.id}`,
          module: EAuditModule.Fin01,
          companyId: group.hoanLong.id,
          after: { companyId: group.hoanLong.id, assignedRoles: [CompanyRole.CASHIER] },
        },
      ]);

      const reply = await read(tokenOf(accountant), EAuditObjectType.User, qc.id);
      const history = answerSchema.parse(reply.data);

      expect(history.items.length).toBeGreaterThanOrEqual(2);
      // The role assigned at Hoàn Long is a milestone here (decided by the owner, issue #139).
      expect(history.items.slice(0, 2).map(({ action }) => action)).toEqual([
        EAuditAction.Create,
        EAuditAction.Update,
      ]);
      expect(
        history.items.every(
          ({ isValueHidden, changes, comparison }) =>
            isValueHidden && changes.length === 0 && comparison === null,
        ),
      ).toBe(true);
      expect(JSON.stringify(reply.body)).not.toContain('Tên bí mật');
      expect(JSON.stringify(reply.body)).not.toContain(CompanyRole.CASHIER);
      // H14: a line about the assignment opens the history of the user.
      const viaRole = await historyOf(
        tokenOf(accountant),
        EAuditObjectType.UserCompanyRole,
        `${qc.id}:${group.hoanLong.id}`,
      );
      expect(viaRole).toMatchObject({ objectType: EAuditObjectType.User, objectId: qc.id });
      expect(viaRole.meta.total).toBe(history.meta.total);
    });

    it('R07, E15: the cell is judged at the company of each line, and other companies have no line', async () => {
      // Views FIN-21 at both companies, FIN-01-HR at Hoàn Long only.
      await allow(app, CompanyRole.MANAGER, [[EAuditModule.Fin21, EPermissionAction.View]]);
      const viewer = await registerAt(app, group.hoanLong, [CompanyRole.ACCOUNTANT]);
      const atHoanLong = await departmentOf(group.hoanLong.id, 'KD');
      const atMindra = await departmentOf(group.mindra.id, 'QC');
      await write([
        ...rename(atHoanLong.id, group.hoanLong.id, 1, 1),
        ...rename(atMindra.id, group.mindra.id, 1, 1),
      ]);

      // E15: before the role at Mindra, the lines of Mindra are no part of what they read.
      expect(
        await historyOf(tokenOf(viewer), EAuditObjectType.Department, atMindra.id),
      ).toMatchObject({ items: [], meta: { total: 0 }, objectLabel: null, isDeleted: false });

      await grantRole(app, viewer.user.id, group.mindra.id, CompanyRole.MANAGER);
      const [seen] = (await historyOf(tokenOf(viewer), EAuditObjectType.Department, atHoanLong.id))
        .items;
      const [hidden] = (await historyOf(tokenOf(viewer), EAuditObjectType.Department, atMindra.id))
        .items;

      expect(seen).toMatchObject({ isValueHidden: false, changes: [{ after: 'Tên 1' }] });
      expect(hidden).toMatchObject({ isValueHidden: true, changes: [], comparison: null });
    });

    it('E14, E17: a shared line is judged at the working company, as of each request', async () => {
      // A director of Hoàn Long, who also views FIN-21 at Mindra without FIN-01 there.
      await allow(app, CompanyRole.MANAGER, [[EAuditModule.Fin21, EPermissionAction.View]]);
      const { ceoHoanLong } = group.people;
      await grantRole(app, ceoHoanLong.id, group.mindra.id, CompanyRole.MANAGER);
      await write([
        {
          action: EAuditAction.Update,
          objectType: EAuditObjectType.User,
          objectId: qc.id,
          module: EAuditModule.Fin01,
          companyId: null,
          before: { name: 'Cũ' },
          after: { name: 'Mới' },
        },
      ]);

      const atHoanLong = await openSession(app, ceoHoanLong.email, {
        companyId: group.hoanLong.id,
      });
      const [open] = (await historyOf(atHoanLong, EAuditObjectType.User, qc.id)).items;
      const atMindra = await openSession(app, ceoHoanLong.email, { companyId: group.mindra.id });
      const [closed] = (await historyOf(atMindra, EAuditObjectType.User, qc.id)).items;

      expect(open).toMatchObject({ isValueHidden: false, changes: [{ after: 'Mới' }] });
      expect(closed).toMatchObject({ isValueHidden: true, changes: [] });
    });

    it('E44: a line of no module is open to whoever reads it from the log (FIN-21 v2.51)', async () => {
      const accountant = await registerAt(app, group.hoanLong, [CompanyRole.ACCOUNTANT]);
      const backupId = randomUUID();
      await write([
        {
          action: EAuditAction.BackupRestore,
          objectType: EAuditObjectType.StoredFile,
          objectId: backupId,
          module: null,
          companyId: null,
          after: { backup: 'ban-sao-luu-05-01' },
        },
      ]);

      const [restore] = (
        await historyOf(tokenOf(accountant), EAuditObjectType.StoredFile, backupId)
      ).items;

      expect(restore).toMatchObject({ isValueHidden: false });
      expect(restore?.comparison).toMatchObject([{ key: 'backup', after: 'ban-sao-luu-05-01' }]);
    });

    it('R08, H10: on the page of a record a line of another module keeps its values back', async () => {
      const admin = await openSession(app, group.people.administrator.email);
      await write([
        {
          action: EAuditAction.Create,
          objectType: EAuditObjectType.FileLink,
          objectId: composeFileLinkKey(EAuditObjectType.Company, group.mindra.id, 'file-9'),
          module: EAuditModule.Fin13,
          companyId: group.mindra.id,
          after: { fileName: 'so-cai.pdf' },
        },
      ]);

      const reply = await app.api.get(`/companies/${group.mindra.id}/history`, {
        token: admin.token,
      });
      const milestones = z.array(recordHistoryEntrySchema).parse(reply.data);

      expect(milestones[0]).toMatchObject({
        action: EAuditAction.Create,
        isValueHidden: true,
        changes: [],
        comparison: null,
      });
      expect(JSON.stringify(reply.body)).not.toContain('so-cai.pdf');
      // The lines of the company itself keep their values, whatever company the viewer works in.
      const own = milestones.filter(({ isValueHidden }) => !isValueHidden);
      expect(own.length).toBeGreaterThan(0);
      expect(flattenMilestones(own).length).toBeGreaterThan(0);
    });
  });

  describe('who may ask (QT-10, QT-12)', () => {
    it('R10: answers 401 to a caller who is not logged in', async () => {
      const reply = await app.api.get(path(EAuditObjectType.User, qc.id));

      expect(reply.status).toBe(401);
      expect(reply.body).not.toHaveProperty('data');
    });

    it.each(['salesHead', 'administrator'] as const)(
      'R12, R13: refuses %s, who holds no View cell of FIN-21, with one refused line',
      async (person) => {
        const session = await openSession(app, group.people[person].email);

        const reply = await read(session, EAuditObjectType.User, qc.id);

        expect(reply.status).toBe(403);
        expect(reply.body).not.toHaveProperty('data');
        expect(await rejections(session.userId)).toBe(1);
      },
    );

    it('R11: the Export cell of FIN-21 without its View cell opens nothing', async () => {
      await allow(app, CompanyRole.MANAGER, [[EAuditModule.Fin21, EPermissionAction.Export]]);
      const exporter = await registerAt(app, group.hoanLong, [CompanyRole.MANAGER]);

      const reply = await read(tokenOf(exporter), EAuditObjectType.User, qc.id);

      expect(reply.status).toBe(403);
      expect(reply.body).not.toHaveProperty('data');
      expect(await rejections(exporter.user.id)).toBe(1);
    });

    it('R14: a record out of reach and one that never was are answered alike', async () => {
      const accountant = await registerAt(app, group.hoanLong, [CompanyRole.ACCOUNTANT]);
      const atMindra = await departmentOf(group.mindra.id, 'QC');
      await write(rename(atMindra.id, group.mindra.id, 1, 1));

      const answers = [
        await historyOf(tokenOf(accountant), EAuditObjectType.Department, atMindra.id),
        await historyOf(tokenOf(accountant), EAuditObjectType.Department, randomUUID()),
      ].map(({ objectType, objectLabel, isDeleted, items, meta }) => ({
        objectType,
        objectLabel,
        isDeleted,
        items,
        meta,
      }));

      expect(answers[0]).toEqual(answers[1]);
      // A part of a record is no way round: an evidence file of Mindra names its company to nobody.
      const evidenceId = randomUUID();
      await write([
        {
          action: EAuditAction.Create,
          objectType: EAuditObjectType.CompanyDualRoleEvidence,
          objectId: evidenceId,
          module: EAuditModule.Fin01,
          companyId: group.mindra.id,
          after: { fileName: 'van-ban.pdf' },
        },
      ]);
      const evidence = await read(
        tokenOf(accountant),
        EAuditObjectType.CompanyDualRoleEvidence,
        evidenceId,
      );
      expect(answerSchema.parse(evidence.data)).toMatchObject({
        objectType: EAuditObjectType.CompanyDualRoleEvidence,
        objectId: evidenceId,
        objectLabel: null,
        isDeleted: false,
        items: [],
      });
      expect(JSON.stringify(evidence.body)).not.toContain(group.mindra.id);
      expect(answers[0]).toMatchObject({ objectLabel: null, isDeleted: false, items: [] });
    });

    it('R15: a kind that is none is refused, a strange id finds nothing, and no verb writes', async () => {
      const before = await lineCount();

      expect((await read(director, 'KHONG_CO', qc.id)).status).toBe(400);
      for (const id of ['%', '_', "' OR 1=1 --", 'KHONG_CO:x:y']) {
        for (const kind of [EAuditObjectType.Department, EAuditObjectType.FileLink]) {
          const history = await historyOf(director, kind, id);
          expect(history).toMatchObject({ items: [], meta: { total: 0 }, isDeleted: false });
        }
      }
      const url = path(EAuditObjectType.Department, qc.id);
      for (const reply of await Promise.all([
        app.api.post(url, { ...director, body: {} }),
        app.api.put(url, { ...director, body: {} }),
        app.api.patch(url, { ...director, body: {} }),
        app.api.delete(url, director),
      ])) {
        expect([404, 405]).toContain(reply.status);
      }
      expect(await lineCount()).toBe(before);
    });

    it.each(['&from=05/01/2027', '&to=2027-02-30', '&limit=51', '&page=0', '&upTo=abc'])(
      'R04: refuses the query %s',
      async (query) => {
        const reply = await read(director, EAuditObjectType.User, qc.id, query);

        expect(reply.status).toBe(400);
        expect(reply.body).not.toHaveProperty('data');
      },
    );

    it('E16: still reads when the working company has stopped operating', async () => {
      await deactivate(app, group.mindra);

      expect((await read(director, EAuditObjectType.User, qc.id)).status).toBe(200);
    });

    it('R16: refuses a person who resigned everywhere', async () => {
      await resign(app, group.people.directorMindra.id);

      expect(answerOf(await read(director, EAuditObjectType.User, qc.id))).toEqual(PROFILE_ONLY);
    });

    it('R17: a role taken away meanwhile closes the next page', async () => {
      const accountant = await registerAt(app, group.hoanLong, [CompanyRole.ACCOUNTANT]);
      expect((await read(tokenOf(accountant), EAuditObjectType.User, qc.id)).status).toBe(200);
      await app.prisma.userCompanyRole.deleteMany({ where: { userId: accountant.user.id } });

      const reply = await read(tokenOf(accountant), EAuditObjectType.User, qc.id, '&page=2');

      expect(reply.status).not.toBe(200);
      expect(reply.body).not.toHaveProperty('data');
    });
  });
});
