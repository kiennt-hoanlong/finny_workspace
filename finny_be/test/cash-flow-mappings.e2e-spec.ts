import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECashFlowClassification,
  ECashFlowDirection,
  EPermissionAction,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import { allow, IGroup, ISession, openSession, setUpGroup } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import {
  cashFlowLookupSchema,
  cashFlowMappingChoicesSchema,
  cashFlowMappingSchema,
} from './support/catalog-schemas';
import { resetDatabase } from './support/database';
import { mentionsSchema } from './support/schemas';
import { seedCatalogs } from './support/seed-catalogs';

const IP = '203.0.113.192';
const MISSING = '6f1c2c1e-6b1e-4f6e-9d59-0d6d5a6f0a11';
const { Fin02 } = EAuditModule;
const { View, Create, Update } = EPermissionAction;
const { In, Out } = ECashFlowDirection;

type TRow = z.infer<typeof cashFlowMappingSchema>;

/** A row to send, by codes: `line` is a line of B03, or `null` for "Không tính". */
interface IRowCodes {
  direction: ECashFlowDirection;
  account: string;
  entry?: string;
  line: string | null;
}

const N1: IRowCodes = { direction: Out, account: '331', entry: 'NV060', line: '21' };

/**
 * FIN-02 UC 4.19, sequence 15: the mapping of cash lines to B03, on the preloaded catalogues. The
 * rules that hold only through the database (two equal rows added at once, two saves of one row, a
 * save of a row deleted meanwhile) are checked here.
 */
describe('FIN-02 UC 4.19: cash flow mapping (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let ktt: ISession;

  const codeOf = (reply: IReply) => z.looseObject({ code: z.string() }).parse(reply.body).code;
  const mentionsOf = (reply: IReply) => mentionsSchema.parse(reply.body).mentions;
  const answerOf = (reply: IReply) => [codeOf(reply), mentionsOf(reply)];
  const rowOf = (reply: IReply): TRow => cashFlowMappingSchema.parse(reply.data);

  const accountId = async (code: string): Promise<string> =>
    (await app.prisma.account.findFirstOrThrow({ where: { code } })).id;
  const entryId = async (code: string): Promise<string> =>
    (await app.prisma.sampleEntry.findUniqueOrThrow({ where: { code } })).id;
  const lineId = async (code: string, template: 'B01' | 'B03' = 'B03'): Promise<string> =>
    (
      await app.prisma.reportLine.findUniqueOrThrow({
        where: { template_code: { template, code } },
      })
    ).id;

  const body = async ({ direction, account, entry, line }: IRowCodes, overrides: object = {}) => ({
    direction,
    contraAccountId: await accountId(account),
    sampleEntryId: entry ? await entryId(entry) : null,
    indicatorId: line === null ? null : await lineId(line),
    isExcluded: line === null,
    ...overrides,
  });

  const as = (session: ISession) => ({ ...session, ip: IP });
  const add = (session: ISession, sent: object): Promise<IReply> =>
    app.api.post('/cash-flow-mappings', { ...as(session), body: sent });
  const edit = (session: ISession, row: TRow, change: object = {}): Promise<IReply> =>
    app.api.patch(`/cash-flow-mappings/${row.id}`, {
      ...as(session),
      body: {
        direction: row.direction,
        contraAccountId: row.contraAccount.id,
        sampleEntryId: row.sampleEntry?.id ?? null,
        indicatorId: row.indicator?.id ?? null,
        isExcluded: row.indicator === null,
        expectedUpdatedAt: row.updatedAt,
        ...change,
      },
    });
  const remove = (session: ISession, row: TRow): Promise<IReply> =>
    app.api.delete(
      `/cash-flow-mappings/${row.id}?expectedUpdatedAt=${encodeURIComponent(row.updatedAt)}`,
      as(session),
    );
  const list = async (query = '', session = ktt): Promise<TRow[]> =>
    z
      .array(cashFlowMappingSchema)
      .parse((await app.api.get(`/cash-flow-mappings${query}`, as(session))).data);
  const find = async (
    direction: ECashFlowDirection,
    account: string,
    entry: string | null = null,
  ): Promise<TRow> => {
    const row = (await list(`?direction=${direction}&search=${account}`)).find(
      ({ contraAccount, sampleEntry }) =>
        contraAccount.code === account && (sampleEntry?.code ?? null) === entry,
    );
    if (!row) throw new Error(`No row ${direction} ${account} ${entry ?? ''}`);
    return row;
  };
  const added = async (codes: IRowCodes): Promise<TRow> => {
    const reply = await add(ktt, await body(codes));
    expect(reply.status).toBe(201);
    return rowOf(reply);
  };
  const askLookup = (query: Record<string, string>, session = ktt): Promise<IReply> =>
    app.api.get(`/cash-flow-mappings/lookup?${new URLSearchParams(query).toString()}`, as(session));
  /** "Thử tra": the line of B03, or the classification, and the account of the row matched. */
  const lookUp = async (
    direction: ECashFlowDirection,
    account: string,
    entry?: string,
  ): Promise<[string, string | null]> => {
    const reply = await askLookup({
      direction,
      accountId: await accountId(account),
      ...(entry ? { sampleEntryId: await entryId(entry) } : {}),
    });
    const found = cashFlowLookupSchema.parse(reply.data);
    return [
      found.indicator?.code ?? found.classification,
      found.mapping &&
        `${found.mapping.contraAccount.code} ${found.mapping.sampleEntry?.code ?? ''}`.trim(),
    ];
  };

  const addEntry = async (
    code: string,
    lines: readonly [debit: string, credit: string][],
    status: 'ACTIVE' | 'INACTIVE' = 'ACTIVE',
  ): Promise<void> => {
    await app.prisma.sampleEntry.create({
      data: {
        code,
        name: `Nghiệp vụ ${code}`,
        status,
        lines: {
          create: await Promise.all(
            lines.map(async ([debit, credit], index) => ({
              lineNo: index + 1,
              debitAccountId: await accountId(debit),
              creditAccountId: await accountId(credit),
            })),
          ),
        },
      },
    });
  };
  const addSpecialAccounts = async () => {
    await app.prisma.account.create({
      data: {
        code: '64171',
        name: 'Chi phí riêng',
        level: 3,
        type: 'EXPENSE',
        parentId: await accountId('6417'),
        companyId: group.hoanLong.id,
      },
    });
    await app.prisma.account.updateMany({ where: { code: '1368' }, data: { status: 'INACTIVE' } });
  };
  const logsOf = (objectId: string) =>
    app.prisma.auditLog.findMany({
      where: { objectType: EAuditObjectType.CashFlowMapping, objectId },
      orderBy: { seq: 'asc' },
      select: { action: true, before: true, after: true },
    });
  const sessionWith = async (actions: readonly EPermissionAction[]) => {
    await allow(
      app,
      CompanyRole.MANAGER,
      actions.map((action): [EAuditModule, EPermissionAction] => [Fin02, action]),
    );
    return openSession(app, group.people.salesHead.email, { ip: IP, companyId: group.hoanLong.id });
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    seedCatalogs();
    group = await setUpGroup(app);
    ktt = await openSession(app, group.people.chiefAccountant.email, {
      ip: IP,
      companyId: group.hoanLong.id,
    });
    await addEntry('NV060', [['331', '1121']]);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await app.close();
  });

  it('H21, H22 lists 84 rows by direction and line, and filters them', async () => {
    const rows = await list();

    expect(rows).toHaveLength(84);
    expect(rows.every(({ isSeeded, updatedByName }) => isSeeded && updatedByName === null)).toBe(
      true,
    );
    expect(rows.findIndex(({ direction }) => direction === Out)).toBe(32);
    expect(rows.find(({ indicator }) => indicator?.code === '02')?.indicator?.name).toBe(
      'Tiền chi trả cho người cung cấp hàng hóa và dịch vụ',
    );
    expect(await list('?direction=IN')).toHaveLength(32);
    expect(await list('?indicator=02')).toHaveLength(13);
    expect(await list('?indicator=EXCLUDED')).toHaveLength(6);
    expect(
      (await list('?search=642')).map(({ contraAccount }) => contraAccount.code).sort(),
    ).toEqual(['642', '6421', '6425']);
    expect(await list('?search=999')).toEqual([]);
  });

  it('E30 offers the 21 lines a row may take, and the entries in use that move money', async () => {
    await addEntry('NV062', [['331', '1121']], 'INACTIVE');

    const reply = await app.api.get('/cash-flow-mappings/choices', as(ktt));

    const choices = cashFlowMappingChoicesSchema.parse(reply.data);
    const codes = choices.indicators.map(({ code }) => code);
    expect(codes).toHaveLength(21);
    expect(codes.filter((code) => ['20', '30', '40', '50', '60', '70'].includes(code))).toEqual([]);
    const entries = choices.sampleEntries.map(({ code }) => code);
    expect(entries).toEqual(expect.arrayContaining(['NV051', 'NV060']));
    expect(entries).not.toContain('NV008');
    expect(entries).not.toContain('NV062');
  });

  it('H24, H25, H26, E24, E25, E27 looks up the line a cash line would take, saving nothing', async () => {
    const logs = await app.prisma.auditLog.count();

    expect(await lookUp(Out, '331')).toEqual(['02', '331']);
    expect(await lookUp(In, '515', 'NV051')).toEqual(['26', '515 NV051']);
    expect(await lookUp(In, '515')).toEqual(['27', '515']);
    expect(await lookUp(Out, '6421')).toEqual(['03', '6421']);
    expect(await lookUp(Out, '6427')).toEqual(['02', '642']);
    expect(await lookUp(Out, '121')).toEqual([ECashFlowClassification.Unclassified, null]);
    expect(await lookUp(In, '111')).toEqual([ECashFlowClassification.Excluded, '111']);
    expect(await lookUp(In, '33311')).toEqual(['01', '3331']);
    expect(await lookUp(Out, '3388')).toEqual(['07', '338']);
    expect(await app.prisma.auditLog.count()).toBe(logs);
    expect(await list()).toHaveLength(84);
  });

  it('H27, H28, E26 a row for a sample entry applies to it alone, at both companies', async () => {
    const atMindra = await openSession(app, group.people.chiefAccountant.email, {
      ip: IP,
      companyId: group.mindra.id,
    });
    const reply = await add(atMindra, await body(N1));

    expect(reply.status).toBe(201);
    expect(rowOf(reply)).toMatchObject({
      isSeeded: false,
      updatedByName: group.people.chiefAccountant.name,
    });
    ktt = await openSession(app, group.people.chiefAccountant.email, {
      ip: IP,
      companyId: group.hoanLong.id,
    });
    expect(await list()).toHaveLength(85);
    expect(await lookUp(Out, '331', 'NV060')).toEqual(['21', '331 NV060']);
    expect(await lookUp(Out, '331')).toEqual(['02', '331']);
    expect(await lookUp(Out, '331', 'NV012')).toEqual(['02', '331']);
  });

  it('H29, E36, R48 changes the line of a preloaded row, and nothing else of it', async () => {
    const row = await find(Out, '331');

    const saved = rowOf(await edit(ktt, row, { indicatorId: await lineId('07') }));

    expect(saved).toMatchObject({
      isSeeded: true,
      indicator: { code: '07' },
      updatedByName: group.people.chiefAccountant.name,
    });
    const [log] = await logsOf(row.id);
    expect(log).toMatchObject({
      action: EAuditAction.Update,
      before: { contraAccountCode: '331', reportLineCode: '02' },
      after: { contraAccountCode: '331', reportLineCode: '07' },
    });
    const locked = EApiErrorCode.CashFlowMappingLocked;
    expect(codeOf(await edit(ktt, saved, { direction: In }))).toBe(locked);
    expect(codeOf(await edit(ktt, saved, { contraAccountId: await accountId('121') }))).toBe(
      locked,
    );
    expect(codeOf(await edit(ktt, saved, { sampleEntryId: await entryId('NV060') }))).toBe(locked);
    const income = await find(In, '711');
    const excluded = rowOf(await edit(ktt, income, { indicatorId: null, isExcluded: true }));
    expect(excluded.indicator).toBeNull();
  });

  it('H30, E37, E38 changes every field of an added row', async () => {
    const row = await added(N1);

    const same = rowOf(await edit(ktt, row));
    const moved = rowOf(await edit(ktt, same, { indicatorId: await lineId('07') }));
    const renamed = rowOf(await edit(ktt, moved, { sampleEntryId: await entryId('NV012') }));

    expect(renamed).toMatchObject({ sampleEntry: { code: 'NV012' }, indicator: { code: '07' } });
  });

  it('H31, R52 deletes an added row once, with its values in the log', async () => {
    const row = await added(N1);

    expect((await remove(ktt, row)).status).toBe(204);

    const again = await remove(ktt, row);
    expect(again.status).toBe(409);
    expect(codeOf(again)).toBe(EApiErrorCode.CashFlowMappingRemoved);
    expect(mentionsOf(again).slice(0, 4)).toEqual([
      Out,
      '331',
      'NV060',
      group.people.chiefAccountant.name,
    ]);
    expect((await logsOf(row.id)).map(({ action }) => action)).toEqual([
      EAuditAction.Create,
      EAuditAction.Delete,
    ]);
    expect(await lookUp(Out, '331', 'NV060')).toEqual(['02', '331']);
  });

  it('E28, E29, E31, E33 takes rows that differ by direction or entry, and "Không tính"', async () => {
    await added(N1);
    await added({ direction: Out, account: '121', line: '23' });
    await added({ direction: In, account: '121', line: null });
    await added({ direction: Out, account: '331', entry: 'NV012', line: '21' });
    await added({ direction: In, account: '228', entry: 'NV051', line: '26' });

    expect(await lookUp(Out, '121')).toEqual(['23', '121']);
    expect(await list()).toHaveLength(89);
  });

  it('E32 keeps one of two equal rows added at once', async () => {
    const sent = await body({ direction: Out, account: '157', line: '07' });

    const replies = await Promise.all([add(ktt, sent), add(ktt, sent)]);

    expect(replies.map(({ status }) => status).sort()).toEqual([201, 409]);
    const refused = replies.find(({ status }) => status === 409);
    expect(refused && answerOf(refused)).toEqual([
      EApiErrorCode.CashFlowMappingTaken,
      [Out, '157', ''],
    ]);
    expect(await list('?search=157')).toHaveLength(1);
  });

  it('E39 keeps the row as whoever saved first left it, and refuses the later save', async () => {
    const row = await find(Out, '331');
    const kt = await sessionWith([View, Update]);

    const first = rowOf(await edit(ktt, row, { indicatorId: await lineId('07') }));
    const second = await edit(kt, row, { indicatorId: await lineId('03') });

    expect(second.status).toBe(409);
    expect(codeOf(second)).toBe(EApiErrorCode.CashFlowMappingChanged);
    expect(mentionsOf(second).slice(0, 4)).toEqual([
      Out,
      '331',
      '',
      group.people.chiefAccountant.name,
    ]);
    expect(await find(Out, '331')).toEqual(first);
  });

  it('E40 tells the caller when they saved the row themselves in another tab', async () => {
    const row = await find(Out, '331');
    await edit(ktt, row, { indicatorId: await lineId('07') });

    const second = await edit(ktt, row, { indicatorId: await lineId('03') });

    expect(codeOf(second)).toBe(EApiErrorCode.CashFlowMappingChangedByYou);
    expect(mentionsOf(second).slice(0, 3)).toEqual([Out, '331', '']);
  });

  it('E41 refuses to save a row deleted meanwhile, and does not make it again', async () => {
    const row = await added(N1);
    const kt = await sessionWith([View, Update]);
    await remove(ktt, row);

    expect(codeOf(await edit(kt, row, { indicatorId: await lineId('07') }))).toBe(
      EApiErrorCode.CashFlowMappingRemoved,
    );
    expect(await list()).toHaveLength(84);
  });

  it('E57 refuses to delete a row someone else changed since it was read', async () => {
    const row = await added(N1);
    const kt = await sessionWith([View, Update]);
    await edit(kt, row, { indicatorId: await lineId('07') });

    expect(codeOf(await remove(ktt, row))).toBe(EApiErrorCode.CashFlowMappingChanged);
    expect(await list()).toHaveLength(85);
  });

  it('E42 lets one of two saves of the same reading through at once', async () => {
    const row = await find(Out, '331');
    const lines = [await lineId('07'), await lineId('03')];

    const replies = await Promise.all(lines.map((indicatorId) => edit(ktt, row, { indicatorId })));

    expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
    const saved = replies.find(({ status }) => status === 200);
    expect(await find(Out, '331')).toEqual(saved && rowOf(saved));
  });

  it('E54, R38, R44 what is stopped stays on its row and is not chosen anew', async () => {
    await addSpecialAccounts();
    await addEntry('NV062', [['331', '1121']], 'INACTIVE');
    const row = await added(N1);
    await app.prisma.account.updateMany({ where: { code: '419' }, data: { status: 'INACTIVE' } });
    await app.prisma.sampleEntry.update({ where: { code: 'NV060' }, data: { status: 'INACTIVE' } });

    const shares = await edit(ktt, await find(Out, '419'), { indicatorId: await lineId('36') });
    expect(rowOf(shares).contraAccount.code).toBe('419');
    expect((await edit(ktt, row, { indicatorId: await lineId('07') })).status).toBe(200);
    expect(
      answerOf(await add(ktt, await body({ direction: Out, account: '1368', line: '07' }))),
    ).toEqual([EApiErrorCode.CashFlowMappingAccountInactive, ['1368']]);
    expect(answerOf(await add(ktt, await body({ ...N1, entry: 'NV062' })))).toEqual([
      EApiErrorCode.CashFlowMappingEntryInactive,
      ['NV062'],
    ]);
  });

  it('R35, R36, R49 refuses a second row of the same three fields (5a)', async () => {
    const own = await added({ direction: Out, account: '121', line: '23' });
    const taken = EApiErrorCode.CashFlowMappingTaken;

    expect(
      answerOf(await add(ktt, await body({ direction: Out, account: '331', line: '07' }))),
    ).toEqual([taken, [Out, '331', '']]);
    expect(
      answerOf(
        await add(ktt, await body({ direction: In, account: '515', entry: 'NV051', line: '27' })),
      ),
    ).toEqual([taken, [In, '515', 'NV051']]);
    expect(codeOf(await edit(ktt, own, { contraAccountId: await accountId('331') }))).toBe(taken);
    expect(await find(Out, '121')).toEqual(own);
  });

  it('R37, R39, R40, R42, R43, R50, E34 refuses what the form does not offer', async () => {
    await addSpecialAccounts();
    const code = EApiErrorCode;
    const paid = await find(Out, '331');

    const answers = [
      await add(ktt, await body({ direction: Out, account: '64171', line: '02' })),
      await add(ktt, await body({ direction: Out, account: '64171', line: '20' })),
      await add(ktt, await body({ direction: Out, account: '121', line: '20' })),
      await add(ktt, await body({ direction: Out, account: '121', line: '60' })),
      await add(ktt, await body({ direction: Out, account: '331', entry: 'NV008', line: '02' })),
      await add(ktt, await body({ direction: Out, account: '515', entry: 'NV051', line: '07' })),
      await edit(ktt, paid, { indicatorId: await lineId('30') }),
    ].map(answerOf);

    expect(answers).toEqual([
      [code.CashFlowMappingAccountPrivate, ['64171', group.hoanLong.name]],
      [code.CashFlowMappingAccountPrivate, ['64171', group.hoanLong.name]],
      [code.CashFlowMappingLineIsTotal, ['20']],
      [code.CashFlowMappingLineNotMapped, ['60']],
      [code.CashFlowMappingEntryMismatch, ['NV008', '331']],
      [code.CashFlowMappingEntryMismatch, ['NV051', '515']],
      [code.CashFlowMappingLineIsTotal, ['30']],
    ]);
    expect(await list()).toHaveLength(84);
  });

  it('R45, R46, R47 names every empty field (5e)', async () => {
    const sent = await body({ direction: Out, account: '121', line: '23' });
    const required = EApiErrorCode.CashFlowMappingFieldRequired;

    expect(answerOf(await add(ktt, { contraAccountId: sent.contraAccountId }))).toEqual([
      required,
      ['direction', 'indicatorId'],
    ]);
    expect(answerOf(await add(ktt, { ...sent, contraAccountId: null }))).toEqual([
      required,
      ['contraAccountId'],
    ]);
    expect(answerOf(await add(ktt, { ...sent, indicatorId: null }))).toEqual([
      required,
      ['indicatorId'],
    ]);
  });

  it('R34, R38, R41, R44, R53 refuses ids and values that name nothing', async () => {
    const sent = await body({ direction: Out, account: '121', line: '23' });
    const row = await find(Out, '331');

    const statuses = [
      await add(ktt, { ...sent, contraAccountId: MISSING }),
      await add(ktt, { ...sent, sampleEntryId: MISSING }),
      await add(ktt, { ...sent, indicatorId: MISSING }),
      await add(ktt, { ...sent, indicatorId: await lineId('111', 'B01') }),
      await edit(ktt, row, { expectedUpdatedAt: undefined }),
      await edit(ktt, row, { expectedUpdatedAt: 'hôm qua' }),
      await edit(ktt, row, { expectedUpdatedAt: '2026-W52-1' }),
      await remove(ktt, { ...row, updatedAt: '2026-W52-1' }),
      await add(ktt, { ...sent, isExcluded: null }),
      await askLookup({ direction: Out, accountId: MISSING }),
      await askLookup({ direction: 'X', accountId: row.contraAccount.id }),
    ].map(({ status }) => status);

    expect(statuses).toEqual(statuses.map(() => 400));
    expect(await list()).toHaveLength(84);
  });

  it('R58 a preloaded row whose sample transaction lost its cash line is refused with 5d', async () => {
    const row = await find(In, '515', 'NV051');
    const line = await app.prisma.sampleEntryLine.findFirstOrThrow({
      where: { sampleEntry: { code: 'NV051' }, creditAccount: { code: '515' } },
      select: { id: true },
    });
    await app.prisma.sampleEntryLine.delete({ where: { id: line.id } });

    expect(answerOf(await edit(ktt, row, { indicatorId: await lineId('27') }))).toEqual([
      EApiErrorCode.CashFlowMappingEntryMismatch,
      ['NV051', '515'],
    ]);
    expect(await find(In, '515', 'NV051')).toEqual(row);
  });

  it('R51 does not delete a preloaded row (7a)', async () => {
    const row = await find(Out, '331');

    expect(codeOf(await remove(ktt, row))).toBe(EApiErrorCode.CashFlowMappingSeeded);
    expect(await find(Out, '331')).toEqual(row);
  });

  it('R25, R26, R27 each write needs its own cell', async () => {
    const row = await added(N1);
    const sent = await body({ direction: Out, account: '121', line: '23' });
    const kt = await sessionWith([View, Update]);

    expect((await add(kt, sent)).status).toBe(403);
    expect((await remove(kt, row)).status).toBe(403);
    expect((await edit(kt, row)).status).toBe(200);
    await allow(app, CompanyRole.MANAGER, [[Fin02, Create]]);
    expect((await add(kt, sent)).status).toBe(201);
  });

  it('R28, R29 is refused without View, and to an administrator', async () => {
    // The head of HR holds no FIN-02 cell at Mindra, unlike at Hoàn Long.
    const { hrHead, administrator } = group.people;
    const companyId = group.mindra.id;

    for (const { email } of [hrHead, administrator]) {
      const session = await openSession(app, email, { ip: IP, companyId });
      const lookup = { direction: Out, accountId: await accountId('331') };
      expect((await app.api.get('/cash-flow-mappings', as(session))).status).toBe(403);
      expect((await askLookup(lookup, session)).status).toBe(403);
    }
  });

  it('E22, R30 an inactive company reads and looks up, but does not write', async () => {
    await app.prisma.company.update({
      where: { id: group.hoanLong.id },
      data: { status: 'INACTIVE' },
    });

    expect(await lookUp(Out, '331')).toEqual(['02', '331']);
    expect(codeOf(await add(ktt, await body({ direction: Out, account: '121', line: '23' })))).toBe(
      EApiErrorCode.CompanyInactive,
    );
  });

  it('E51, R55 an account with rows here and in 4.5 is stopped, but not deleted (issue #72)', async () => {
    const shares = await accountId('419');

    const deleted = await app.api.delete(`/accounts/${shares}`, as(ktt));
    const stopped = await app.api.post(`/accounts/${shares}/deactivate`, as(ktt));

    expect([deleted.status, codeOf(deleted)]).toEqual([409, EApiErrorCode.AccountInUse]);
    expect(stopped.status).toBe(200);
    expect(await find(Out, '419')).toMatchObject({ indicator: { code: '32' } });
    expect(await app.prisma.reportLineAccount.count({ where: { accountId: shares } })).toBe(1);
  });
});
