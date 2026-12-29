import {
  composePermissionCode,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditSource,
  ECatalogStatus,
  ECompanyStatus,
  EPermissionAction,
} from '@finny/shared';
import { CompanyRole, OutboxStatus } from '@prisma/client';
import { z } from 'zod';
import { composeSystemAuditContext } from '../src/common/decorators/audit-context.decorator';
import { AuditLogService } from '../src/modules/audit-log/audit-log.service';
import { composeVoucherTypeEntry } from '../src/modules/voucher-types/voucher-type.errors';
import { createCompany, IGroup, registerAt, setUpGroup, waitFor } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { mergeThroughSuggestion } from './support/merge';
import { holdRows } from './support/overlap';
import { mentionsSchema } from './support/schemas';
import { versionOf } from './support/versions';

const IP = '203.0.113.125';
/** Voucher types survive the reset of the database: this file's start with it. */
const OWN = 'E2EVP';
const RACE_ROUNDS = 4;
const { RecordChanged, RecordChangedByYou, RecordRemoved } = EApiErrorCode;
const { CHIEF_ACCOUNTANT, ACCOUNTANT } = CompanyRole;

interface ISession {
  token: string;
  companyId: string;
  name: string;
}

/** The two moves of a status: the first one, then the one back. */
interface IMoves {
  there: string;
  back: string;
}

/** One record of a catalogue, as every case below writes it. */
interface ISubject {
  kind: EAuditObjectType;
  table: Parameters<typeof versionOf>[1];
  id: string;
  /** What the sentence calls it: a name, and a detail or ''. */
  names: [string, string];
  path: string;
  /** What the form sends when only the text the user types changes. */
  bodyOf: (text: string) => object;
  moves?: IMoves;
  /** The code of MSG-CHUNG-04. */
  alreadyDone?: EApiErrorCode;
}

/** An attachment rule has none. */
const actionsOf = ({ moves }: ISubject): string[] => (moves ? [moves.there, moves.back] : []);

const idSchema = z.looseObject({ id: z.uuid(), updatedAt: z.iso.datetime() });
const detailSchema = idSchema.extend({ attachmentRules: z.array(idSchema) });

describe('Projects and voucher types changed since they were read (e2e, FIN-01 mục 6 dòng 7, 12)', () => {
  let app: ITestApp;
  let group: IGroup;
  let ktt1: ISession;
  let ktt2: ISession;

  const newcomer = async (
    name: string,
    roles: CompanyRole[] = [CHIEF_ACCOUNTANT],
    company = group.hoanLong,
  ): Promise<ISession> => {
    const { accessToken, companyId } = await registerAt(app, company, roles, { name });
    return { token: accessToken, companyId, name };
  };
  const by = ({ token, companyId }: ISession) => ({ token, companyId, ip: IP });
  const add = async (path: string, body: object): Promise<string> => {
    const reply = await app.api.post(path, { ...by(ktt1), body });
    if (reply.status !== 201) throw new Error(`${path}: ${JSON.stringify(reply.body)}`);
    return idSchema.parse(reply.data).id;
  };

  const save = (session: ISession, { path }: ISubject, body: object, expectedUpdatedAt: string) =>
    app.api.patch(path, { ...by(session), body: { ...body, expectedUpdatedAt } });
  const move = (session: ISession, { path }: ISubject, action: string, expectedUpdatedAt: string) =>
    app.api.post(`${path}/${action}`, { ...by(session), body: { expectedUpdatedAt } });
  const remove = (session: ISession, { path }: ISubject, expectedUpdatedAt: string) =>
    app.api.delete(
      `${path}?expectedUpdatedAt=${encodeURIComponent(expectedUpdatedAt)}`,
      by(session),
    );
  const read = ({ table, id }: ISubject) => versionOf(app, table, id);

  /** A write that must go through before the one a test is about. */
  const done = async (sent: Promise<IReply>): Promise<IReply> => {
    const reply = await sent;
    if (reply.status >= 300) throw new Error(JSON.stringify(reply.body));
    return reply;
  };
  /** Everything a write leaves behind. */
  const traces = async () => ({
    projects: await app.prisma.project.findMany({ orderBy: { id: 'asc' } }),
    subItems: await app.prisma.projectSubItem.findMany({ orderBy: { id: 'asc' } }),
    types: await app.prisma.voucherType.findMany({ orderBy: { id: 'asc' } }),
    rules: await app.prisma.voucherAttachmentRule.findMany({ orderBy: { id: 'asc' } }),
    lines: await app.prisma.auditLog.count(),
    notices: await app.prisma.notificationOutbox.count(),
  });
  /** Sends a request that must write nothing, whatever it answers. */
  const quietly = async (send: () => Promise<IReply>): Promise<IReply> => {
    const before = await traces();
    const reply = await send();
    expect(await traces()).toEqual(before);
    return reply;
  };
  const refusalOf = (reply: IReply) => {
    const { code, mentions } = mentionsSchema.parse(reply.body);
    return { status: reply.status, code, mentions };
  };
  const refused = async (send: () => Promise<IReply>) => refusalOf(await quietly(send));

  const linesOf = ({ kind, id }: Pick<ISubject, 'kind' | 'id'>, action?: EAuditAction) =>
    app.prisma.auditLog.findMany({
      where: { objectType: kind, objectId: id, ...(action && { action }) },
      orderBy: { seq: 'desc' },
    });
  const lastLineAt = async (record: Pick<ISubject, 'kind' | 'id'>): Promise<string> => {
    const [line] = await linesOf(record);
    if (!line) throw new Error(`No line of ${record.id}`);
    return line.occurredAt.toISOString();
  };
  const changedBy = async (subject: ISubject, who: string, role: string = CHIEF_ACCOUNTANT) => ({
    status: 409,
    code: RecordChanged,
    mentions: [subject.kind, ...subject.names, who, role, await lastLineAt(subject)],
  });
  const changedByYou = async (subject: ISubject) => ({
    status: 409,
    code: RecordChangedByYou,
    mentions: [subject.kind, ...subject.names, await lastLineAt(subject)],
  });
  /** `gone`: the record whose line tells of the delete, when it is not the subject's own. */
  const removedBy = async (
    subject: ISubject,
    who: string,
    gone: Pick<ISubject, 'kind' | 'id'> = subject,
  ) => ({
    status: 409,
    code: RecordRemoved,
    mentions: [subject.kind, ...subject.names, who, CHIEF_ACCOUNTANT, await lastLineAt(gone)],
  });

  const customer = async (code: string) => {
    const { id: userId } = group.people.chiefAccountant;
    return app.prisma.partner.create({
      data: { code, name: code, isCustomer: true, createdById: userId, updatedById: userId },
    });
  };
  const addProject = async (customerPartnerId: string | null = null): Promise<ISubject> => {
    const body = {
      code: 'DA-01',
      name: 'Dự án',
      customerPartnerId,
      managerUserId: null,
      startDate: '2027-01-04',
      endDate: null,
    };
    const id = await add('/projects', body);
    return {
      kind: EAuditObjectType.Project,
      table: 'project',
      id,
      names: ['DA-01', ''],
      path: `/projects/${id}`,
      bodyOf: (name) => ({ ...body, name }),
      moves: { there: 'close', back: 'reopen' },
      alreadyDone: EApiErrorCode.ProjectStatusChanged,
    };
  };
  const addSubItem = async (): Promise<ISubject & { project: ISubject }> => {
    const item = (code: string, over: object = {}) =>
      app.prisma.expenseItem.create({
        data: {
          code: `${OWN}${code}`,
          name: code,
          nameFold: code.toLowerCase(),
          level: 1,
          nature: 'DIRECT_SERVICE',
          costElement: 'DIRECT_LABOR',
          status: 'ACTIVE',
          ...over,
        },
      });
    const parent = await item('CHA');
    const costType = await item('CON', { parentId: parent.id, level: 2 });
    const project = await addProject((await customer(`${OWN}KH`)).id);
    const body = { code: 'HM-01', name: 'Hạng mục', costTypeId: costType.id };
    const id = await add(`${project.path}/sub-items`, body);
    return {
      kind: EAuditObjectType.ProjectSubItem,
      table: 'projectSubItem',
      id,
      names: ['HM-01', ''],
      path: `${project.path}/sub-items/${id}`,
      bodyOf: (name) => ({ ...body, name }),
      moves: { there: 'deactivate', back: 'reactivate' },
      alreadyDone: EApiErrorCode.ProjectSubItemStatusChanged,
      project,
    };
  };
  const TYPE_BODY = {
    code: `${OWN}1`,
    name: 'Phiếu',
    defaultPrefix: 'PV',
    moduleCode: null,
    tt99FormNo: null,
    isCustomForm: false,
    retention: 'TEN_YEARS',
    isDirectPosting: false,
    defaultResetCycle: 'YEARLY',
    suggestedPattern: null,
    suggestedSeqLength: null,
  };
  const addType = async (): Promise<ISubject> => {
    const id = await add('/voucher-types', TYPE_BODY);
    return {
      kind: EAuditObjectType.VoucherType,
      table: 'voucherType',
      id,
      names: [TYPE_BODY.code, ''],
      path: `/voucher-types/${id}`,
      bodyOf: (name) => ({ ...TYPE_BODY, name }),
      moves: { there: 'deactivate', back: 'reactivate' },
      alreadyDone: EApiErrorCode.VoucherTypeStatusChanged,
    };
  };
  const ruleOf = (type: ISubject, id: string, company: string): ISubject => ({
    kind: EAuditObjectType.VoucherAttachmentRule,
    table: 'voucherAttachmentRule',
    id,
    names: [TYPE_BODY.code, company],
    path: `${type.path}/attachment-rules/${id}`,
    bodyOf: (note) => ({ attachmentRequired: true, note }),
  });
  const addRule = async (): Promise<ISubject & { type: ISubject }> => {
    const type = await addType();
    const id = await add(`${type.path}/attachment-rules`, {
      companyId: group.hoanLong.id,
      attachmentRequired: true,
      note: null,
    });
    return { ...ruleOf(type, id, group.hoanLong.name), type };
  };

  const dropOwnTypes = () =>
    app.prisma.voucherType.deleteMany({ where: { code: { startsWith: OWN } } });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    await dropOwnTypes();
    await app.prisma.expenseItem.deleteMany({ where: { code: `${OWN}CON` } });
    await app.prisma.expenseItem.deleteMany({ where: { code: `${OWN}CHA` } });
    group = await setUpGroup(app);
    ktt1 = await newcomer('Trần Thị Một');
    ktt2 = await newcomer('Phạm Thị Hai');
  });

  afterEach(() =>
    waitFor(
      async () =>
        (await app.prisma.notificationOutbox.count({ where: { status: OutboxStatus.PENDING } })) ===
        0,
    ),
  );

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropOwnTypes();
    await app.prisma.expenseItem.deleteMany({ where: { code: `${OWN}CON` } });
    await app.prisma.expenseItem.deleteMany({ where: { code: `${OWN}CHA` } });
    await app.close();
  });

  const everyRecord: [string, () => Promise<ISubject>][] = [
    ['project (TC-07 H31 to H33, R65 to R69, E37, E38)', () => addProject()],
    ['sub item (TC-07 H34 to H36, R71 to R76, E40)', addSubItem],
    ['voucher type (TC-08 H54 to H56, R61 to R65, E75)', addType],
    ['attachment rule (TC-08 H57, H58, R67 to R70, E78)', addRule],
  ];

  describe.each(everyRecord)('%s', (_name, build) => {
    let subject: ISubject;
    let v0: string;

    beforeEach(async () => {
      subject = await build();
      v0 = await read(subject);
    });

    it('refuses a save over a newer one of someone else, naming them (MSG-CHUNG-02)', async () => {
      const first = await done(save(ktt1, subject, subject.bodyOf('Một'), v0));
      const { updatedAt } = idSchema.parse(first.data);
      expect(updatedAt).toBe(await read(subject));
      expect(updatedAt).not.toBe(v0);

      expect(await refused(() => save(ktt2, subject, subject.bodyOf('Hai'), v0))).toEqual(
        await changedBy(subject, ktt1.name),
      );
      // The very same words as the other person's are not the caller's own save sent again.
      expect(await refused(() => save(ktt2, subject, subject.bodyOf('Một'), v0))).toEqual(
        await changedBy(subject, ktt1.name),
      );
      await done(save(ktt2, subject, subject.bodyOf('Hai'), updatedAt));
      expect(await refused(() => save(ktt1, subject, subject.bodyOf('Ba'), updatedAt))).toEqual(
        await changedBy(subject, ktt2.name),
      );
    });

    it('names the first role in the order of QT-24 a, of several that have the right', async () => {
      const both = await newcomer('Lê Văn Ba', [CHIEF_ACCOUNTANT, ACCOUNTANT]);
      await done(save(both, subject, subject.bodyOf('Một'), v0));

      expect(await refused(() => save(ktt2, subject, subject.bodyOf('Hai'), v0))).toEqual(
        await changedBy(subject, both.name, ACCOUNTANT),
      );
    });

    it('refuses other content of the caller from another tab (MSG-CHUNG-03)', async () => {
      await done(save(ktt1, subject, subject.bodyOf('Một'), v0));

      expect(await refused(() => save(ktt1, subject, subject.bodyOf('Hai'), v0))).toEqual(
        await changedByYou(subject),
      );
    });

    it('answers the same content sent again as saved, and writes it once', async () => {
      const body = subject.bodyOf('Một');
      const first = await done(save(ktt1, subject, body, v0));

      const again = await quietly(() => save(ktt1, subject, body, v0));

      expect([again.status, again.data]).toEqual([200, first.data]);
      const both = await Promise.all([
        save(ktt1, subject, subject.bodyOf('Hai'), await read(subject)),
        save(ktt1, subject, subject.bodyOf('Hai'), await read(subject)),
      ]);
      expect(both.map(({ status }) => status)).toEqual([200, 200]);
      expect(await linesOf(subject, EAuditAction.Update)).toHaveLength(2);
    });

    it('refuses a write on a record deleted since, naming who deleted it (MSG-CHUNG-10)', async () => {
      await done(remove(ktt1, subject, v0));
      const removed = await removedBy(subject, ktt1.name);

      expect(await refused(() => save(ktt2, subject, subject.bodyOf('Hai'), v0))).toEqual(removed);
      expect(await refused(() => remove(ktt2, subject, v0))).toEqual(removed);
      for (const action of actionsOf(subject)) {
        expect(await refused(() => move(ktt2, subject, action, v0))).toEqual(removed);
      }
      // Whoever deleted it is told so too: only the delete itself is a repeat.
      expect(await refused(() => save(ktt1, subject, subject.bodyOf('Hai'), v0))).toEqual(removed);
      const again = await quietly(() => remove(ktt1, subject, v0));
      expect(again.status).toBe(204);
    });

    it('refuses to delete a record changed since; a double click deletes once', async () => {
      await done(save(ktt1, subject, subject.bodyOf('Một'), v0));

      expect(await refused(() => remove(ktt2, subject, v0))).toEqual(
        await changedBy(subject, ktt1.name),
      );
      expect(await refused(() => remove(ktt1, subject, v0))).toEqual(await changedByYou(subject));

      const v1 = await read(subject);
      const twice = await Promise.all([remove(ktt2, subject, v1), remove(ktt2, subject, v1)]);
      expect(twice.map(({ status }) => status)).toEqual([204, 204]);
      expect(await linesOf(subject, EAuditAction.Delete)).toHaveLength(1);
    });

    it('needs the version of the reading on every write', async () => {
      const replies = [
        await quietly(() =>
          app.api.patch(subject.path, { ...by(ktt1), body: subject.bodyOf('X') }),
        ),
        await quietly(() => save(ktt1, subject, subject.bodyOf('X'), 'hôm qua')),
        await quietly(() => app.api.delete(subject.path, by(ktt1))),
      ];
      for (const action of actionsOf(subject)) {
        replies.push(
          await quietly(() => app.api.post(`${subject.path}/${action}`, { ...by(ktt1), body: {} })),
        );
      }

      expect(new Set(replies.map(({ status }) => status))).toEqual(new Set([400]));
    });

    it('two saves of one reading at once keep one', async () => {
      for (let round = 0; round < RACE_ROUNDS; round += 1) {
        const version = await read(subject);
        const [one, two] = await Promise.all([
          save(ktt1, subject, subject.bodyOf(`Một ${round}`), version),
          save(ktt2, subject, subject.bodyOf(`Hai ${round}`), version),
        ]);
        expect([one.status, two.status].sort()).toEqual([200, 409]);
        const [loser, winner] = one.status === 409 ? [one, ktt2] : [two, ktt1];
        expect(refusalOf(loser)).toEqual(await changedBy(subject, winner.name));
      }
      expect(await linesOf(subject, EAuditAction.Update)).toHaveLength(RACE_ROUNDS);
    });

    it('an edit and a delete of one reading at once keep one', async () => {
      const [saved, removed] = await Promise.all([
        save(ktt1, subject, subject.bodyOf('Một'), v0),
        remove(ktt2, subject, v0),
      ]);

      if (saved.status === 200) {
        expect(refusalOf(removed)).toEqual(await changedBy(subject, ktt1.name));
      } else {
        expect(removed.status).toBe(204);
        expect(refusalOf(saved)).toEqual(await removedBy(subject, ktt2.name));
      }
    });
  });

  describe.each(everyRecord.slice(0, 3))('the status of a %s', (_name, build) => {
    let subject: ISubject;
    let there: string;
    let back: string;
    let v0: string;

    beforeEach(async () => {
      subject = await build();
      ({ there, back } = subject.moves ?? { there: '', back: '' });
      v0 = await read(subject);
    });

    it('an action someone else has just done changes nothing (MSG-CHUNG-04)', async () => {
      await done(move(ktt1, subject, there, v0));
      const v1 = await read(subject);

      for (const version of [v0, v1]) {
        const reply = await refused(() => move(ktt2, subject, there, version));
        expect([reply.status, reply.code]).toEqual([409, subject.alreadyDone]);
      }
      await done(move(ktt1, subject, back, v1));
      const late = await refused(() => move(ktt2, subject, back, v1));
      expect([late.status, late.code]).toEqual([409, subject.alreadyDone]);
    });

    it('the same person pressing again gets the first success, written once', async () => {
      for (const action of [there, back]) {
        const version = await read(subject);
        const first = await done(move(ktt1, subject, action, version));
        const again = await quietly(() => move(ktt1, subject, action, version));
        expect([again.status, again.data]).toEqual([200, first.data]);
      }
      const version = await read(subject);
      const twice = await Promise.all([
        move(ktt1, subject, there, version),
        move(ktt1, subject, there, version),
      ]);
      expect(twice.map(({ status }) => status)).toEqual([200, 200]);
      expect(await linesOf(subject, EAuditAction.Update)).toHaveLength(3);
    });

    it('an action on an older reading is refused (MSG-CHUNG-02, 03)', async () => {
      await done(save(ktt1, subject, subject.bodyOf('Một'), v0));

      expect(await refused(() => move(ktt2, subject, there, v0))).toEqual(
        await changedBy(subject, ktt1.name),
      );
      expect(await refused(() => move(ktt1, subject, there, v0))).toEqual(
        await changedByYou(subject),
      );
      // A stop counts as a change for an edit.
      const v1 = await read(subject);
      await done(move(ktt2, subject, there, v1));
      expect(await refused(() => save(ktt1, subject, subject.bodyOf('Hai'), v1))).toEqual(
        await changedBy(subject, ktt2.name),
      );
    });

    it('two people pressing at once move it once', async () => {
      const replies = await Promise.all([
        move(ktt1, subject, there, v0),
        move(ktt2, subject, there, v0),
      ]);

      expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
      expect(replies.map(({ code }) => code)).toContain(subject.alreadyDone);
      expect(await linesOf(subject, EAuditAction.Update)).toHaveLength(1);
    });

    it('an edit and a move of one reading at once keep one', async () => {
      for (let round = 0; round < RACE_ROUNDS; round += 1) {
        const version = await read(subject);
        const [saved, moved] = await Promise.all([
          save(ktt1, subject, subject.bodyOf(`Một ${round}`), version),
          move(ktt2, subject, there, version),
        ]);
        expect([saved.status, moved.status].sort()).toEqual([200, 409]);
        const [loser, winner] = saved.status === 409 ? [saved, ktt2] : [moved, ktt1];
        expect(refusalOf(loser)).toEqual(await changedBy(subject, winner.name));
        if (moved.status === 200) await done(move(ktt2, subject, back, await read(subject)));
      }
    });
  });

  describe('projects', () => {
    it('TC-07 E39 a save sent again after the customer was merged is still the same save', async () => {
      const [old, kept] = [await customer(`${OWN}CU`), await customer(`${OWN}MOI`)];
      const subject = await addProject(old.id);
      const v0 = await read(subject);
      const body = subject.bodyOf('Một');
      await done(save(ktt1, subject, body, v0));
      await mergeThroughSuggestion(app, kept, old);

      // The form opened before the merge sends the old customer, one opened since the one kept.
      for (const customerPartnerId of [old.id, kept.id]) {
        const again = await quietly(() => save(ktt1, subject, { ...body, customerPartnerId }, v0));
        expect(again.status).toBe(200);
      }
    });

    it('a save that takes the customer away is refused over a newer one, and repeats', async () => {
      const subject = await addProject((await customer(`${OWN}KH`)).id);
      const internal = { ...subject.bodyOf('Nội bộ'), customerPartnerId: null };
      const v0 = await read(subject);
      await done(save(ktt1, subject, internal, v0));

      expect((await quietly(() => save(ktt1, subject, internal, v0))).status).toBe(200);
      expect(await refused(() => save(ktt2, subject, internal, v0))).toEqual(
        await changedBy(subject, ktt1.name),
      );
    });

    it('TC-07 R69 a project deleted at another company is only not found', async () => {
      const subject = await addProject();
      const v0 = await read(subject);
      await done(remove(ktt1, subject, v0));
      const other = await createCompany(app);
      const stranger = await newcomer('Người ngoài', [CHIEF_ACCOUNTANT], {
        ...group.hoanLong,
        id: other.id,
      });

      const reply = await quietly(() => save(stranger, subject, subject.bodyOf('Hai'), v0));

      expect([reply.status, reply.code]).toEqual([404, EApiErrorCode.NotFound]);
    });

    it.each([
      [
        'the role lost the cells "Sửa" and "Xóa"',
        EApiErrorCode.PermissionDenied,
        () =>
          app.prisma.rolePermission.deleteMany({
            where: {
              role: CHIEF_ACCOUNTANT,
              permissionCode: {
                in: [EPermissionAction.Update, EPermissionAction.Delete].map((action) =>
                  composePermissionCode(EAuditModule.Fin02, action),
                ),
              },
            },
          }),
      ],
      [
        'the company stopped',
        EApiErrorCode.CompanyInactive,
        () =>
          app.prisma.company.update({
            where: { id: group.hoanLong.id },
            data: { status: ECompanyStatus.Inactive },
          }),
      ],
    ])('TC-07 R78 %s: refused without a word of who saved it since', async (_why, code, happen) => {
      const subject = await addProject();
      const v0 = await read(subject);
      await done(save(ktt2, subject, subject.bodyOf('Hai'), v0));
      const saved = await app.prisma.project.findUniqueOrThrow({ where: { id: subject.id } });
      await happen();

      for (const reply of [
        await save(ktt1, subject, subject.bodyOf('Một'), v0),
        await move(ktt1, subject, 'close', v0),
        await remove(ktt1, subject, v0),
      ]) {
        expect([reply.status, reply.code]).toEqual([403, code]);
        const told = JSON.stringify(reply.body);
        expect(told).not.toContain(ktt2.name);
        expect(told).not.toContain(await lastLineAt(subject));
      }
      expect(await app.prisma.project.findUniqueOrThrow({ where: { id: subject.id } })).toEqual(
        saved,
      );
      expect(await linesOf(subject)).toHaveLength(2);
    });

    it('TC-07 R76 a sub item gone with its project names who deleted the project', async () => {
      const subject = await addSubItem();
      const { project } = subject;
      const v0 = await read(subject);
      await done(remove(ktt1, project, await read(project)));
      const removed = await removedBy(subject, ktt1.name, project);

      expect(await refused(() => save(ktt2, subject, subject.bodyOf('Hai'), v0))).toEqual(removed);
      expect(await refused(() => move(ktt2, subject, 'deactivate', v0))).toEqual(removed);
      expect(await refused(() => remove(ktt2, subject, v0))).toEqual(removed);
      expect((await quietly(() => remove(ktt1, subject, v0))).status).toBe(204);
      // An id the project never had was not deleted with it.
      const unknown = { ...subject, path: `${project.path}/sub-items/${project.id}` };
      expect((await save(ktt2, unknown, subject.bodyOf('Hai'), v0)).status).toBe(404);
    });

    it('TC-07 R76 a sub item deleted before its project names who deleted the sub item', async () => {
      const subject = await addSubItem();
      const v0 = await read(subject);
      await done(remove(ktt1, subject, v0));
      const removed = await removedBy(subject, ktt1.name);
      await done(remove(ktt2, subject.project, await read(subject.project)));

      expect(await refused(() => save(ktt2, subject, subject.bodyOf('Hai'), v0))).toEqual(removed);
    });

    it('a write of a sub item leaves the version of its project alone', async () => {
      const subject = await addSubItem();
      const version = await read(subject.project);
      await done(save(ktt1, subject, subject.bodyOf('Một'), await read(subject)));

      const { bodyOf } = subject.project;
      expect((await save(ktt2, subject.project, bodyOf('Hai'), version)).status).toBe(200);
    });

    it('TC-07 E41 a repeat of a sub item save stands though its project was closed since', async () => {
      const subject = await addSubItem();
      const v0 = await read(subject);
      const body = { ...subject.bodyOf('Một'), code: 'HM-02' };
      await done(save(ktt1, subject, body, v0));
      await done(move(ktt2, subject.project, 'close', await read(subject.project)));

      expect((await quietly(() => save(ktt1, subject, body, v0))).status).toBe(200);
    });
  });

  describe('voucher types', () => {
    it('TC-08 H54 3b: the save sent again after the warning keeps the version of the form', async () => {
      const subject = await addType();
      const v0 = await read(subject);
      const custom = { ...subject.bodyOf('Tự thiết kế'), isCustomForm: true };
      const anyway = { ...custom, acknowledgeMissingRegulation: true };

      const warned = await refused(() => save(ktt1, subject, custom, v0));
      expect(warned.code).toBe(EApiErrorCode.VoucherTypeRegulationMissing);
      await done(save(ktt1, subject, anyway, v0));

      expect((await quietly(() => save(ktt1, subject, anyway, v0))).status).toBe(200);
      expect(await linesOf(subject, EAuditAction.Update)).toHaveLength(1);
    });

    it('TC-08 E76 3b: a save made while the warning was open is not written over', async () => {
      const subject = await addType();
      const v0 = await read(subject);
      const custom = { ...subject.bodyOf('Tự thiết kế'), isCustomForm: true };
      await refused(() => save(ktt1, subject, custom, v0));
      await done(save(ktt2, subject, subject.bodyOf('Hai'), v0));

      expect(
        await refused(() =>
          save(ktt1, subject, { ...custom, acknowledgeMissingRegulation: true }, v0),
        ),
      ).toEqual(await changedBy(subject, ktt2.name));
    });

    it('TC-08 H54 a new retention sent again is told to the CEOs once', async () => {
      const subject = await addType();
      const v0 = await read(subject);
      const body = { ...subject.bodyOf('Phiếu'), retention: 'PERMANENT' };
      await done(save(ktt1, subject, body, v0));

      expect((await quietly(() => save(ktt1, subject, body, v0))).status).toBe(200);
    });

    it('a change Finny made itself is told without a name', async () => {
      const subject = await addType();
      const v0 = await read(subject);
      await app.prisma.voucherType.update({ where: { id: subject.id }, data: { tt99FormNo: 'X' } });
      await app.prisma.$transaction((tx) =>
        app
          .get(AuditLogService)
          .record(
            tx,
            composeSystemAuditContext(EAuditSource.Setup),
            composeVoucherTypeEntry(
              EAuditAction.Update,
              subject.id,
              { tt99FormNo: null },
              { tt99FormNo: 'X' },
            ),
          ),
      );

      const reply = await refused(() => save(ktt2, subject, subject.bodyOf('Hai'), v0));

      expect([reply.code, reply.mentions]).toEqual([
        RecordChanged,
        [subject.kind, ...subject.names, '', '', await lastLineAt(subject)],
      ]);
    });

    it('TC-08 E81 a stop behind a posting that holds the type too long answers LEDGER_BUSY', async () => {
      const subject = await addType();
      const v0 = await read(subject);
      const letGo = await holdRows(
        app,
        (tx) => tx.$queryRaw`SELECT "id" FROM "voucher_types" WHERE "id" = ${subject.id} FOR SHARE`,
      );

      const busy = await quietly(() => move(ktt1, subject, 'deactivate', v0));
      await letGo();

      expect([busy.status, busy.code]).toEqual([409, EApiErrorCode.LedgerBusy]);
      // The reading is still good: the same press goes through once the posting is done.
      const stopped = await done(move(ktt1, subject, 'deactivate', v0));
      expect(stopped.data).toMatchObject({ status: ECatalogStatus.Inactive });
    });

    it('an edit of a rule leaves the version of its type alone', async () => {
      const { type, ...rule } = await addRule();
      const version = await read(type);
      await done(save(ktt1, rule, rule.bodyOf('Một'), await read(rule)));

      expect((await save(ktt2, type, type.bodyOf('Hai'), version)).status).toBe(200);
    });

    it('TC-08 R67, R69 names the shared rule without a company', async () => {
      const type = await addType();
      const reply = await app.api.get(type.path, by(ktt1));
      const [shared] = detailSchema.parse(reply.data).attachmentRules;
      const rule = ruleOf(type, shared?.id ?? '', '');
      const v0 = await read(rule);
      expect(shared?.updatedAt).toBe(v0);
      await done(save(ktt1, rule, rule.bodyOf('Một'), v0));

      expect(await refused(() => save(ktt2, rule, rule.bodyOf('Hai'), v0))).toEqual(
        await changedBy(rule, ktt1.name),
      );
      expect(await refused(() => remove(ktt2, rule, v0))).toEqual(await changedBy(rule, ktt1.name));
      const v1 = await read(rule);
      const kept = await refused(() => remove(ktt2, rule, v1));
      expect(kept.code).toBe(EApiErrorCode.VoucherAttachmentRuleShared);
    });

    it('TC-08 R70 a rule gone with its type still names the type and the company', async () => {
      const { type, ...rule } = await addRule();
      const v0 = await read(rule);
      await done(remove(ktt1, type, await read(type)));

      expect(await refused(() => save(ktt2, rule, rule.bodyOf('Hai'), v0))).toEqual(
        await removedBy(rule, ktt1.name),
      );
      expect((await quietly(() => remove(ktt1, rule, v0))).status).toBe(204);
    });
  });
});
