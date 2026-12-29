import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECatalogStatus,
  EDefaultAccountScope,
  EEntryLineRole,
  EEntrySide,
  EPermissionAction,
  ETransactionKind,
  SYSTEM_VOUCHER_TYPE_CODE,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import { allow, createCompany, IGroup, ISession, openSession, setUpGroup } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { defaultAccountSchema } from './support/catalog-schemas';
import { resetDatabase } from './support/database';
import { mentionsSchema } from './support/schemas';
import { versionOf } from './support/versions';

const IP = '203.0.113.191';
const { Active, Inactive } = ECatalogStatus;
const { Shared, Company } = EDefaultAccountScope;
const { Fin02 } = EAuditModule;
const { View, Update } = EPermissionAction;
const { Cash, Receivable, Payable } = EEntryLineRole;

type TRow = z.infer<typeof defaultAccountSchema>;

/**
 * FIN-02 UC 4.12, sequence 21: "Tài khoản ngầm định", shared by the group or a company's own
 * (QT-01, QT-50). One combination of scope, voucher type, kind and line role, empty ones equal,
 * holds one row: the database settles two saves at once.
 */
describe('FIN-02 UC 4.12: default accounts (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let ktt: ISession;
  let pkt: string;
  let accounts: Record<'a1111' | 'a1112' | 'a131' | 'stopped' | 'hl' | 'md', string>;

  const codeOf = (reply: IReply) => z.looseObject({ code: z.string() }).parse(reply.body).code;
  const mentionsOf = (reply: IReply) => mentionsSchema.parse(reply.body).mentions;
  const rowOf = (reply: IReply): TRow => defaultAccountSchema.parse(reply.data);

  /** A shared account of level 1, or one of a company under the shared account it extends. */
  const account = async (code: string, companyId: string | null = null): Promise<string> =>
    (
      await app.prisma.account.create({
        data: {
          code,
          name: `Tài khoản ${code}`,
          level: companyId ? 2 : 1,
          type: 'ASSET',
          companyId,
          parentId: companyId ? await account(code.slice(0, -1)) : null,
        },
      })
    ).id;

  const body = (overrides: object = {}) => ({
    scope: Shared,
    voucherTypeId: pkt,
    transactionKind: null,
    lineRole: Cash,
    side: EEntrySide.Credit,
    accountId: accounts.a1111,
    ...overrides,
  });

  const add = (session: ISession, overrides: object = {}): Promise<IReply> =>
    app.api.post('/default-accounts', { ...session, ip: IP, body: body(overrides) });
  /** Each write is made on the row as it is now. */
  const edit = async (session: ISession, id: string, overrides: object = {}): Promise<IReply> =>
    app.api.patch(`/default-accounts/${id}`, {
      ...session,
      ip: IP,
      body: { ...body(overrides), expectedUpdatedAt: await versionOf(app, 'defaultAccount', id) },
    });
  const act = async (session: ISession, id: string, action: string): Promise<IReply> =>
    app.api.post(`/default-accounts/${id}/${action}`, {
      ...session,
      ip: IP,
      body: { expectedUpdatedAt: await versionOf(app, 'defaultAccount', id) },
    });
  const added = async (overrides: object = {}, session: ISession = ktt): Promise<TRow> => {
    const reply = await add(session, overrides);
    expect(reply.status).toBe(201);
    return rowOf(reply);
  };
  const list = (session: ISession, query = ''): Promise<TRow[]> =>
    app.api
      .get(`/default-accounts${query}`, { token: session.token })
      .then((reply) => z.array(defaultAccountSchema).parse(reply.data));
  const logOf = (objectId: string, action: EAuditAction) =>
    app.prisma.auditLog.findMany({
      where: { objectType: EAuditObjectType.DefaultAccount, objectId, action },
    });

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
    pkt = (
      await app.prisma.voucherType.findUniqueOrThrow({ where: { code: SYSTEM_VOUCHER_TYPE_CODE } })
    ).id;
    accounts = {
      a1111: await account('1111'),
      a1112: await account('1112'),
      a131: await account('131'),
      stopped: await account('1113'),
      hl: await account('64279', group.hoanLong.id),
      md: await account('11219', group.mindra.id),
    };
    await app.prisma.account.update({
      where: { id: accounts.stopped },
      data: { status: Inactive },
    });
  });

  afterAll(() => app.close());

  it('H13 adds a shared row in use and logs it', async () => {
    const row = await added({ lineRole: Receivable, accountId: accounts.a131 });

    expect(row).toMatchObject({ company: null, status: Active, lineRole: Receivable });
    expect(await logOf(row.id, EAuditAction.Create)).toHaveLength(1);
  });

  it('H14, E19 a company row belongs to the working company and takes its own or a shared account', async () => {
    const own = await added({ scope: Company, accountId: accounts.hl });
    const shared = await added({ scope: Company, lineRole: Payable, accountId: accounts.a1112 });

    expect(own.company?.id).toBe(group.hoanLong.id);
    expect(shared.company?.id).toBe(group.hoanLong.id);
  });

  it('H12, E27, R40 list the working company rows first and never another company row', async () => {
    await added({ voucherTypeId: null });
    await added({ lineRole: Receivable });
    await added({ scope: Company });
    const md = await openSession(app, group.people.chiefAccountant.email, {
      ip: IP,
      companyId: group.mindra.id,
    });
    const mdRow = await added({ scope: Company, accountId: accounts.md }, md);
    const stopped = await added({ lineRole: Payable });
    await act(ktt, stopped.id, 'deactivate');

    const rows = await list(ktt);

    expect(
      rows.map((row) => [row.company?.id ?? null, row.voucherType?.code ?? null, row.lineRole]),
    ).toEqual([
      [group.hoanLong.id, SYSTEM_VOUCHER_TYPE_CODE, Cash],
      [null, SYSTEM_VOUCHER_TYPE_CODE, Receivable],
      [null, null, Cash],
    ]);
    expect((await edit(ktt, mdRow.id)).status).toBe(404);
    expect((await act(ktt, mdRow.id, 'deactivate')).status).toBe(404);
  });

  it('E26 filters by scope, line role and status', async () => {
    await added();
    await added({ scope: Company });
    const stopped = await added({ lineRole: Payable });
    await act(ktt, stopped.id, 'deactivate');

    expect(await list(ktt, '?scope=COMPANY')).toHaveLength(1);
    expect(await list(ktt, `?lineRole=${Payable}`)).toHaveLength(0);
    expect(await list(ktt, `?lineRole=${Payable}&status=ALL`)).toHaveLength(1);
  });

  it('H15, E21 an edit keeps its own combination and logs before and after', async () => {
    const row = await added();

    const saved = rowOf(await edit(ktt, row.id, { accountId: accounts.a1112 }));

    expect(saved.account.code).toBe('1112');
    const [line] = await logOf(row.id, EAuditAction.Update);
    expect(line?.before).toMatchObject({ accountId: accounts.a1111 });
    expect(line?.after).toMatchObject({ accountId: accounts.a1112 });
  });

  it('E17, E20, R33 refuse a second row of one combination, blanks equal, stopped or not', async () => {
    const first = await added({ voucherTypeId: null });
    await act(ktt, first.id, 'deactivate');
    const other = await added({ voucherTypeId: null, lineRole: Payable });

    expect(codeOf(await add(ktt, { voucherTypeId: null }))).toBe(EApiErrorCode.DefaultAccountTaken);
    expect(codeOf(await edit(ktt, other.id, { voucherTypeId: null }))).toBe(
      EApiErrorCode.DefaultAccountTaken,
    );
    expect(await app.prisma.defaultAccount.count()).toBe(2);
  });

  it('E18 a company row and a shared row of one combination live side by side', async () => {
    await added();

    expect((await add(ktt, { scope: Company })).status).toBe(201);
    expect((await add(ktt, { transactionKind: ETransactionKind.SupplierPayment })).status).toBe(
      201,
    );
  });

  it('E16 two adds of one combination at once keep one row', async () => {
    const replies = await Promise.all([add(ktt), add(ktt)]);

    expect(replies.map((reply) => reply.status).sort()).toEqual([201, 409]);
    expect(await app.prisma.defaultAccount.count()).toBe(1);
  });

  it('R30, R31, R32 name the empty required field', async () => {
    const replies = [
      await add(ktt, { lineRole: null }),
      await add(ktt, { side: null }),
      await add(ktt, { accountId: null }),
    ];

    expect(replies.map((reply) => [codeOf(reply), mentionsOf(reply)])).toEqual([
      [EApiErrorCode.DefaultAccountFieldRequired, ['lineRole']],
      [EApiErrorCode.DefaultAccountFieldRequired, ['side']],
      [EApiErrorCode.DefaultAccountFieldRequired, ['accountId']],
    ]);
    expect(await app.prisma.defaultAccount.count()).toBe(0);
  });

  it('R34, R35, R36 refuse an account outside the scope, a stopped account and voucher type', async () => {
    await app.prisma.voucherType.update({ where: { id: pkt }, data: { status: Inactive } });
    try {
      expect(codeOf(await add(ktt, { voucherTypeId: null, accountId: accounts.hl }))).toBe(
        EApiErrorCode.DefaultAccountAccountNotAllowed,
      );
      expect(
        codeOf(await add(ktt, { voucherTypeId: null, scope: Company, accountId: accounts.md })),
      ).toBe(EApiErrorCode.DefaultAccountAccountNotAllowed);
      expect(codeOf(await add(ktt, { voucherTypeId: null, accountId: accounts.stopped }))).toBe(
        EApiErrorCode.DefaultAccountAccountNotAllowed,
      );
      const stopped = await add(ktt);
      expect([codeOf(stopped), mentionsOf(stopped)]).toEqual([
        EApiErrorCode.DefaultAccountVoucherTypeNotActive,
        [SYSTEM_VOUCHER_TYPE_CODE],
      ]);
    } finally {
      await app.prisma.voucherType.update({ where: { id: pkt }, data: { status: Active } });
    }
    expect(await app.prisma.defaultAccount.count()).toBe(0);
  });

  it('R37 a company row moved to shared keeps no company account', async () => {
    const row = await added({ scope: Company, accountId: accounts.hl });

    expect(codeOf(await edit(ktt, row.id, { scope: Shared, accountId: accounts.hl }))).toBe(
      EApiErrorCode.DefaultAccountAccountNotAllowed,
    );
  });

  it('R38, R39 refuse values outside the lists and a company sent in the body', async () => {
    expect((await add(ktt, { lineRole: 'KHAC' })).status).toBe(400);
    expect((await add(ktt, { scope: Company, companyId: group.mindra.id })).status).toBe(400);
    expect(await app.prisma.defaultAccount.count()).toBe(0);
  });

  it('H16, H17, H18, R28 stop, edit while stopped, reuse; a repeated command changes nothing', async () => {
    const row = await added();

    expect(rowOf(await act(ktt, row.id, 'deactivate')).status).toBe(Inactive);
    expect(rowOf(await act(ktt, row.id, 'deactivate')).status).toBe(Inactive);
    expect(rowOf(await edit(ktt, row.id, { side: EEntrySide.Debit })).status).toBe(Inactive);
    expect(rowOf(await act(ktt, row.id, 'reactivate')).status).toBe(Active);
    expect(await logOf(row.id, EAuditAction.Update)).toHaveLength(3);
  });

  it('R41, R42 there is no delete; an unknown row is not found', async () => {
    const row = await added();

    expect([404, 405]).toContain(
      (await app.api.delete(`/default-accounts/${row.id}`, { ...ktt, ip: IP })).status,
    );
    expect(await app.prisma.defaultAccount.count()).toBe(1);
    expect((await edit(ktt, '00000000-0000-4000-8000-000000000000')).status).toBe(404);
  });

  it('H20, R45 UC 4.2 1c: an account an active row uses is neither stopped nor deleted', async () => {
    const row = await added({ voucherTypeId: null });
    const stop = () => app.api.post(`/accounts/${accounts.a1111}/deactivate`, { ...ktt, ip: IP });

    const refused = await stop();
    expect([codeOf(refused), mentionsOf(refused)]).toEqual([
      EApiErrorCode.AccountUsedByDefaultAccount,
      ['1111', `|${Cash}`],
    ]);
    await act(ktt, row.id, 'deactivate');
    expect((await app.api.delete(`/accounts/${accounts.a1111}`, { ...ktt, ip: IP })).status).toBe(
      409,
    );
    expect((await stop()).status).toBe(200);
  });

  it('E24 a row of a company the viewer cannot see is only counted', async () => {
    const cx = await createCompany(app);
    await app.prisma.defaultAccount.create({
      data: { companyId: cx.id, lineRole: Payable, side: 'CREDIT', accountId: accounts.a131 },
    });

    const refused = await app.api.post(`/accounts/${accounts.a131}/deactivate`, { ...ktt, ip: IP });

    expect(mentionsOf(refused)).toEqual(['131', '1']);
  });

  it('R43 whoever holds Xem and Sửa edits but neither adds, stops nor reuses', async () => {
    const row = await added();
    await allow(app, CompanyRole.MANAGER, [
      [Fin02, View],
      [Fin02, Update],
    ]);
    const editor = await openSession(app, group.people.salesHead.email, {
      ip: IP,
      companyId: group.hoanLong.id,
    });

    expect((await add(editor, { lineRole: Payable })).status).toBe(403);
    expect((await act(editor, row.id, 'deactivate')).status).toBe(403);
    expect((await act(editor, row.id, 'reactivate')).status).toBe(403);
    expect((await edit(editor, row.id, { side: EEntrySide.Debit })).status).toBe(200);
    expect(
      await app.prisma.auditLog.count({ where: { action: EAuditAction.Rejected } }),
    ).toBeGreaterThanOrEqual(3);
  });
});
