import { randomUUID } from 'node:crypto';
import { PassThrough } from 'node:stream';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditExportStatus,
  EAuditModule,
  EAuditObjectType,
  EAuditScreen,
  EAuditSource,
  IAuditExport,
  IAuditExportCount,
  IDEMPOTENCY_KEY_HEADER,
  WORKING_COMPANY_HEADER,
} from '@finny/shared';
import { AuditExportStatus, Prisma } from '@prisma/client';
import readXlsxFile from 'read-excel-file/node';
import { z } from 'zod';
import { AuditExportLimits } from '../src/modules/audit-log/audit-export-limits';
import { AuditExportRunnerService } from '../src/modules/audit-log/audit-export-runner.service';
import { AUDIT_EXPORT_COLUMNS } from '../src/modules/audit-log/audit-export-sheet.rules';
import { RetentionJobService } from '../src/modules/scheduler/retention-job.service';
import { FileStorageService } from '../src/storage/file-storage.service';
import { IGroup, ISession, openSession, setUpGroup } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { breakAuditLog, repairAuditLog } from './support/audit-log';
import { resetDatabase } from './support/database';
import { deactivate } from './support/resigned';

const countSchema = z.strictObject({
  count: z.number().int().nonnegative(),
  upToSeq: z.number().int().positive().nullable(),
}) satisfies z.ZodType<IAuditExportCount>;

const exportSchema = z.strictObject({
  id: z.uuid(),
  status: z.enum(EAuditExportStatus),
  rowCount: z.number().int().positive().nullable(),
}) satisfies z.ZodType<IAuditExport>;

/** 12/01/2027 in Vietnam: the seven days of the screen are 06/01 to 12/01. */
const WEEK = { from: '2027-01-06', to: '2027-01-12' };
const WEEK_QUERY = 'from=2027-01-06&to=2027-01-12';
const NOON = new Date('2027-01-08T05:00:00.000Z');
/** The rows above the names of the columns when two filters are in use. */
const HEAD_ROWS = 10;

interface ILine {
  occurredAt?: Date;
  companyId?: string | null;
  action?: EAuditAction;
  module?: EAuditModule | null;
  objectType?: EAuditObjectType;
  objectLabel?: string | null;
  before?: Prisma.InputJsonValue;
  after?: Prisma.InputJsonValue;
}

describe('FIN-21 UC-04: the export of the audit log', () => {
  let app: ITestApp;
  let group: IGroup;
  /** Holds the View and the Export cells of FIN-21. */
  let chief: ISession;
  let limits: AuditExportLimits;
  let runner: AuditExportRunnerService;
  const defaults = new AuditExportLimits();

  beforeAll(async () => {
    app = await startApp();
    limits = app.get(AuditExportLimits);
    runner = app.get(AuditExportRunnerService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await runner.idle();
    Object.assign(limits, defaults);
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    chief = await openSession(app, group.people.chiefAccountant.email);
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await repairAuditLog(app);
  });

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
        actorId: group.people.chiefAccountant.id,
        action: line.action ?? EAuditAction.Update,
        module: line.module === undefined ? EAuditModule.Fin03 : line.module,
        objectType: line.objectType ?? EAuditObjectType.Partner,
        objectId: randomUUID(),
        objectLabel: line.objectLabel === undefined ? 'DT00125 Công ty Minh An' : line.objectLabel,
        before: line.before ?? Prisma.DbNull,
        after: line.after ?? Prisma.DbNull,
        traceId: randomUUID(),
        source: EAuditSource.User,
        hash: '0'.repeat(64),
      },
    });
    return seq;
  };

  const writeLines = async (count: number): Promise<number[]> => {
    const seqs: number[] = [];
    for (let index = 0; index < count; index += 1) {
      seqs.push(await writeLine());
    }
    return seqs;
  };

  const countOf = async (session: ISession, query = WEEK_QUERY): Promise<IAuditExportCount> => {
    const reply = await app.api.get(`/audit-logs/export/count?${query}`, { token: session.token });
    expect(reply.status).toBe(200);
    return countSchema.parse(reply.data);
  };

  const ask = (
    session: ISession,
    upToSeq: number,
    filter: Record<string, unknown> = WEEK,
    key?: string,
  ) =>
    app.api.post('/audit-logs/exports', {
      token: session.token,
      companyId: session.companyId,
      body: { filter, upToSeq },
      headers: key ? { [IDEMPOTENCY_KEY_HEADER]: key } : undefined,
    });

  const statusOf = async (session: ISession, id: string): Promise<IAuditExport> => {
    const reply = await app.api.get(`/audit-logs/exports/${id}`, { token: session.token });
    expect(reply.status).toBe(200);
    return exportSchema.parse(reply.data);
  };

  const download = (session: ISession, id: string): Promise<Response> =>
    fetch(`${app.baseUrl}/audit-logs/exports/${id}/file`, {
      headers: {
        Authorization: `Bearer ${session.token}`,
        [WORKING_COMPANY_HEADER]: session.companyId,
      },
    });

  /** Counts, asks, waits for the file and reads it: the rows of the sheet. */
  const exportOf = async (
    session: ISession,
    filter: Record<string, unknown> = WEEK,
  ): Promise<{ id: string; rows: unknown[][]; fileName: string }> => {
    const query = new URLSearchParams(filter as Record<string, string>).toString();
    const { upToSeq } = await countOf(session, query);
    const made = await ask(session, upToSeq ?? 1, filter);
    expect(made.status).toBe(202);
    const { id } = exportSchema.parse(made.data);
    await runner.idle();
    expect((await statusOf(session, id)).status).toBe(EAuditExportStatus.Ready);
    const file = await download(session, id);
    expect(file.status).toBe(200);
    const [sheet] = await readXlsxFile(Buffer.from(await file.arrayBuffer()));
    const name = decodeURIComponent(
      /filename\*=UTF-8''(.+)$/.exec(file.headers.get('content-disposition') ?? '')?.[1] ?? '',
    );
    // The reader pads every row to the widest one: the empty cells at the end are not in the file.
    const rows = ((sheet?.data ?? []) as unknown[][]).map((row) => {
      const last = row.findLastIndex((cell) => cell !== null);
      return row.slice(0, last + 1);
    });
    return { id, rows, fileName: name };
  };

  const exportLines = () =>
    app.prisma.auditLog.findMany({
      where: { action: EAuditAction.Export },
      orderBy: { seq: 'asc' },
      select: {
        module: true,
        objectType: true,
        companyId: true,
        actorId: true,
        before: true,
        after: true,
      },
    });
  const rejectionsOf = (userId: string): Promise<number> =>
    app.prisma.auditLog.count({ where: { action: EAuditAction.Rejected, actorId: userId } });
  const exportRows = (): Promise<number> => app.prisma.auditExport.count();

  describe('the count of the dialog (steps 1 and 2)', () => {
    it('counts the lines under the filters and names the newest, writing nothing (H01, E01)', async () => {
      const seqs = await writeLines(8);
      const before = await app.prisma.auditLog.count();

      expect(await countOf(chief)).toEqual({ count: 8, upToSeq: seqs.at(-1) });
      expect(await countOf(chief, `seq=${seqs[0]}`)).toEqual({ count: 1, upToSeq: seqs[0] });
      expect(await app.prisma.auditLog.count()).toBe(before);
      expect(await exportRows()).toBe(0);
    });

    it('counts nothing when no line matches (R01)', async () => {
      expect(await countOf(chief)).toEqual({ count: 0, upToSeq: null });
    });

    it('stops counting one past the most a file holds (E02, R02)', async () => {
      limits.maxRows = 5;
      await writeLines(5);
      expect((await countOf(chief)).count).toBe(5);

      await writeLines(3);
      expect((await countOf(chief)).count).toBe(6);
    });

    it('refuses the filters the list refuses, with the same codes (R16)', async () => {
      const get = (query: string) =>
        app.api.get(`/audit-logs/export/count?${query}`, { token: chief.token });

      expect((await get('from=2027-01-12&to=2027-01-06')).code).toBe(
        EApiErrorCode.AuditLogRangeInvalid,
      );
      expect((await get('from=2027-02-31&to=2027-03-01')).status).toBe(400);
      expect((await get(`${WEEK_QUERY}&traceId=${'a'.repeat(65)}`)).code).toBe(
        EApiErrorCode.AuditLogFilterTooLong,
      );
      const sent = await ask(chief, 1, { from: '2027-01-12', to: '2027-01-06' });
      expect(sent.code).toBe(EApiErrorCode.AuditLogRangeInvalid);
      expect(await exportRows()).toBe(0);
    });
  });

  describe('the file (steps 4 and 5)', () => {
    it('holds the head, the columns and every line newest first, under an English name (H03, H15, H40, H41, E61)', async () => {
      const seqs = await writeLines(8);

      const { rows, fileName } = await exportOf(chief, { ...WEEK, module: EAuditModule.Fin03 });

      expect(fileName).toBe('Audit log 06-01-2027 to 12-01-2027.xlsx');
      expect(rows[0]).toEqual(['Nhật ký truy cập']);
      expect(rows.slice(2, 5)).toEqual([
        ['Từ ngày', '06/01/2027'],
        ['Đến ngày', '12/01/2027'],
        ['Phân hệ', 'Danh bạ đối tác'],
      ]);
      expect(rows[5]).toEqual(['Người xuất', group.people.chiefAccountant.name]);
      expect(rows[7]).toEqual(['Số dòng', 8]);
      expect(rows[8]).toEqual(['Số thứ tự nhỏ nhất', seqs[0]]);
      expect(rows[9]).toEqual(['Số thứ tự lớn nhất', seqs.at(-1)]);
      expect(rows[HEAD_ROWS + 1]).toEqual([...AUDIT_EXPORT_COLUMNS]);
      const lines = rows.slice(HEAD_ROWS + 2);
      expect(lines.map((line) => line[1])).toEqual([...seqs].reverse());
      expect(lines[0]?.slice(0, 8)).toEqual([
        '08/01/2027 12:00:00',
        seqs.at(-1),
        expect.any(String),
        group.people.chiefAccountant.name,
        'Sửa',
        'Danh bạ đối tác',
        'Đối tác',
        'DT00125 Công ty Minh An',
      ]);
    });

    it('holds every line that matches, not a page of them (H13)', async () => {
      await writeLines(120);

      const { rows } = await exportOf(chief);

      expect(rows.slice(HEAD_ROWS + 1)).toHaveLength(120);
    });

    it('names the one line asked for by its number (H23, E55)', async () => {
      const [first] = await writeLines(3);

      const { rows, fileName } = await exportOf(chief, { seq: String(first) });

      expect(fileName).toBe(`Audit log no. ${first}.xlsx`);
      expect(rows[2]).toEqual(['Số thứ tự', String(first)]);
      expect(rows.at(-1)?.[1]).toBe(first);
    });

    it('writes the values a field a line, and leaves them empty where the exporter may not View the module (H16, H17, H20)', async () => {
      await writeLine({
        before: { creditDays: 30, name: 'Minh An' },
        after: { creditDays: 45, name: 'Minh An' },
      });
      await writeLine({ action: EAuditAction.Create, after: { name: 'Mới' } });
      await writeLine({
        module: EAuditModule.Fin01,
        objectType: EAuditObjectType.UserCompanyRole,
        after: { role: 'ACCOUNTANT' },
      });

      const { rows } = await exportOf(chief);
      const [role, created, updated] = rows.slice(-3);

      expect(updated?.slice(8, 10)).toEqual([
        'name: Minh An\ncreditDays: 30',
        'name: Minh An\ncreditDays: 45',
      ]);
      expect(created?.slice(8, 10)).toEqual([null, 'name: Mới']);
      // JSONB keeps the fields of a line by the length of their name, then by the name.
      expect(role?.[8] ?? null).toBeNull();
      expect(role?.[9] ?? null).toBeNull();
      expect(role?.[5]).toBe('Quản trị hệ thống');
    });

    it('writes the values of a line that names no module for every reader of the log (E45, E63)', async () => {
      await writeLine({
        action: EAuditAction.TempLock,
        module: null,
        objectType: EAuditObjectType.User,
        objectLabel: null,
        after: { email: 'ai-do@example.com' },
      });
      // Reads the log and may export it, but holds no View cell of FIN-01.
      const { rows } = await exportOf(chief);

      expect(rows.at(-1)?.slice(4, 6)).toEqual(['Khóa tạm', null]);
      expect(rows.at(-1)?.[9]).toBe('email: ai-do@example.com');
    });

    it('takes no line written after the dialog counted (E16)', async () => {
      await writeLines(8);
      const { upToSeq } = await countOf(chief);
      await writeLine();

      const made = exportSchema.parse((await ask(chief, upToSeq ?? 0)).data);
      await runner.idle();

      expect((await statusOf(chief, made.id)).rowCount).toBe(8);
    });

    it('reads the lines in batches without losing or repeating one (E23)', async () => {
      limits.batchSize = 3;
      const three = await writeLines(3);
      expect((await exportOf(chief)).rows.slice(-3).map((line) => line[1])).toEqual(
        [...three].reverse(),
      );

      const fourth = await writeLine();
      const lines = (await exportOf(chief)).rows.slice(HEAD_ROWS + 1);
      expect(lines.map((line) => line[1])).toEqual([fourth, ...[...three].reverse()]);
    });

    it('exports exactly the most a file holds, and refuses one more (E22, R18)', async () => {
      limits.maxRows = 5;
      await writeLines(5);
      expect((await exportOf(chief)).rows.slice(HEAD_ROWS + 1)).toHaveLength(5);

      const sixth = await writeLine();
      const refused = await ask(chief, sixth);
      expect([refused.status, refused.code]).toEqual([422, EApiErrorCode.AuditExportTooLarge]);
      expect(await exportRows()).toBe(1);
    });

    it('refuses to make a file of no line (R17)', async () => {
      const refused = await ask(chief, 1);

      expect([refused.status, refused.code]).toEqual([422, EApiErrorCode.AuditExportEmpty]);
      expect(await exportRows()).toBe(0);
      expect(await exportLines()).toHaveLength(0);
    });
  });

  describe('the line "Xuất" (QT-41)', () => {
    it('is written once, when the file is first taken, with the filters and the count (H26, H27, E27)', async () => {
      await writeLines(8);
      const { upToSeq } = await countOf(chief);
      const { id } = exportSchema.parse((await ask(chief, upToSeq ?? 0)).data);
      await runner.idle();
      expect(await exportLines()).toHaveLength(0);

      expect((await download(chief, id)).status).toBe(200);
      expect((await download(chief, id)).status).toBe(200);

      expect(await exportLines()).toEqual([
        {
          module: EAuditModule.Fin21,
          objectType: EAuditObjectType.Screen,
          companyId: group.hoanLong.id,
          actorId: group.people.chiefAccountant.id,
          before: null,
          after: { filter: WEEK, rowCount: 8, screen: EAuditScreen.AuditLog },
        },
      ]);
    });

    it('is written once when the file is taken twice at the same time (E26)', async () => {
      await writeLines(2);
      const { upToSeq } = await countOf(chief);
      const { id } = exportSchema.parse((await ask(chief, upToSeq ?? 0)).data);
      await runner.idle();

      const taken = await Promise.all([download(chief, id), download(chief, id)]);

      expect(taken.map(({ status }) => status)).toEqual([200, 200]);
      expect(await exportLines()).toHaveLength(1);
    });

    it('does not hold its own line, and the next file holds it (E17)', async () => {
      await writeLines(2);
      await exportOf(chief);
      // The line of the export is written now, whatever day the machine says it is.
      const range = { from: '2000-01-01', to: '2099-12-31' };

      const { rows } = await exportOf(chief, { ...range, action: EAuditAction.Export });

      expect(rows.at(-1)?.slice(4, 7)).toEqual([
        'Xuất',
        'Nhật ký và kiểm toán',
        'Màn hình: Nhật ký truy cập',
      ]);
      expect(await exportLines()).toHaveLength(2);
    });

    it('leaves the file where it is when the line cannot be written (R09)', async () => {
      await writeLines(2);
      const { upToSeq } = await countOf(chief);
      const { id } = exportSchema.parse((await ask(chief, upToSeq ?? 0)).data);
      await runner.idle();
      await breakAuditLog(app);

      expect((await download(chief, id)).status).toBe(500);

      await repairAuditLog(app);
      expect(await exportLines()).toHaveLength(0);
      expect((await download(chief, id)).status).toBe(200);
      expect(await exportLines()).toHaveLength(1);
    });
  });

  describe('an export asked twice or gone wrong', () => {
    it('answers the same export to the same key, sent twice at once (E24)', async () => {
      const seqs = await writeLines(2);
      const key = randomUUID();

      const replies = await Promise.all([
        ask(chief, seqs[1] ?? 0, WEEK, key),
        ask(chief, seqs[1] ?? 0, WEEK, key),
      ]);
      await runner.idle();

      const ids = replies.map((reply) => exportSchema.parse(reply.data).id);
      expect(ids[0]).toBe(ids[1]);
      expect(await exportRows()).toBe(1);
    });

    it('fails without a file or a line when the store refuses the file (R06, R07)', async () => {
      const seqs = await writeLines(2);
      const storage = app.get(FileStorageService);
      jest.spyOn(storage, 'openWrite').mockImplementationOnce(() => {
        const stream = new PassThrough();
        setImmediate(() => stream.destroy(new Error('store down')));
        return { key: `audit-export/${randomUUID()}`, stream };
      });

      const { id } = exportSchema.parse((await ask(chief, seqs[1] ?? 0)).data);
      await runner.idle();

      expect((await statusOf(chief, id)).status).toBe(EAuditExportStatus.Failed);
      expect((await download(chief, id)).status).toBe(404);
      expect(await exportLines()).toHaveLength(0);

      expect((await exportOf(chief)).rows.slice(HEAD_ROWS + 1)).toHaveLength(2);
      expect(await exportLines()).toHaveLength(1);
    });

    it('says an export whose process stopped has failed (E31)', async () => {
      const made = await app.prisma.auditExport.create({
        data: {
          requestedById: chief.userId,
          companyId: group.hoanLong.id,
          filter: WEEK,
          upToSeq: 1,
          status: AuditExportStatus.RUNNING,
          heartbeatAt: new Date(Date.now() - 3 * 60 * 1000),
        },
      });

      expect((await statusOf(chief, made.id)).status).toBe(EAuditExportStatus.Failed);
      expect((await download(chief, made.id)).status).toBe(404);
    });

    it('refuses the file of an export that is not written yet (R15)', async () => {
      const made = await app.prisma.auditExport.create({
        data: {
          requestedById: chief.userId,
          companyId: group.hoanLong.id,
          filter: WEEK,
          upToSeq: 1,
        },
      });

      const reply = await app.api.get(`/audit-logs/exports/${made.id}/file`, {
        token: chief.token,
      });

      expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.AuditExportNotReady]);
      expect(await exportLines()).toHaveLength(0);
      await app.prisma.auditExport.deleteMany();
    });
  });

  describe('the 02:00 job removes an export a day after it was asked for (E39 to E41)', () => {
    const HOUR = 60 * 60 * 1000;
    const storedKeyOf = async (id: string): Promise<string> =>
      (
        await app.prisma.auditExport.findUniqueOrThrow({
          where: { id },
          select: { storageKey: true },
        })
      ).storageKey ?? '';
    const age = (id: string, ms: number) =>
      app.prisma.auditExport.update({
        where: { id },
        data: { createdAt: new Date(Date.now() - ms) },
      });
    const isStored = async (key: string): Promise<boolean> =>
      app
        .get(FileStorageService)
        .read(key)
        .then(
          () => true,
          () => false,
        );

    it('removes the export and its file past a day, keeps the one just under, and logs nothing', async () => {
      await writeLines(2);
      const old = await exportOf(chief);
      const recent = await exportOf(chief);
      const [oldKey, recentKey] = [await storedKeyOf(old.id), await storedKeyOf(recent.id)];
      await age(old.id, 24 * HOUR + 60_000);
      await age(recent.id, 24 * HOUR - 60_000);
      const lines = await app.prisma.auditLog.count();

      await app.get(RetentionJobService).run(new Date());
      await app.get(RetentionJobService).run(new Date());

      expect(await app.prisma.auditExport.findMany({ select: { id: true } })).toEqual([
        { id: recent.id },
      ]);
      expect([await isStored(oldKey), await isStored(recentKey)]).toEqual([false, true]);
      expect(await app.prisma.auditLog.count()).toBe(lines);
    });

    it('keeps the row of a file it could not remove, for the next run', async () => {
      await writeLines(2);
      const first = await exportOf(chief);
      const second = await exportOf(chief);
      await age(first.id, 25 * HOUR);
      await age(second.id, 25 * HOUR);
      const secondKey = await storedKeyOf(second.id);
      const storage = app.get(FileStorageService);
      const remove = storage.remove.bind(storage);
      jest
        .spyOn(storage, 'remove')
        .mockImplementation((key) =>
          key === secondKey ? Promise.reject(new Error('store down')) : remove(key),
        );

      await expect(app.get(RetentionJobService).run(new Date())).rejects.toThrow();
      expect(await app.prisma.auditExport.findMany({ select: { id: true } })).toEqual([
        { id: second.id },
      ]);

      jest.restoreAllMocks();
      await app.get(RetentionJobService).run(new Date());
      expect(await exportRows()).toBe(0);
      expect(await isStored(secondKey)).toBe(false);
    });
  });

  describe('who may export (Quyền)', () => {
    const routes = (id: string) => [
      `/audit-logs/export/count?${WEEK_QUERY}`,
      `/audit-logs/exports/${id}`,
      `/audit-logs/exports/${id}/file`,
    ];

    it('answers 401 to a caller who is not logged in, and logs nothing (R20)', async () => {
      const before = await app.prisma.auditLog.count();

      for (const path of routes(randomUUID())) {
        expect((await app.api.get(path)).status).toBe(401);
      }
      expect(
        (await app.api.post('/audit-logs/exports', { body: { filter: WEEK, upToSeq: 1 } })).status,
      ).toBe(401);
      expect(await app.prisma.auditLog.count()).toBe(before);
    });

    it.each(['ceoHoanLong', 'salesHead', 'administrator'] as const)(
      'refuses %s, who lacks the Export cell of FIN-21, with one refused line a call (R21, R23, R24)',
      async (person) => {
        await writeLines(2);
        const session = await openSession(app, group.people[person].email);

        for (const path of routes(randomUUID())) {
          expect((await app.api.get(path, { token: session.token })).status).toBe(403);
        }
        expect((await ask(session, 2)).status).toBe(403);

        expect(await rejectionsOf(session.userId)).toBe(4);
        expect(await exportRows()).toBe(0);
      },
    );

    it('answers an export of someone else like one that does not exist (R26)', async () => {
      await writeLines(2);
      const { id } = await exportOf(chief);
      const other = await app.prisma.auditExport.create({
        data: {
          requestedById: group.people.ceoHoanLong.id,
          companyId: group.hoanLong.id,
          filter: WEEK,
          upToSeq: 1,
          status: AuditExportStatus.READY,
          rowCount: 1,
          storageKey: `audit-export/${randomUUID()}`,
          fileName: 'x.xlsx',
        },
      });
      const lines = await exportLines();

      for (const path of [
        `/audit-logs/exports/${other.id}`,
        `/audit-logs/exports/${other.id}/file`,
      ]) {
        expect((await app.api.get(path, { token: chief.token })).status).toBe(404);
      }
      expect(
        (await app.api.get(`/audit-logs/exports/${randomUUID()}`, { token: chief.token })).status,
      ).toBe(404);
      expect(await exportLines()).toEqual(lines);
      expect(id).not.toBe(other.id);
    });

    it('holds only the lines of the companies the exporter views, and the shared ones (E32, R27)', async () => {
      const own = await writeLine();
      const shared = await writeLine({ companyId: null });
      await writeLine({ companyId: group.mindra.id });
      // From here on the chief accountant holds a role, and so the View cell, at Hoàn Long only.
      await app.prisma.userCompanyRole.deleteMany({
        where: { userId: chief.userId, companyId: group.mindra.id },
      });

      const { rows } = await exportOf(chief);

      expect(rows.slice(HEAD_ROWS + 1).map((line) => line[1])).toEqual([shared, own]);
      expect(await countOf(chief, `${WEEK_QUERY}&companyId=${group.mindra.id}`)).toEqual({
        count: 0,
        upToSeq: null,
      });
    });

    it('refuses a body with fields the route does not take (R28)', async () => {
      const seqs = await writeLines(1);

      const reply = await app.api.post('/audit-logs/exports', {
        token: chief.token,
        companyId: chief.companyId,
        body: { filter: WEEK, upToSeq: seqs[0], requestedById: group.people.ceoHoanLong.id },
      });

      expect(reply.status).toBe(400);
      expect(await exportRows()).toBe(0);
    });

    it('refuses a request that names another working company (R30)', async () => {
      const seqs = await writeLines(1);

      const reply = await app.api.post('/audit-logs/exports', {
        token: chief.token,
        companyId: group.mindra.id,
        body: { filter: WEEK, upToSeq: seqs[0] },
      });

      expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.WorkingCompanyChanged]);
      expect(await exportRows()).toBe(0);
    });

    it('still exports while the working company is inactive (E56)', async () => {
      await writeLines(2);
      await deactivate(app, group.hoanLong);

      const { rows } = await exportOf(chief);

      expect(rows.slice(HEAD_ROWS + 1)).toHaveLength(2);
      expect((await exportLines())[0]?.companyId).toBe(group.hoanLong.id);
    });

    it('answers nothing of the store or the database in a refusal (R36)', async () => {
      await writeLines(2);
      const { id } = await exportOf(chief);

      const status = await app.api.get(`/audit-logs/exports/${id}`, { token: chief.token });
      const missing = await app.api.get(`/audit-logs/exports/${randomUUID()}/file`, {
        token: chief.token,
      });

      expect(Object.keys(status.data as object).sort()).toEqual(['id', 'rowCount', 'status']);
      expect(JSON.stringify(missing.body)).not.toMatch(/audit-export\/|audit_exports|storageKey/);
    });
  });
});
