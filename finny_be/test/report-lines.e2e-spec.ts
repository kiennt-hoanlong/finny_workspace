import {
  BY_SUB_ACCOUNT_MENTION,
  EAccountScope,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EBalanceNature,
  EPermissionAction,
  EReportLineMethod,
  EReportSign,
  EReportTemplate,
  EReportTerm,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import { DEFAULT_ATTRIBUTES } from '../src/testing/report-attributes.fixtures';
import { allow, IGroup, ISession, openSession, setUpGroup } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { reportLineAccountSchema, reportLineSchema } from './support/catalog-schemas';
import { resetDatabase } from './support/database';
import { setReportAttributes } from './support/report-attributes';
import { mentionsSchema } from './support/schemas';
import { seedCatalogs } from './support/seed-catalogs';

const IP = '203.0.113.191';
const { Fin02 } = EAuditModule;
const { View, Create, Update, Delete } = EPermissionAction;
const { DebitBalance, DebitBalanceByPartner, CreditBalance, CreditTurnover } = EReportLineMethod;

type TRow = z.infer<typeof reportLineAccountSchema>;

/**
 * FIN-02 UC 4.5, sequence 14: the accounts under the lines of B01, B02, B03, on the preloaded
 * catalogues. The rules that hold only through the database (two equal rows added at once, two saves
 * of one row, a save of a row deleted meanwhile) are checked here.
 */
describe('FIN-02 UC 4.5: accounts of the report lines (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let ktt: ISession;

  const codeOf = (reply: IReply) => z.looseObject({ code: z.string() }).parse(reply.body).code;
  const mentionsOf = (reply: IReply) => mentionsSchema.parse(reply.body).mentions;
  const answerOf = (reply: IReply) => [codeOf(reply), mentionsOf(reply)];
  const rowOf = (reply: IReply): TRow => reportLineAccountSchema.parse(reply.data);

  const accountId = async (code: string): Promise<string> =>
    (await app.prisma.account.findFirstOrThrow({ where: { code } })).id;
  const lineId = async (template: EReportTemplate, code: string): Promise<string> =>
    (
      await app.prisma.reportLine.findUniqueOrThrow({
        where: { template_code: { template, code } },
      })
    ).id;

  const body = async (account: string | null, overrides: object = {}) => ({
    accountId: account === null ? null : await accountId(account),
    method: DebitBalanceByPartner,
    contraAccountId: null,
    sign: EReportSign.Plus,
    term: EReportTerm.Short,
    ...overrides,
  });

  /** "Thêm tài khoản con", shared, on the screen of the chart. */
  const addChildOf = async (parent: string, code: string, balanceNature: EBalanceNature) => {
    const { id, type } = await app.prisma.account.findFirstOrThrow({ where: { code: parent } });
    const reply = await app.api.post('/accounts', {
      ...as(ktt),
      body: {
        scope: EAccountScope.Shared,
        parentId: id,
        code,
        name: `Tài khoản con ${code}`,
        type,
        balanceNature,
        acknowledgeMissingRegulation: true,
      },
    });
    expect(reply.status).toBe(201);
  };

  const as = (session: ISession) => ({ ...session, ip: IP });
  const add = (session: ISession, line: string, sent: object): Promise<IReply> =>
    app.api.post(`/report-lines/${line}/accounts`, { ...as(session), body: sent });
  const edit = (session: ISession, line: string, row: TRow, change: object = {}): Promise<IReply> =>
    app.api.patch(`/report-lines/${line}/accounts/${row.id}`, {
      ...as(session),
      body: {
        accountId: row.account?.id ?? null,
        method: row.method,
        contraAccountId: row.contraAccount?.id ?? null,
        sign: row.sign,
        term: row.term,
        expectedUpdatedAt: row.updatedAt,
        ...change,
      },
    });
  const remove = (session: ISession, line: string, row: TRow): Promise<IReply> =>
    app.api.delete(
      `/report-lines/${line}/accounts/${row.id}?expectedUpdatedAt=${encodeURIComponent(row.updatedAt)}`,
      as(session),
    );
  const rowsOf = async (line: string, session = ktt): Promise<TRow[]> =>
    z
      .array(reportLineAccountSchema)
      .parse((await app.api.get(`/report-lines/${line}/accounts`, as(session))).data);
  const linesOf = async (template: EReportTemplate) =>
    z
      .array(reportLineSchema)
      .parse((await app.api.get(`/report-lines?template=${template}`, as(ktt))).data);
  const added = async (line: string, sent: object): Promise<TRow> => {
    const reply = await add(ktt, line, sent);
    expect(reply.status).toBe(201);
    return rowOf(reply);
  };
  /** G1 of the test cases: line 134 of B01, 131, per partner, plus, short term. */
  const addG1 = async () => {
    const line = await lineId('B01', '134');
    return { line, row: await added(line, await body('131')) };
  };
  const logsOf = (objectId: string) =>
    app.prisma.auditLog.findMany({
      where: { objectType: EAuditObjectType.ReportLineAccount, objectId },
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
  /** 64171 of Hoàn Long, and 1368 stopped, as the data of the test cases. */
  const addSpecialAccounts = async () => {
    const parent = await app.prisma.account.findFirstOrThrow({ where: { code: '6417' } });
    await app.prisma.account.create({
      data: {
        code: '64171',
        name: 'Chi phí riêng',
        level: 3,
        type: 'EXPENSE',
        parentId: parent.id,
        companyId: group.hoanLong.id,
      },
    });
    await app.prisma.account.updateMany({ where: { code: '1368' }, data: { status: 'INACTIVE' } });
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    seedCatalogs();
    await setReportAttributes(app.prisma);
    group = await setUpGroup(app);
    ktt = await openSession(app, group.people.chiefAccountant.email, {
      ip: IP,
      companyId: group.hoanLong.id,
    });
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await app.close();
  });

  it('H05, H06, H11 gives the lines of a statement in order, with their tree and counts', async () => {
    const b01 = await linesOf('B01');
    const byCode = new Map(b01.map((line) => [line.code, line]));

    expect(b01).toHaveLength(126);
    expect(byCode.get('110')?.parentId).toBe(byCode.get('100')?.id);
    expect(byCode.get('111')).toMatchObject({
      parentId: byCode.get('110')?.id,
      accountCount: 3,
      isAssignable: true,
    });
    expect(byCode.get('110')).toMatchObject({
      isTotal: true,
      formula: '111 + 112',
      isAssignable: false,
    });
    expect(byCode.get('122')?.isNegative).toBe(true);
    const b02 = await linesOf('B02');
    expect(b02).toHaveLength(21);
    expect(b02.every(({ parentId }) => parentId === null)).toBe(true);
    expect(b02.find(({ code }) => code === '10')).toMatchObject({
      isTotal: true,
      formula: '01 - 02',
    });
  });

  it('H07, H08, H09 gives the preloaded rows of a line, none to line 60 of B03', async () => {
    expect(
      (await rowsOf(await lineId('B02', '01'))).map(({ account, method, sign, term }) => [
        account?.code,
        method,
        sign,
        term,
      ]),
    ).toEqual([
      ['511', 'CREDIT_TURNOVER_EXCL_CLOSING', 'PLUS', 'NONE'],
      ['511', 'DEBIT_TURNOVER_EXCL_CLOSING', 'MINUS', 'NONE'],
    ]);
    const b03 = await linesOf('B03');
    expect(b03.some(({ isAssignable }) => isAssignable)).toBe(false);
    expect(await rowsOf(await lineId('B03', '02'))).toEqual([
      expect.objectContaining({ account: null, method: 'CASH_FLOW_LINE', isSeeded: true }),
    ]);
    expect(await rowsOf(await lineId('B03', '60'))).toEqual([]);
  });

  it('H14, H16, H18 adds, edits and deletes a row, each with its values in the log', async () => {
    const { line, row } = await addG1();
    expect(row).toMatchObject({ isSeeded: false, account: { code: '131' } });

    const saved = rowOf(await edit(ktt, line, row, { sign: EReportSign.Minus }));
    expect(saved.sign).toBe('MINUS');
    expect((await remove(ktt, line, saved)).status).toBe(204);

    expect(await rowsOf(line)).toEqual([]);
    const logs = await logsOf(row.id);
    expect(logs.map(({ action }) => action)).toEqual([
      EAuditAction.Create,
      EAuditAction.Update,
      EAuditAction.Delete,
    ]);
    expect(logs[1]).toMatchObject({
      before: { accountCode: '131', reportLineCode: '134', sign: 'PLUS' },
      after: { sign: 'MINUS' },
    });
    expect(logs[2]?.before).toMatchObject({ accountCode: '131', sign: 'MINUS' });
  });

  it('H15 keeps a contra account with a turnover on B02', async () => {
    const line = await lineId('B02', '21');

    const row = await added(
      line,
      await body('711', {
        method: CreditTurnover,
        contraAccountId: await accountId('911'),
        term: EReportTerm.None,
      }),
    );

    expect(row.contraAccount?.code).toBe('911');
  });

  it('H17, R22 edits a preloaded row, which stays preloaded and is not deleted (6a)', async () => {
    const line = await lineId('B02', '01');
    const [seeded] = await rowsOf(line);
    if (!seeded) throw new Error('line 01 of B02 has a preloaded row');

    const saved = rowOf(await edit(ktt, line, seeded, { method: CreditTurnover }));

    expect(saved).toMatchObject({ method: CreditTurnover, isSeeded: true });
    expect(codeOf(await remove(ktt, line, saved))).toBe(EApiErrorCode.ReportLineAccountSeeded);
    expect(await rowsOf(line)).toHaveLength(2);
  });

  it('H19 shows a row added at Mindra to Hoàn Long', async () => {
    const line = await lineId('B01', '151');
    const atMindra = await openSession(app, group.people.chiefAccountant.email, {
      ip: IP,
      companyId: group.mindra.id,
    });

    const sent = await body('131', { method: CreditTurnover, term: EReportTerm.None });
    expect((await add(atMindra, line, sent)).status).toBe(201);

    const atHoanLong = await openSession(app, group.people.chiefAccountant.email, {
      ip: IP,
      companyId: group.hoanLong.id,
    });
    expect(await rowsOf(line, atHoanLong)).toHaveLength(1);
  });

  it('E04, E10 saves every preloaded row of B01, B02 again without a change', async () => {
    const rows = await app.prisma.reportLineAccount.findMany({
      where: { reportLine: { template: { in: ['B01', 'B02'] } } },
      select: { reportLineId: true },
      distinct: ['reportLineId'],
    });

    const refused: unknown[] = [];
    for (const { reportLineId } of rows) {
      for (const row of await rowsOf(reportLineId)) {
        const reply = await edit(ktt, reportLineId, row);
        if (reply.status !== 200) refused.push([row.account?.code, row.method, reply.body]);
      }
    }

    expect(refused).toEqual([]);
  }, 120_000);

  it('E09, E13, E14 takes 333 per sub-account, and rows that differ by term or contra account', async () => {
    const none = { term: EReportTerm.None };
    const receivables = await lineId('B01', '131');
    const interest = await lineId('B02', '24');

    const replies = [
      await add(
        ktt,
        await lineId('B01', '153'),
        await body('333', { ...none, method: EReportLineMethod.DebitBalanceBySubAccount }),
      ),
      await add(
        ktt,
        await lineId('B01', '336'),
        await body('3387', { ...none, method: CreditBalance }),
      ),
      await add(ktt, receivables, await body('131', { term: EReportTerm.Long })),
      await add(
        ktt,
        interest,
        await body('635', {
          ...none,
          method: EReportLineMethod.DebitTurnoverExclClosing,
          contraAccountId: await accountId('911'),
        }),
      ),
    ];

    expect(replies.map(({ status }) => status)).toEqual([201, 201, 201, 201]);
  });

  it('E16 keeps one of two equal rows added at once', async () => {
    const line = await lineId('B01', '134');
    const sent = await body('131');

    const replies = await Promise.all([add(ktt, line, sent), add(ktt, line, sent)]);

    expect(replies.map(({ status }) => status).sort()).toEqual([201, 409]);
    const refused = replies.find(({ status }) => status === 409);
    expect(refused && codeOf(refused)).toBe(EApiErrorCode.ReportLineAccountTaken);
    expect(await rowsOf(line)).toHaveLength(1);
  });

  it('E17 keeps the row as whoever saved first left it, and refuses the later save', async () => {
    const { line, row } = await addG1();
    const kt = await sessionWith([View, Update]);

    const first = rowOf(await edit(kt, line, row, { sign: EReportSign.Minus }));
    const second = await edit(ktt, line, row, { term: EReportTerm.Long });

    expect(second.status).toBe(409);
    expect(codeOf(second)).toBe(EApiErrorCode.ReportLineAccountChanged);
    expect(mentionsOf(second).slice(0, 3)).toEqual(['131', '134', group.people.salesHead.name]);
    expect(await rowsOf(line)).toEqual([first]);
  });

  it('E17 refuses to delete a row someone else changed since it was read', async () => {
    const { line, row } = await addG1();
    const kt = await sessionWith([View, Update]);
    const first = rowOf(await edit(kt, line, row, { sign: EReportSign.Minus }));

    expect(codeOf(await remove(ktt, line, row))).toBe(EApiErrorCode.ReportLineAccountChanged);
    expect(await rowsOf(line)).toEqual([first]);
  });

  it('E17 tells the caller when they saved the row themselves in another tab', async () => {
    const { line, row } = await addG1();
    await edit(ktt, line, row, { sign: EReportSign.Minus });

    const second = await edit(ktt, line, row, { term: EReportTerm.Long });

    expect(codeOf(second)).toBe(EApiErrorCode.ReportLineAccountChangedByYou);
    expect(mentionsOf(second).slice(0, 2)).toEqual(['131', '134']);
  });

  it('E17 lets one of two saves of the same reading through at once', async () => {
    const { line, row } = await addG1();

    const replies = await Promise.all([
      edit(ktt, line, row, { sign: EReportSign.Minus }),
      edit(ktt, line, row, { term: EReportTerm.Long }),
    ]);

    expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
    const saved = replies.find(({ status }) => status === 200);
    expect(await rowsOf(line)).toEqual([saved && rowOf(saved)]);
  });

  it('E18 refuses to save a row deleted meanwhile, and does not make it again', async () => {
    const { line, row } = await addG1();
    const kt = await sessionWith([View, Update]);
    expect((await remove(ktt, line, row)).status).toBe(204);

    const late = await edit(kt, line, row, { sign: EReportSign.Minus });

    expect(late.status).toBe(409);
    expect(codeOf(late)).toBe(EApiErrorCode.ReportLineAccountRemoved);
    expect(mentionsOf(late).slice(0, 3)).toEqual(['131', '134', group.people.chiefAccountant.name]);
    expect(codeOf(await remove(ktt, line, row))).toBe(EApiErrorCode.ReportLineAccountRemoved);
    expect(await rowsOf(line)).toEqual([]);
  });

  it('E53, R15, R57 a stopped account stays on its row and is not chosen anew', async () => {
    await addSpecialAccounts();
    await app.prisma.account.updateMany({ where: { code: '419' }, data: { status: 'INACTIVE' } });
    const shares = await lineId('B01', '415');
    const [seeded] = await rowsOf(shares);
    if (!seeded) throw new Error('line 415 of B01 has a preloaded row');
    expect((await edit(ktt, shares, seeded, { sign: EReportSign.Plus })).status).toBe(200);

    const { line, row } = await addG1();
    const stopped = { method: DebitBalance, term: EReportTerm.None };
    const refusal = [EApiErrorCode.ReportLineAccountInactive, ['1368', 'accountId']];
    expect(answerOf(await add(ktt, line, await body('1368', stopped)))).toEqual(refusal);
    expect(
      answerOf(await edit(ktt, line, row, { ...stopped, accountId: await accountId('1368') })),
    ).toEqual(refusal);
    expect(
      (
        await add(ktt, line, {
          ...(await body('131')),
          accountId: '6f1c2c1e-6b1e-4f6e-9d59-0d6d5a6f0a11',
        })
      ).status,
    ).toBe(400);
    expect(await rowsOf(line)).toEqual([row]);
  });

  it('E55, US-13 H08 a child added under 1281 takes cash equivalents, as its parent does', async () => {
    await addChildOf('1281', '12811', EBalanceNature.Debit);
    const line = await lineId('B01', '112');

    const replies = [
      await add(
        ktt,
        line,
        await body('12811', { method: DebitBalance, term: EReportTerm.CashEquivalent }),
      ),
      await add(ktt, line, await body('3411', { method: CreditBalance, term: EReportTerm.Long })),
    ];

    expect(replies.map(({ status }) => status)).toEqual([201, 201]);
  });

  it('US-13 R01, R02, R03, R04 5b reads the balance of the account itself', async () => {
    await addChildOf('131', '1311', EBalanceNature.Both);
    const line = await lineId('B01', '136');
    const none = { term: EReportTerm.None };
    const { NetBalance, DebitBalanceBySubAccount, CreditBalanceBySubAccount } = EReportLineMethod;
    const refused = EApiErrorCode.ReportLineAccountMethodNotAllowed;
    const preloaded = await rowsOf(line);

    const answers = [
      await add(ktt, line, await body('1388', { method: NetBalance, ...none })),
      await add(ktt, line, await body('333', { method: CreditBalance, ...none })),
      await add(ktt, line, await body('1388', { method: DebitBalanceBySubAccount, ...none })),
      await add(ktt, line, await body('1311', { method: NetBalance, ...none })),
    ].map(answerOf);

    expect(answers).toEqual([
      [refused, ['1388']],
      [refused, ['333', BY_SUB_ACCOUNT_MENTION]],
      [refused, ['1388']],
      [refused, ['1311']],
    ]);
    expect(await rowsOf(line)).toEqual(preloaded);
    expect(
      await app.prisma.auditLog.count({
        where: { objectType: EAuditObjectType.ReportLineAccount },
      }),
    ).toBe(0);
    // H06, E20, E17: what the same rules let through.
    await added(line, await body('3383', { method: DebitBalanceBySubAccount, ...none }));
    await added(line, await body('33311', { method: CreditBalanceBySubAccount, ...none }));
    await added(line, await body('1381', { method: NetBalance, ...none }));
  });

  it('US-13 R05, R06, R07 5e reads how the account is split by term', async () => {
    await addChildOf('1121', '11211', EBalanceNature.Debit);
    const line = await lineId('B01', '134');
    const { Short, Long, CashEquivalent } = EReportTerm;
    const method = DebitBalance;

    const answers = [
      await add(ktt, line, await body('112', { method, term: Short })),
      await add(ktt, line, await body('11211', { method, term: Long })),
      await add(ktt, line, await body('131', { term: CashEquivalent })),
      await add(ktt, line, await body('1282', { method, term: CashEquivalent })),
    ].map(answerOf);

    expect(answers).toEqual([
      [EApiErrorCode.ReportLineAccountTermNotAllowed, ['112']],
      [EApiErrorCode.ReportLineAccountTermNotAllowed, ['11211']],
      [EApiErrorCode.ReportLineAccountCashEquivalent, ['131']],
      [EApiErrorCode.ReportLineAccountCashEquivalent, ['1282']],
    ]);
    expect(await rowsOf(line)).toEqual([]);
  });

  it('US-13 E21 a row from before the rules still shows, and is saved once its method is one', async () => {
    const line = await lineId('B01', '136');
    const none = { term: EReportTerm.None };
    await app.prisma.reportLineAccount.create({
      data: {
        reportLineId: line,
        accountId: await accountId('1388'),
        method: DebitBalance,
        sign: EReportSign.Plus,
        term: EReportTerm.None,
      },
    });
    const row = (await rowsOf(line)).find(({ account }) => account?.code === '1388');
    if (!row) throw new Error('The row is not listed');

    expect(answerOf(await edit(ktt, line, row))).toEqual([
      EApiErrorCode.ReportLineAccountMethodNotAllowed,
      ['1388'],
    ]);
    const saved = await edit(ktt, line, row, {
      ...none,
      method: EReportLineMethod.DebitBalanceByObject,
    });
    expect(saved.status).toBe(200);
  });

  it('US-13 E18 before the seed update every account is refused by the values of the columns', async () => {
    await app.prisma.account.updateMany({ data: DEFAULT_ATTRIBUTES });
    await app.prisma.account.updateMany({
      where: { code: '1381' },
      data: { balanceNature: EBalanceNature.Both },
    });
    const line = await lineId('B01', '134');
    const none = { term: EReportTerm.None };
    const bySubAccount = EReportLineMethod.DebitBalanceBySubAccount;

    const answers = [
      await add(ktt, line, await body('1282', { method: DebitBalance })),
      await add(ktt, line, await body('3383', { method: bySubAccount, ...none })),
      await add(ktt, line, await body('1381', { method: DebitBalance, ...none })),
    ].map(answerOf);

    expect(answers).toEqual([
      [EApiErrorCode.ReportLineAccountTermNotAllowed, ['1282']],
      [EApiErrorCode.ReportLineAccountMethodNotAllowed, ['3383']],
      [EApiErrorCode.ReportLineAccountMethodNotAllowed, ['1381']],
    ]);
  });

  it('R01, R02, R03, R56 names every empty field (5c)', async () => {
    const line = await lineId('B01', '134');
    const required = EApiErrorCode.ReportLineAccountFieldRequired;
    // `undefined` leaves the field out of the JSON.
    const withoutSign = await body('131', { sign: undefined });
    const withoutTerm = await body('131', { term: undefined });

    expect(answerOf(await add(ktt, line, withoutSign))).toEqual([required, ['sign']]);
    expect(answerOf(await add(ktt, line, withoutTerm))).toEqual([required, ['term']]);
    expect(answerOf(await add(ktt, line, await body(null, { method: null })))).toEqual([
      required,
      ['accountId', 'method'],
    ]);
    expect(await rowsOf(line)).toEqual([]);
  });

  it('R56 names the empty fields before a change made meanwhile, as the diagram does', async () => {
    const { line, row } = await addG1();
    await edit(ktt, line, row, { sign: EReportSign.Minus });

    expect(answerOf(await edit(ktt, line, row, { sign: null }))).toEqual([
      EApiErrorCode.ReportLineAccountFieldRequired,
      ['sign'],
    ]);
  });

  it('refuses a time that is no instant, on a save and on a delete', async () => {
    const { line, row } = await addG1();
    const stale = { ...row, updatedAt: '2026-W52-1' };

    expect((await edit(ktt, line, stale)).status).toBe(400);
    expect((await remove(ktt, line, stale)).status).toBe(400);
    expect(await rowsOf(line)).toEqual([row]);
  });

  it('R04, R08, R09, R10, R11, R14, R16, R18 refuses what the form does not offer', async () => {
    await addSpecialAccounts();
    const { line, row } = await addG1();
    const onB02 = await lineId('B02', '21');
    const contraAccountId = await accountId('911');
    const none = { term: EReportTerm.None };
    const code = EApiErrorCode;

    const answers = [
      await add(ktt, line, await body('131', { method: DebitBalance })),
      await add(ktt, line, await body('333', { method: CreditBalance, ...none })),
      await edit(ktt, line, row, { method: DebitBalance }),
      await add(ktt, onB02, await body('711', { method: CreditBalance, contraAccountId, ...none })),
      await add(
        ktt,
        line,
        await body('131', { method: EReportLineMethod.DebitTurnover, contraAccountId }),
      ),
      await add(ktt, line, await body('64171', { method: DebitBalance, ...none })),
      await add(
        ktt,
        onB02,
        await body('711', {
          method: CreditTurnover,
          contraAccountId: await accountId('64171'),
          ...none,
        }),
      ),
      await add(ktt, line, await body('111', { method: DebitBalance })),
      await add(ktt, line, await body('131', { term: EReportTerm.CashEquivalent })),
      await add(ktt, line, await body('111', { method: EReportLineMethod.CashFlowLine, ...none })),
      await add(ktt, onB02, await body('111', { method: EReportLineMethod.CashFlowLine, ...none })),
    ].map(answerOf);

    expect(answers).toEqual([
      [code.ReportLineAccountMethodNotAllowed, ['131']],
      [code.ReportLineAccountMethodNotAllowed, ['333', BY_SUB_ACCOUNT_MENTION]],
      [code.ReportLineAccountMethodNotAllowed, ['131']],
      [code.ReportLineAccountContraNotTurnover, []],
      [code.ReportLineAccountContraOnB01, []],
      [code.ReportLineAccountPrivate, ['64171', group.hoanLong.name, 'accountId']],
      [code.ReportLineAccountPrivate, ['64171', group.hoanLong.name, 'contraAccountId']],
      [code.ReportLineAccountTermNotAllowed, ['111']],
      [code.ReportLineAccountCashEquivalent, ['131']],
      [code.ReportLineAccountCashFlowMethod, []],
      [code.ReportLineAccountCashFlowMethod, []],
    ]);
    expect(await rowsOf(line)).toEqual([row]);
  });

  it('R12, R13 refuses an equal row, whatever its sign (5a)', async () => {
    const { line, row } = await addG1();
    const other = await added(
      line,
      await body('131', { method: EReportLineMethod.CreditBalanceByPartner }),
    );
    const taken = EApiErrorCode.ReportLineAccountTaken;

    expect(codeOf(await add(ktt, line, await body('131', { sign: EReportSign.Minus })))).toBe(
      taken,
    );
    expect(codeOf(await edit(ktt, line, other, { method: DebitBalanceByPartner }))).toBe(taken);
    expect((await edit(ktt, line, row)).status).toBe(200);
  });

  it('R17, R24 refuses values outside the lists, and lines or rows that are not there', async () => {
    const { line, row } = await addG1();
    const missing = '6f1c2c1e-6b1e-4f6e-9d59-0d6d5a6f0a11';

    const statuses = [
      await add(ktt, line, await body('131', { method: 'KHAC' })),
      await add(ktt, line, await body('131', { sign: 'X' })),
      await add(ktt, line, await body('131', { term: 'X' })),
      await add(ktt, missing, await body('131')),
      await edit(ktt, line, { ...row, id: missing }),
    ].map(({ status }) => status);

    expect(statuses).toEqual([400, 400, 400, 404, 404]);
  });

  it('R19, R20, R21 locks total lines and every line of B03 (QT-93 h)', async () => {
    const locked = EApiErrorCode.ReportLineLocked;
    const onB03 = await lineId('B03', '02');
    const [seeded] = await rowsOf(onB03);
    if (!seeded) throw new Error('line 02 of B03 has a preloaded row');
    const cash = { ...(await body('111')), method: DebitBalance, term: EReportTerm.None };

    const codes = [
      await add(ktt, await lineId('B01', '110'), cash),
      await add(ktt, onB03, cash),
      await add(ktt, await lineId('B03', '60'), cash),
      await edit(ktt, onB03, seeded, { sign: EReportSign.Minus }),
      await remove(ktt, onB03, seeded),
    ].map(codeOf);

    expect(codes).toEqual([locked, locked, locked, locked, locked]);
    expect(await rowsOf(onB03)).toEqual([seeded]);
  });

  it('R23 has no route that writes a line', async () => {
    const line = await lineId('B01', '134');
    const statuses = [
      await app.api.post('/report-lines', { ...as(ktt), body: { code: '999' } }),
      await app.api.patch(`/report-lines/${line}`, { ...as(ktt), body: { name: 'Khác' } }),
      await app.api.delete(`/report-lines/${line}`, as(ktt)),
    ].map(({ status }) => status);

    expect(statuses).toEqual([404, 404, 404]);
  });

  it('R25 View and Update edit, but neither add nor delete', async () => {
    const { line, row } = await addG1();
    const kt = await sessionWith([View, Update]);

    expect((await add(kt, line, await body('111'))).status).toBe(403);
    expect((await remove(kt, line, row)).status).toBe(403);
    expect((await edit(kt, line, row, { sign: EReportSign.Minus })).status).toBe(200);
  });

  it('R26, R27 View and Create add, but neither edit nor delete', async () => {
    const line = await lineId('B01', '134');
    const nt = await sessionWith([View, Create]);
    const row = rowOf(await add(nt, line, await body('131')));

    expect((await edit(nt, line, row)).status).toBe(403);
    expect((await remove(nt, line, row)).status).toBe(403);
  });

  it('R28, R29 is refused without View, and to an administrator', async () => {
    const line = await lineId('B01', '134');
    // The head of HR holds no FIN-02 cell at Mindra, unlike at Hoàn Long.
    const { hrHead, administrator } = group.people;
    const companyId = group.mindra.id;

    for (const { email } of [hrHead, administrator]) {
      const session = await openSession(app, email, { ip: IP, companyId });
      expect((await app.api.get('/report-lines?template=B01', as(session))).status).toBe(403);
      expect((await app.api.get(`/report-lines/${line}/accounts`, as(session))).status).toBe(403);
    }
  });

  it('R30, E22 an inactive company reads but does not write', async () => {
    const line = await lineId('B01', '134');
    await app.prisma.company.update({
      where: { id: group.hoanLong.id },
      data: { status: 'INACTIVE' },
    });

    expect(codeOf(await add(ktt, line, await body('131')))).toBe(EApiErrorCode.CompanyInactive);
    expect(await rowsOf(line)).toEqual([]);
  });

  it('needs the Delete cell to delete', async () => {
    const { line, row } = await addG1();
    const remover = await sessionWith([View, Delete]);

    expect((await remove(remover, line, row)).status).toBe(204);
  });
});
