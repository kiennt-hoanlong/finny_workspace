import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECatalogStatus,
  EEntryAmountMethod,
  EPermissionAction,
  SYSTEM_VOUCHER_TYPE_CODE,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import { toDateColumn } from '../src/database/date-column';
import { allow, createCompany, IGroup, ISession, openSession, setUpGroup } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { sampleEntrySchema } from './support/catalog-schemas';
import { resetDatabase } from './support/database';
import { mentionsSchema } from './support/schemas';

const IP = '203.0.113.190';
const { Active, Inactive } = ECatalogStatus;
const { Fin02 } = EAuditModule;
const { View, Create, Update } = EPermissionAction;

type TEntry = z.infer<typeof sampleEntrySchema>;

/**
 * FIN-02 UC 4.11, sequence 20: "Nghiệp vụ mẫu", shared by the group. The rules that hold only
 * through the database (the code ignoring case, a save over a newer one, a use written while the
 * entry is deleted, two commands at once) are checked here.
 */
describe('FIN-02 UC 4.11: sample entries (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let ktt: ISession;
  let accounts: Record<'a6427' | 'a1111' | 'a331' | 'stopped' | 'own', string>;

  const codeOf = (reply: IReply) => z.looseObject({ code: z.string() }).parse(reply.body).code;
  const mentionsOf = (reply: IReply) => mentionsSchema.parse(reply.body).mentions;
  const entryOf = (reply: IReply): TEntry => sampleEntrySchema.parse(reply.data);

  const account = async (
    code: string,
    data: { companyId?: string; parentId?: string; status?: ECatalogStatus } = {},
  ): Promise<string> =>
    (
      await app.prisma.account.create({
        data: {
          code,
          name: `Tài khoản ${code}`,
          level: data.parentId ? 2 : 1,
          type: 'EXPENSE',
          ...data,
        },
      })
    ).id;

  const line = (lineNo: number, overrides: object = {}) => ({
    lineNo,
    debitAccountId: accounts.a6427,
    creditAccountId: accounts.a1111,
    amountMethod: EEntryAmountMethod.GoodsAmount,
    description: null,
    ...overrides,
  });

  const body = (overrides: object = {}) => ({
    code: 'NV063',
    name: 'Trả tiền thuê kho',
    voucherTypeId: null,
    expenseItemId: null,
    description: 'Trả tiền thuê kho hằng tháng',
    keywords: 'thuê kho',
    lines: [line(1), line(2, { debitAccountId: accounts.a331 })],
    ...overrides,
  });

  const add = (session: ISession, overrides: object = {}): Promise<IReply> =>
    app.api.post('/sample-entries', { ...session, ip: IP, body: body(overrides) });
  const edit = (session: ISession, entry: TEntry, overrides: object = {}): Promise<IReply> =>
    app.api.patch(`/sample-entries/${entry.id}`, {
      ...session,
      ip: IP,
      body: { ...body({ code: entry.code }), ...overrides, expectedUpdatedAt: entry.updatedAt },
    });
  const act = (session: ISession, id: string, action: string): Promise<IReply> =>
    app.api.post(`/sample-entries/${id}/${action}`, { ...session, ip: IP });
  const remove = (session: ISession, id: string): Promise<IReply> =>
    app.api.delete(`/sample-entries/${id}`, { ...session, ip: IP });
  const list = (query = ''): Promise<IReply> =>
    app.api.get(`/sample-entries${query}`, { token: ktt.token });
  const added = async (overrides: object = {}): Promise<TEntry> => {
    const reply = await add(ktt, overrides);
    expect(reply.status).toBe(201);
    return entryOf(reply);
  };
  const codesOf = (reply: IReply): string[] =>
    z
      .array(sampleEntrySchema)
      .parse(reply.data)
      .map((entry) => entry.code);
  const logCount = (objectId: string, action: EAuditAction) =>
    app.prisma.auditLog.count({
      where: { objectType: EAuditObjectType.SampleEntry, objectId, action },
    });
  const sessionWith = async (cells: readonly [EAuditModule, EPermissionAction][]) => {
    await allow(app, CompanyRole.MANAGER, cells);
    return openSession(app, group.people.salesHead.email, { ip: IP, companyId: group.hoanLong.id });
  };

  /** A draft entry of another company made from the sample entry (FIN-13 `templateId`). */
  const useInEntry = async (templateId: string): Promise<void> => {
    const company = await createCompany(app);
    const year = await app.prisma.fiscalYear.create({
      data: {
        companyId: company.id,
        year: 2027,
        startDate: toDateColumn('2027-01-01'),
        endDate: toDateColumn('2027-12-31'),
      },
    });
    const period = await app.prisma.accountingPeriod.create({
      data: {
        companyId: company.id,
        fiscalYearId: year.id,
        number: 1,
        startDate: toDateColumn('2027-01-01'),
        endDate: toDateColumn('2027-01-31'),
      },
    });
    await app.prisma.journalEntry.create({
      data: {
        companyId: company.id,
        status: 'DRAFT',
        kind: 'NORMAL',
        origin: 'MANUAL',
        postingDate: toDateColumn('2027-01-12'),
        fiscalYearId: year.id,
        periodId: period.id,
        documentNumberSource: 'SYSTEM',
        inputMode: 'LINE',
        totalAmount: 0,
        templateId,
        createdById: group.people.chiefAccountant.id,
        updatedById: group.people.chiefAccountant.id,
      },
    });
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    ktt = await openSession(app, group.people.chiefAccountant.email, {
      ip: IP,
      companyId: group.hoanLong.id,
    });
    accounts = {
      a6427: await account('6427'),
      a1111: await account('1111'),
      a331: await account('331'),
      stopped: await account('6428', { status: Inactive }),
      own: await account('64279', {
        companyId: group.hoanLong.id,
        parentId: await account('6429'),
      }),
    };
  });

  afterAll(() => app.close());

  it('H04 adds an entry in use, with its lines, and logs it', async () => {
    const entry = await added();

    expect(entry).toMatchObject({ code: 'NV063', isSeeded: false, status: Active });
    expect(entry.lines.map((row) => [row.lineNo, row.debitAccount.code])).toEqual([
      [1, '6427'],
      [2, '331'],
    ]);
    expect(await logCount(entry.id, EAuditAction.Create)).toBe(1);
  });

  it('E02 suggests the code after the largest NVxxx', async () => {
    await added({ code: 'NV099' });
    await added({ code: 'TEST-1' });

    const reply = await app.api.get('/sample-entries/next-code', { token: ktt.token });

    expect(reply.data).toEqual({ code: 'NV100' });
  });

  it('H05, H21 an edit replaces the lines, keeping their numbers, and logs before and after', async () => {
    const entry = await added({ lines: [line(1), line(2), line(3)] });

    const saved = entryOf(
      await edit(ktt, entry, {
        name: 'Trả tiền thuê kho mới',
        lines: [line(1), line(3, { creditAccountId: accounts.a331 })],
      }),
    );

    expect(saved.name).toBe('Trả tiền thuê kho mới');
    expect(saved.lines.map((row) => [row.lineNo, row.creditAccount.code])).toEqual([
      [1, '1111'],
      [3, '331'],
    ]);
    expect(await app.prisma.sampleEntryLine.count({ where: { sampleEntryId: entry.id } })).toBe(2);
    expect(await logCount(entry.id, EAuditAction.Update)).toBe(1);
  });

  it('E31 an added entry nothing uses takes a new code', async () => {
    const entry = await added();

    expect(entryOf(await edit(ktt, entry, { code: 'NV-THUE_1.A' })).code).toBe('NV-THUE_1.A');
  });

  it('H24, R48 a seeded or a used entry keeps its code; a new one is refused (issue #59)', async () => {
    const seeded = await added({ code: 'NV060' });
    await app.prisma.sampleEntry.update({ where: { id: seeded.id }, data: { isSeeded: true } });
    const used = await added({ code: 'NV061' });
    await useInEntry(used.id);
    const reread = async (id: string) =>
      entryOf(await app.api.get(`/sample-entries/${id}`, { token: ktt.token }));

    const refused = [
      await edit(ktt, await reread(seeded.id), { code: 'NV060A' }),
      await edit(ktt, await reread(used.id), { code: 'NV061A' }),
    ];
    const kept = await edit(ktt, await reread(used.id), { name: 'Tên mới' });

    expect(refused.map((reply) => [reply.status, codeOf(reply)])).toEqual([
      [409, EApiErrorCode.SampleEntryCodeLocked],
      [409, EApiErrorCode.SampleEntryCodeLocked],
    ]);
    expect(entryOf(kept)).toMatchObject({ code: 'NV061', name: 'Tên mới' });
    expect(
      (await app.prisma.sampleEntry.findMany({ orderBy: { code: 'asc' } })).map(({ code }) => code),
    ).toEqual(['NV060', 'NV061']);
  });

  it('H22 an inactive entry is edited and stays inactive, keeping a stopped account', async () => {
    const entry = await added();
    await act(ktt, entry.id, 'deactivate');
    await app.prisma.account.update({ where: { id: accounts.a331 }, data: { status: Inactive } });
    const stopped = entryOf(await app.api.get(`/sample-entries/${entry.id}`, { token: ktt.token }));

    const saved = entryOf(await edit(ktt, stopped, { name: 'Tên mới' }));

    expect(saved).toMatchObject({ name: 'Tên mới', status: Inactive });
  });

  it('R05, R06 refuses a code in use, ignoring case, on add and on edit', async () => {
    const first = await added({ code: 'NV060' });
    await added({ code: 'NV061' });

    const taken = await add(ktt, { code: 'nv060' });
    expect([codeOf(taken), mentionsOf(taken)]).toEqual([
      EApiErrorCode.SampleEntryCodeTaken,
      ['nv060'],
    ]);
    expect(codeOf(await edit(ktt, first, { code: 'NV061' }))).toBe(
      EApiErrorCode.SampleEntryCodeTaken,
    );
    expect(await app.prisma.sampleEntry.count()).toBe(2);
  });

  it('E07 two adds of one code at once keep one row', async () => {
    const replies = await Promise.all([add(ktt, { code: 'NV070' }), add(ktt, { code: 'nv070' })]);

    expect(replies.map((reply) => reply.status).sort()).toEqual([201, 409]);
    expect(replies.some((reply) => codeOf(reply) === EApiErrorCode.SampleEntryCodeTaken)).toBe(
      true,
    );
    expect(
      await app.prisma.sampleEntry.count({
        where: { code: { equals: 'NV070', mode: 'insensitive' } },
      }),
    ).toBe(1);
  });

  it('R47, R01, R07 answer the first refusal of the diagram and save nothing', async () => {
    await added({ code: 'NV001' });

    const reply = await add(ktt, { code: 'NV001', name: '', lines: [] });

    expect(reply.status).toBe(400);
    expect(codeOf(reply)).toBe(EApiErrorCode.SampleEntryNameRequired);
    expect(codeOf(await add(ktt, { code: 'NV002', lines: [] }))).toBe(
      EApiErrorCode.SampleEntryNoLines,
    );
    expect(await app.prisma.sampleEntry.count()).toBe(1);
  });

  it('R13, R14 refuse an account of a company and a stopped one', async () => {
    const own = await add(ktt, { lines: [line(1, { debitAccountId: accounts.own })] });
    const stopped = await add(ktt, { lines: [line(1, { creditAccountId: accounts.stopped })] });

    expect([codeOf(own), mentionsOf(own)]).toEqual([
      EApiErrorCode.SampleEntryAccountNotAllowed,
      ['64279'],
    ]);
    expect(codeOf(stopped)).toBe(EApiErrorCode.SampleEntryAccountNotAllowed);
    expect(await app.prisma.sampleEntry.count()).toBe(0);
  });

  it('R15, E15 refuse a stopped voucher type anew, keep it on the entry that has it', async () => {
    const pkt = await app.prisma.voucherType.findUniqueOrThrow({
      where: { code: SYSTEM_VOUCHER_TYPE_CODE },
    });
    const entry = await added({ voucherTypeId: pkt.id });
    await app.prisma.voucherType.update({ where: { id: pkt.id }, data: { status: Inactive } });
    try {
      const refused = await add(ktt, { code: 'NV064', voucherTypeId: pkt.id });
      expect([codeOf(refused), mentionsOf(refused)]).toEqual([
        EApiErrorCode.SampleEntryCatalogNotActive,
        ['voucherType', pkt.code],
      ]);
      expect((await edit(ktt, entry, { voucherTypeId: pkt.id, name: 'Tên mới' })).status).toBe(200);
    } finally {
      await app.prisma.voucherType.update({ where: { id: pkt.id }, data: { status: pkt.status } });
    }
  });

  it('R16 refuses an account that does not exist without a database error', async () => {
    const reply = await add(ktt, {
      lines: [line(1, { debitAccountId: '00000000-0000-4000-8000-000000000000' })],
    });

    expect(reply.status).toBe(400);
    expect(await app.prisma.sampleEntry.count()).toBe(0);
  });

  it('E08 refuses a save over a newer one, naming who saved it', async () => {
    const entry = await added({ code: 'NV060' });
    await edit(ktt, entry, { name: 'Bản A' });

    const late = await edit(ktt, entry, { name: 'Bản B' });

    expect(codeOf(late)).toBe(EApiErrorCode.SampleEntryChanged);
    expect(mentionsOf(late).slice(0, 2)).toEqual(['NV060', group.people.chiefAccountant.name]);
    expect((await app.prisma.sampleEntry.findUniqueOrThrow({ where: { id: entry.id } })).name).toBe(
      'Bản A',
    );
  });

  it('R27 an edit of a deleted entry names who deleted it', async () => {
    const entry = await added({ code: 'NV060' });
    await remove(ktt, entry.id);

    const late = await edit(ktt, entry, { name: 'Bản B' });

    expect(codeOf(late)).toBe(EApiErrorCode.SampleEntryRemoved);
    expect(mentionsOf(late).slice(0, 2)).toEqual(['NV060', group.people.chiefAccountant.name]);
  });

  it('H06, H07, E10, R28 stop and reuse once; a repeated command changes nothing', async () => {
    const entry = await added();

    const stops = await Promise.all([
      act(ktt, entry.id, 'deactivate'),
      act(ktt, entry.id, 'deactivate'),
    ]);

    expect(stops.map((reply) => reply.status).sort()).toEqual([200, 409]);
    expect(stops.some((reply) => codeOf(reply) === EApiErrorCode.SampleEntryStatusChanged)).toBe(
      true,
    );
    expect(await logCount(entry.id, EAuditAction.Update)).toBe(1);
    expect(entryOf(await act(ktt, entry.id, 'reactivate')).status).toBe(Active);
    expect(codeOf(await act(ktt, entry.id, 'reactivate'))).toBe(
      EApiErrorCode.SampleEntryStatusChanged,
    );
    expect(await logCount(entry.id, EAuditAction.Update)).toBe(2);
  });

  it('H09 deletes an added entry nothing uses, with its lines', async () => {
    const entry = await added();

    expect((await remove(ktt, entry.id)).status).toBe(204);
    expect(await app.prisma.sampleEntryLine.count()).toBe(0);
    expect(await logCount(entry.id, EAuditAction.Delete)).toBe(1);
  });

  it('R19 refuses to delete a seeded entry', async () => {
    const entry = await added();
    await app.prisma.sampleEntry.update({ where: { id: entry.id }, data: { isSeeded: true } });

    expect(codeOf(await remove(ktt, entry.id))).toBe(EApiErrorCode.SampleEntrySeeded);
  });

  it('R20, R21 refuse to delete an entry a journal entry or a cash flow mapping uses', async () => {
    const used = await added({ code: 'NV061' });
    await useInEntry(used.id);
    const mapped = await added({ code: 'NV062' });
    await app.prisma.cashFlowMapping.create({
      data: { direction: 'INFLOW', contraAccountId: accounts.a331, sampleEntryId: mapped.id },
    });

    expect(codeOf(await remove(ktt, used.id))).toBe(EApiErrorCode.SampleEntryInUse);
    expect(codeOf(await remove(ktt, mapped.id))).toBe(EApiErrorCode.SampleEntryInUse);
    expect(await app.prisma.sampleEntry.count()).toBe(2);
    // The list says so, so the screen refuses before asking (flowchart of 4.11).
    const listed = z.array(sampleEntrySchema).parse((await list()).data);
    expect(listed.map(({ isUsed }) => isUsed)).toEqual([true, true]);
  });

  it('E09 a delete and a use written at once never leave an entry without its sample', async () => {
    const entry = await added();

    const [deleted] = await Promise.allSettled([remove(ktt, entry.id), useInEntry(entry.id)]);

    const isGone = (await app.prisma.sampleEntry.count({ where: { id: entry.id } })) === 0;
    const uses = await app.prisma.journalEntry.count({ where: { templateId: entry.id } });
    const answer = deleted.status === 'fulfilled' ? codeOf(deleted.value) : null;
    expect([
      ['deleted', 0],
      ['kept', 1, EApiErrorCode.SampleEntryInUse],
    ]).toContainEqual(isGone ? ['deleted', uses] : ['kept', uses, answer]);
  });

  it('H08 a stopped entry leaves the suggestions of FIN-13, a reused one comes back', async () => {
    const entry = await added({ keywords: 'thuê kho' });
    const suggested = async (): Promise<boolean> => {
      const reply = await app.api.get(
        `/journal-entries/posting-suggestions?description=${encodeURIComponent('Thuê kho tháng 1')}`,
        { token: ktt.token },
      );
      expect(reply.status).toBe(200);
      return JSON.stringify(reply.data).includes(entry.id);
    };

    expect(await suggested()).toBe(true);
    await act(ktt, entry.id, 'deactivate');
    expect(await suggested()).toBe(false);
    await act(ktt, entry.id, 'reactivate');
    expect(await suggested()).toBe(true);
  });

  it('H19, E23, R44 UC 4.2 1c: an account an active entry uses is neither stopped nor deleted', async () => {
    const entry = await added({ code: 'NV060' });
    const stop = () => app.api.post(`/accounts/${accounts.a331}/deactivate`, { ...ktt, ip: IP });

    const refused = await stop();
    expect([codeOf(refused), mentionsOf(refused)]).toEqual([
      EApiErrorCode.AccountUsedBySampleEntry,
      ['331', 'NV060'],
    ]);
    await act(ktt, entry.id, 'deactivate');
    expect((await app.api.delete(`/accounts/${accounts.a331}`, { ...ktt, ip: IP })).status).toBe(
      409,
    );
    expect((await stop()).status).toBe(200);
  });

  it('E25 an account stopped while an entry using it is added never ends stopped under it', async () => {
    await Promise.allSettled([
      app.api.post(`/accounts/${accounts.a331}/deactivate`, { ...ktt, ip: IP }),
      add(ktt),
    ]);

    const isStopped =
      (await app.prisma.account.findUniqueOrThrow({ where: { id: accounts.a331 } })).status ===
      Inactive;
    const activeUses = await app.prisma.sampleEntry.count({
      where: { status: Active, lines: { some: { debitAccountId: accounts.a331 } } },
    });
    expect(isStopped && activeUses > 0).toBe(false);
  });

  it('H01, H10, H11 list active entries by code, filter and search without marks', async () => {
    await added({ code: 'NV060', name: 'Trích BHXH phần công ty', keywords: 'tính lương' });
    const stopped = await added({ code: 'NV061', keywords: null });
    await act(ktt, stopped.id, 'deactivate');

    expect(codesOf(await list())).toEqual(['NV060']);
    expect(codesOf(await list('?status=ALL'))).toEqual(['NV060', 'NV061']);
    expect(codesOf(await list('?status=ALL&origin=SEEDED'))).toEqual([]);
    expect(codesOf(await list('?search=tinh%20luong'))).toEqual(['NV060']);
    expect(codesOf(await list('?status=ALL&search=331'))).toEqual(['NV060', 'NV061']);
  });

  it('R22 whoever holds Xem and Sửa edits but neither adds, stops nor deletes', async () => {
    const entry = await added();
    const editor = await sessionWith([
      [Fin02, View],
      [Fin02, Update],
    ]);

    expect((await add(editor, { code: 'NV070' })).status).toBe(403);
    expect((await act(editor, entry.id, 'deactivate')).status).toBe(403);
    expect((await remove(editor, entry.id)).status).toBe(403);
    expect((await edit(editor, entry, { name: 'Tên mới' })).status).toBe(200);
  });

  it('R23 whoever holds Tạo adds but does not edit', async () => {
    const creator = await sessionWith([
      [Fin02, View],
      [Fin02, Create],
    ]);
    const entry = entryOf(await add(creator, { code: 'NV070' }));

    expect((await edit(creator, entry, { name: 'Tên mới' })).status).toBe(403);
  });

  it('R25 whoever lacks Xem does not read the list', async () => {
    const outsider = await openSession(app, group.people.salesHead.email, {
      ip: IP,
      companyId: group.hoanLong.id,
    });

    expect((await app.api.get('/sample-entries', { token: outsider.token })).status).toBe(403);
  });

  it('R26 refuses a write while the working company is inactive', async () => {
    await app.prisma.company.update({
      where: { id: group.hoanLong.id },
      data: { status: 'INACTIVE' },
    });

    expect((await add(ktt)).status).toBeGreaterThanOrEqual(400);
    expect(await app.prisma.sampleEntry.count()).toBe(0);
  });
});
