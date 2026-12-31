import { randomUUID } from 'node:crypto';
import {
  AUDIT_SHARED_COMPANY,
  AUDIT_SYSTEM_ACTOR,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditRecordAccess,
  EAuditSource,
  IAuditLogDetail,
  IAuditLogFilterOptions,
  IAuditLogRow,
} from '@finny/shared';
import { Prisma, UserStatus } from '@prisma/client';
import { z } from 'zod';
import { AuditLogService, IAuditEntry } from '../src/modules/audit-log/audit-log.service';
import { IGroup, ISession, openSession, setUpGroup } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { pageMetaSchema } from './support/schemas';

const rowSchema = z.strictObject({
  seq: z.number().int().positive(),
  occurredAt: z.iso.datetime(),
  companyId: z.string().nullable(),
  companyName: z.string().nullable(),
  actorId: z.string().nullable(),
  actorName: z.string().nullable(),
  action: z.string(),
  module: z.string().nullable(),
  objectType: z.string(),
  objectId: z.string().nullable(),
  objectLabel: z.string().nullable(),
}) satisfies z.ZodType<IAuditLogRow>;

const pageSchema = z.strictObject({
  success: z.literal(true),
  data: z.array(rowSchema),
  meta: pageMetaSchema,
});

const detailSchema = rowSchema.extend({
  relatedCompanyNames: z.array(z.string()),
  ip: z.string().nullable(),
  userAgent: z.string().nullable(),
  traceId: z.string().nullable(),
  source: z.enum(EAuditSource),
  values: z
    .array(
      z.strictObject({
        key: z.string(),
        before: z.union([z.string(), z.number(), z.boolean()]).nullable(),
        after: z.union([z.string(), z.number(), z.boolean()]).nullable(),
        isChanged: z.boolean(),
      }),
    )
    .nullable(),
  areValuesHidden: z.boolean(),
  recordAccess: z.enum(EAuditRecordAccess),
}) satisfies z.ZodType<IAuditLogDetail>;

const optionsSchema = z.strictObject({
  companies: z.array(z.strictObject({ id: z.string(), name: z.string() })),
  actors: z.array(z.strictObject({ id: z.string(), name: z.string(), isLocked: z.boolean() })),
  objectTypes: z.array(z.string()),
}) satisfies z.ZodType<IAuditLogFilterOptions>;

/** 12/01/2027 in Vietnam: the seven days of the screen are 06/01 to 12/01. */
const WEEK = 'from=2027-01-06&to=2027-01-12';
const at = (instant: string): Date => new Date(instant);
const NOON = at('2027-01-08T05:00:00.000Z');

interface ILine {
  occurredAt?: Date;
  companyId?: string | null;
  relatedCompanyIds?: string[];
  actorId?: string | null;
  runBy?: string | null;
  action?: EAuditAction;
  module?: EAuditModule | null;
  objectType?: EAuditObjectType;
  objectId?: string | null;
  objectLabel?: string | null;
  traceId?: string | null;
  source?: EAuditSource;
}

describe('FIN-21 UC-02: the list of the audit log', () => {
  let app: ITestApp;
  let group: IGroup;
  /** Holds the View cell of FIN-21 at Hoàn Long only. */
  let ceo: ISession;
  /** Holds it at Mindra only. */
  let director: ISession;

  beforeAll(async () => {
    app = await startApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    ceo = await openSession(app, group.people.ceoHoanLong.email);
    director = await openSession(app, group.people.directorMindra.email);
  });

  /**
   * A line at a moment of the test's choosing, numbered after the last one. Its hash is not that
   * of the chain: nothing here checks the chain.
   */
  const writeLine = async (line: ILine = {}): Promise<number> => {
    const { lastSeq: seq } = await app.prisma.auditLogHead.update({
      where: { id: 1 },
      data: { lastSeq: { increment: 1 } },
      select: { lastSeq: true },
    });
    await app.prisma.auditLog.create({
      data: {
        seq,
        occurredAt: line.occurredAt ?? NOON,
        companyId: line.companyId === undefined ? group.hoanLong.id : line.companyId,
        relatedCompanyIds: line.relatedCompanyIds ?? [],
        actorId: line.actorId === undefined ? group.people.chiefAccountant.id : line.actorId,
        runBy: line.runBy ?? null,
        action: line.action ?? EAuditAction.Update,
        module: line.module === undefined ? EAuditModule.Fin03 : line.module,
        objectType: line.objectType ?? EAuditObjectType.Partner,
        objectId: line.objectId === undefined ? randomUUID() : line.objectId,
        objectLabel: line.objectLabel === undefined ? 'DT00125 Công ty Minh An' : line.objectLabel,
        before: Prisma.DbNull,
        after: Prisma.DbNull,
        traceId: line.traceId ?? randomUUID(),
        source: line.source ?? EAuditSource.User,
        hash: '0'.repeat(64),
      },
    });
    return seq;
  };

  const pageOf = async (session: ISession, query: string) => {
    const reply = await app.api.get(`/audit-logs?${query}`, { token: session.token });
    expect(reply.status).toBe(200);
    return pageSchema.parse(reply.body);
  };
  const seqsOf = async (session: ISession, query: string): Promise<number[]> =>
    (await pageOf(session, query)).data.map(({ seq }) => seq);
  /** The lines the setup and the logins of `beforeEach` wrote are outside the week of the tests. */
  const weekOf = (session: ISession, query = ''): Promise<number[]> =>
    seqsOf(session, `${WEEK}${query}`);

  describe('the page (steps 1 and 2)', () => {
    it('shows the lines of the range newest first, 50 a page, without their hash (H02, E05)', async () => {
      const seqs: number[] = [];
      for (let index = 0; index < 51; index += 1) {
        seqs.push(await writeLine({ occurredAt: at(`2027-01-07T0${index % 10}:00:00.000Z`) }));
      }
      await writeLine({ occurredAt: at('2027-01-05T03:00:00.000Z') });

      const first = await pageOf(ceo, WEEK);
      const second = await pageOf(ceo, `${WEEK}&page=2`);

      expect(first.meta).toMatchObject({ total: 51, limit: 50, totalPages: 2 });
      expect(first.data).toHaveLength(50);
      expect(second.data).toHaveLength(1);
      const times = first.data.map(({ occurredAt }) => occurredAt);
      expect(times).toEqual([...times].sort().reverse());
      expect(new Set([...first.data, ...second.data].map(({ seq }) => seq))).toEqual(new Set(seqs));
    });

    it('answers an empty page after the last one (E05)', async () => {
      await writeLine();

      const page = await pageOf(ceo, `${WEEK}&page=2`);

      expect(page.data).toEqual([]);
      expect(page.meta.total).toBe(1);
    });

    it('names the company, the actor and the record of a line (H03, H05, H06, H07)', async () => {
      const own = await writeLine();
      const shared = await writeLine({
        companyId: null,
        actorId: null,
        objectId: null,
        objectLabel: null,
      });
      const command = await writeLine({
        actorId: null,
        runBy: 'Trưởng nhóm, văn bản 05/2027/VB-HL',
      });

      const { data } = await pageOf(ceo, WEEK);
      const line = (seq: number) => data.find((row) => row.seq === seq);

      expect(line(own)).toMatchObject({
        companyName: group.hoanLong.shortName ?? group.hoanLong.name,
        actorName: group.people.chiefAccountant.name,
        objectLabel: 'DT00125 Công ty Minh An',
      });
      expect(line(shared)).toMatchObject({ companyName: null, actorName: null, objectLabel: null });
      expect(line(command)?.actorName).toBe('Trưởng nhóm, văn bản 05/2027/VB-HL');
    });

    it('counts the days in Vietnam time (E02, E03)', async () => {
      const firstMoment = await writeLine({ occurredAt: at('2027-01-05T17:00:00.000Z') });
      await writeLine({ occurredAt: at('2027-01-05T16:59:59.000Z') });
      const lastMoment = await writeLine({ occurredAt: at('2027-01-12T16:59:59.000Z') });
      await writeLine({ occurredAt: at('2027-01-12T17:00:00.000Z') });

      expect(new Set(await weekOf(ceo))).toEqual(new Set([firstMoment, lastMoment]));
    });

    it('refuses more than 50 lines a page (E06)', async () => {
      const reply = await app.api.get(`/audit-logs?${WEEK}&limit=51`, { token: ceo.token });

      expect(reply.status).toBe(400);
    });
  });

  describe('the ten filters (table "Điều kiện lọc nhật ký")', () => {
    it('1. keeps to the days asked (H18)', async () => {
      const inside = await writeLine({ occurredAt: at('2027-01-06T03:00:00.000Z') });
      await writeLine({ occurredAt: at('2027-01-07T03:00:00.000Z') });

      expect(await seqsOf(ceo, 'from=2027-01-06&to=2027-01-06')).toEqual([inside]);
    });

    it('2. finds the lines of a company with those about an account that held a role there (H20, H21)', async () => {
      const own = await writeLine();
      const related = await writeLine({ companyId: null, relatedCompanyIds: [group.hoanLong.id] });
      const shared = await writeLine({ companyId: null });

      expect(new Set(await weekOf(ceo, `&companyId=${group.hoanLong.id}`))).toEqual(
        new Set([own, related]),
      );
      expect(new Set(await weekOf(ceo, `&companyId=${AUDIT_SHARED_COMPANY}`))).toEqual(
        new Set([related, shared]),
      );
    });

    it('3. finds the lines of one person, or those of the system (H23, H24, E26)', async () => {
      const locked = group.people.salesHead;
      await app.prisma.user.update({
        where: { id: locked.id },
        data: { status: UserStatus.LOCKED },
      });
      const byLocked = await writeLine({ actorId: locked.id });
      const bySystem = await writeLine({ actorId: null });
      await writeLine();

      expect(await weekOf(ceo, `&actorId=${locked.id}`)).toEqual([byLocked]);
      expect(await weekOf(ceo, `&actorId=${AUDIT_SYSTEM_ACTOR}`)).toEqual([bySystem]);
    });

    it('4, 5, 6 and 10. find by module, action, kind of record and source (H25, H26, H27, H31, H32)', async () => {
      const posted = await writeLine({
        module: EAuditModule.Fin13,
        action: EAuditAction.Post,
        objectType: EAuditObjectType.JournalEntry,
        objectLabel: 'BT-2027-00012',
      });
      const seeded = await writeLine({ source: EAuditSource.Setup });
      await writeLine();

      expect(await weekOf(ceo, `&module=${EAuditModule.Fin13}`)).toEqual([posted]);
      expect(await weekOf(ceo, `&action=${EAuditAction.Post}`)).toEqual([posted]);
      expect(await weekOf(ceo, `&objectType=${EAuditObjectType.JournalEntry}`)).toEqual([posted]);
      expect(await weekOf(ceo, `&source=${EAuditSource.Setup}`)).toEqual([seeded]);
      expect(
        await weekOf(ceo, `&module=${EAuditModule.Fin13}&action=${EAuditAction.Update}`),
      ).toEqual([]);
    });

    it('7. finds every line of one operation by its whole trace id, none by a part (H28, E11)', async () => {
      const traceId = '7f3a9c21-0000-4000-8000-000000000001';
      const lines = [await writeLine({ traceId }), await writeLine({ traceId })];
      await writeLine();

      expect(new Set(await weekOf(ceo, `&traceId=${traceId}`))).toEqual(new Set(lines));
      expect(await weekOf(ceo, '&traceId=7f3a9c21')).toEqual([]);
    });

    it('8. finds by part of the label, whatever its case and marks, hyphens kept (H29, E13 to E19)', async () => {
      const entry = await writeLine({
        objectType: EAuditObjectType.JournalEntry,
        objectLabel: 'BT-2027-00012',
      });
      const role = await writeLine({ objectType: EAuditObjectType.Role, objectLabel: 'Nhân viên' });
      const partner = await writeLine({ action: EAuditAction.Delete });
      const subject = (text: string) => weekOf(ceo, `&subject=${encodeURIComponent(text)}`);

      expect(await subject('BT-2027-00012')).toEqual([entry]);
      expect(await subject('2027-00012')).toEqual([entry]);
      expect(await subject('BT202700012')).toEqual([]);
      expect(await subject('dt00125')).toEqual([partner]);
      expect(await subject('nhan vien')).toEqual([role]);
      expect(await subject('  DT00125  ')).toEqual([partner]);
      expect(await subject('%')).toEqual([]);
      expect(await subject('_')).toEqual([]);
    });

    it('9. finds one line by its number and leaves the other filters aside (H30, E20, E22, R16)', async () => {
      const line = await writeLine({ occurredAt: at('2026-06-01T03:00:00.000Z') });

      expect(await seqsOf(ceo, `seq=${line}`)).toEqual([line]);
      expect(await seqsOf(ceo, `seq=000${line}&${WEEK}&module=${EAuditModule.Fin13}`)).toEqual([
        line,
      ]);
      expect(await seqsOf(ceo, `seq=${line + 1000}`)).toEqual([]);
      expect(await seqsOf(ceo, `seq=${'9'.repeat(18)}`)).toEqual([]);
    });

    it.each([
      [
        'a range that runs backwards (R17)',
        'from=2027-01-13&to=2027-01-12',
        EApiErrorCode.AuditLogRangeInvalid,
      ],
      ['a missing last day (R18)', 'from=2027-01-06', EApiErrorCode.AuditLogRangeInvalid],
      ['no day at all (R18)', '', EApiErrorCode.AuditLogRangeInvalid],
      [
        'a trace id over 64 characters (R20)',
        `${WEEK}&traceId=${'a'.repeat(65)}`,
        EApiErrorCode.AuditLogFilterTooLong,
      ],
      [
        'a search over 100 characters (R21)',
        `${WEEK}&subject=${'a'.repeat(101)}`,
        EApiErrorCode.AuditLogFilterTooLong,
      ],
      [
        'a day that does not exist (R19)',
        'from=2027-02-31&to=2027-03-01',
        EApiErrorCode.ValidationFailed,
      ],
      ['a line number of zero (R22)', 'seq=0', EApiErrorCode.ValidationFailed],
      ['a line number with a letter (R22)', 'seq=12a', EApiErrorCode.ValidationFailed],
      ['a module that is not one (R23)', `${WEEK}&module=FIN-99`, EApiErrorCode.ValidationFailed],
      ['a column that does not sort (R05)', `${WEEK}&sort=hash`, EApiErrorCode.ValidationFailed],
    ])('refuses %s', async (_what, query, code) => {
      const reply = await app.api.get(`/audit-logs?${query}`, { token: ceo.token });

      expect(reply.status).toBe(400);
      expect(reply.body).toMatchObject({ success: false, code });
    });
  });

  describe('the order (decided by the owner, 30/12/2026)', () => {
    it('sorts by time both ways (H10)', async () => {
      const early = await writeLine({ occurredAt: at('2027-01-06T03:00:00.000Z') });
      const late = await writeLine({ occurredAt: at('2027-01-09T03:00:00.000Z') });

      expect(await weekOf(ceo, '&sort=occurredAt&direction=asc')).toEqual([early, late]);
      expect(await weekOf(ceo, '&sort=occurredAt&direction=desc')).toEqual([late, early]);
    });

    it('sorts by the Vietnamese name of the action, the newest first among equals (H13, E01)', async () => {
      const deleted = await writeLine({ action: EAuditAction.Delete });
      const posted = await writeLine({ action: EAuditAction.Post });
      const created = await writeLine({ action: EAuditAction.Create });
      const createdLater = await writeLine({ action: EAuditAction.Create });

      // Ghi sổ, Thêm, Thêm, Xóa.
      expect(await weekOf(ceo, '&sort=action&direction=asc')).toEqual([
        posted,
        createdLater,
        created,
        deleted,
      ]);
    });

    it('sorts by company, actor, module, kind of record and label, an empty cell last going up (H11, H12, H14, H15, H16)', async () => {
      const own = await writeLine({ objectLabel: 'B' });
      const shared = await writeLine({
        companyId: null,
        actorId: null,
        module: null,
        objectType: EAuditObjectType.User,
        objectId: null,
        objectLabel: null,
      });
      const both = new Set([own, shared]);

      for (const sort of ['company', 'actor', 'module', 'objectType', 'subject']) {
        const up = await weekOf(ceo, `&sort=${sort}&direction=asc`);
        const down = await weekOf(ceo, `&sort=${sort}&direction=desc`);
        expect(new Set(up)).toEqual(both);
        expect(down).toEqual([...up].reverse());
      }
      expect(await weekOf(ceo, '&sort=subject&direction=asc')).toEqual([own, shared]);
      expect(await weekOf(ceo, '&sort=module&direction=asc')).toEqual([own, shared]);
    });
  });

  describe('the label of the record (D3)', () => {
    it('keeps on each line the name the record had when the line was written (H07, E46)', async () => {
      const audit = app.get(AuditLogService);
      const company = await app.prisma.company.create({
        data: { code: 'C-OLD', name: 'Minh An', parentCompanyId: group.hoanLong.id },
        select: { id: true },
      });
      const context = {
        source: EAuditSource.User,
        actorId: group.people.chiefAccountant.id,
        companyId: group.hoanLong.id,
        ip: null,
        userAgent: null,
        traceId: randomUUID(),
        runBy: null,
      };
      const entry = {
        action: EAuditAction.Update,
        module: EAuditModule.Fin01,
        objectType: EAuditObjectType.Company,
        objectId: company.id,
        companyId: group.hoanLong.id,
      };
      await app.prisma.$transaction((tx) => audit.record(tx, context, entry));
      await app.prisma.$transaction(async (tx) => {
        await tx.company.update({ where: { id: company.id }, data: { name: 'Minh An Phát' } });
        await audit.record(tx, context, entry);
      });

      const lines = await app.prisma.auditLog.findMany({
        where: { objectId: company.id },
        orderBy: { seq: 'asc' },
        select: { objectLabel: true },
      });

      expect(lines.map(({ objectLabel }) => objectLabel)).toEqual([
        'C-OLD Minh An',
        'C-OLD Minh An Phát',
      ]);
    });

    it('names the record of a line written before labels by its name of today, and does not find it (E47)', async () => {
      const line = await writeLine({
        objectType: EAuditObjectType.Company,
        objectId: group.mindra.id,
        objectLabel: null,
      });

      const [row] = (await pageOf(ceo, `seq=${line}`)).data;

      expect(row?.objectLabel).toBe(`${group.mindra.code} ${group.mindra.name}`);
      expect(await weekOf(ceo, `&subject=${group.mindra.code}`)).toEqual([]);
    });
  });

  describe('what a viewer may see (A1, QT-10 c)', () => {
    it('shows the lines of the companies where the viewer holds View, and the shared ones (R43)', async () => {
      const ofHoanLong = await writeLine();
      const ofMindra = await writeLine({ companyId: group.mindra.id });
      const shared = await writeLine({ companyId: null });

      expect(new Set(await weekOf(ceo))).toEqual(new Set([ofHoanLong, shared]));
      expect(new Set(await weekOf(director))).toEqual(new Set([ofMindra, shared]));
    });

    it('never finds a line of another company, by any filter, number, header or order (R45, R46, R48, R49)', async () => {
      const ofMindra = await writeLine({ companyId: group.mindra.id });

      expect(await weekOf(ceo, `&companyId=${group.mindra.id}`)).toEqual([]);
      expect(await seqsOf(ceo, `seq=${ofMindra}`)).toEqual([]);
      for (const sort of [
        'occurredAt',
        'company',
        'actor',
        'action',
        'module',
        'objectType',
        'subject',
      ]) {
        expect((await pageOf(ceo, `${WEEK}&sort=${sort}`)).meta.total).toBe(0);
      }
      const reply = await app.api.get(`/audit-logs?${WEEK}`, {
        token: ceo.token,
        companyId: group.mindra.id,
      });
      expect(pageSchema.parse(reply.body).data).toEqual([]);
    });

    it('offers the companies and the accounts of the viewer only (H19, H22, H27, R57)', async () => {
      const { salesHead, chiefAccountant, strategyHead } = group.people;
      await app.prisma.user.update({
        where: { id: salesHead.id },
        data: { status: UserStatus.LOCKED },
      });
      await writeLine({ actorId: chiefAccountant.id });
      await writeLine({
        companyId: null,
        actorId: strategyHead.id,
        objectType: EAuditObjectType.User,
      });

      const reply = await app.api.get('/audit-logs/filter-options', { token: ceo.token });
      const options = optionsSchema.parse(reply.data);

      expect(options.companies.map(({ id }) => id)).toEqual([group.hoanLong.id]);
      const ids = options.actors.map(({ id }) => id);
      expect(ids).toContain(chiefAccountant.id);
      expect(ids).toContain(salesHead.id);
      expect(options.actors.find(({ id }) => id === salesHead.id)?.isLocked).toBe(true);
      expect(ids).not.toContain(group.people.directorMindra.id);
      expect(options.objectTypes).toEqual(expect.arrayContaining(['PARTNER', 'USER']));
      expect(options.objectTypes).not.toContain('JOURNAL_ENTRY');
    });
  });

  describe('one line (step 5, A2, E5)', () => {
    const detailOf = async (session: ISession, seq: number) => {
      const reply = await app.api.get(`/audit-logs/${seq}`, { token: session.token });
      expect(reply.status).toBe(200);
      return detailSchema.parse(reply.data);
    };
    /** A line written the way a service writes it, so its values are stored as the log stores them. */
    const record = async (entry: Partial<IAuditEntry>): Promise<number> => {
      await app.prisma.$transaction((tx) =>
        app.get(AuditLogService).record(
          tx,
          {
            source: EAuditSource.User,
            actorId: group.people.chiefAccountant.id,
            companyId: group.hoanLong.id,
            ip: '113.190.25.14',
            userAgent: 'Chrome on Windows',
            traceId: randomUUID(),
            runBy: null,
          },
          {
            action: EAuditAction.Update,
            module: EAuditModule.Fin21,
            objectType: EAuditObjectType.Company,
            objectId: group.hoanLong.id,
            companyId: group.hoanLong.id,
            ...entry,
          },
        ),
      );
      const last = await app.prisma.auditLog.findFirstOrThrow({ orderBy: { seq: 'desc' } });
      return last.seq;
    };

    it('answers every field but the hash, the changed field marked (H40, H45)', async () => {
      const seq = await record({
        before: { name: 'A', code: 'HL' },
        after: { name: 'B', code: 'HL' },
      });

      const detail = await detailOf(ceo, seq);

      expect(detail).toMatchObject({
        seq,
        ip: '113.190.25.14',
        userAgent: 'Chrome on Windows',
        source: EAuditSource.User,
        areValuesHidden: false,
        recordAccess: 'OPEN',
      });
      expect(detail.values).toEqual([
        // In the order the database stores the keys of a line.
        { key: 'code', before: 'HL', after: 'HL', isChanged: false },
        { key: 'name', before: 'A', after: 'B', isChanged: true },
      ]);
    });

    it('shows the last four digits of a personal number, never the number or its stored form (H52, E29)', async () => {
      const seq = await record({
        objectType: EAuditObjectType.Employee,
        objectId: randomUUID(),
        before: { citizenId: '001099012345' },
        after: { citizenId: '001099019999' },
      });

      const reply = await app.api.get(`/audit-logs/${seq}`, { token: ceo.token });
      const detail = detailSchema.parse(reply.data);
      const stored = await app.prisma.auditLog.findUniqueOrThrow({ where: { seq } });

      expect(detail.values).toEqual([
        { key: 'citizenId', before: '********2345', after: '********9999', isChanged: true },
      ]);
      const body = JSON.stringify(reply.body);
      expect(body).not.toContain('001099012345');
      expect(body).not.toContain(JSON.stringify((stored.after as { citizenId: string }).citizenId));
    });

    it('leaves a side empty for a line "Thêm" or "Xóa", and has no table for a login (H46, H47, H48)', async () => {
      const added = await record({ action: EAuditAction.Create, after: { name: 'B' } });
      const removed = await record({ action: EAuditAction.Delete, before: { name: 'B' } });
      const login = await writeLine({ action: EAuditAction.Login, module: null, objectId: null });

      expect((await detailOf(ceo, added)).values).toEqual([
        { key: 'name', before: null, after: 'B', isChanged: true },
      ]);
      const deletion = await detailOf(ceo, removed);
      expect(deletion.values).toEqual([{ key: 'name', before: 'B', after: null, isChanged: true }]);
      expect(deletion.recordAccess).toBe('DELETED');
      expect((await detailOf(ceo, login)).values).toBeNull();
    });

    it('hides the values of a module the viewer may not View, and shows the rest (R26)', async () => {
      // The chief accountant holds no View cell of FIN-01 (quy-tac.md, QT-11 a, the example).
      const chief = await openSession(app, group.people.chiefAccountant.email, {
        companyId: group.hoanLong.id,
      });
      const seq = await record({
        module: EAuditModule.Fin01,
        before: { name: 'A' },
        after: { name: 'B' },
      });

      const detail = await detailOf(chief, seq);

      expect(detail).toMatchObject({
        values: null,
        areValuesHidden: true,
        recordAccess: 'FORBIDDEN',
      });
      expect(detail.actorName).toBe(group.people.chiefAccountant.name);
      expect((await detailOf(ceo, seq)).areValuesHidden).toBe(false);
    });

    it('answers a line of another company like a line that does not exist (R32, R47)', async () => {
      const ofMindra = await writeLine({ companyId: group.mindra.id });
      const missing = await app.api.get('/audit-logs/2000000000', { token: ceo.token });
      const hidden = await app.api.get(`/audit-logs/${ofMindra}`, { token: ceo.token });

      expect(hidden.status).toBe(404);
      expect(missing.status).toBe(404);
      expect(hidden.body).toMatchObject({ code: (missing.body as { code: string }).code });
      expect((await app.api.get('/audit-logs/9999999999', { token: ceo.token })).status).toBe(404);
    });
  });
});
