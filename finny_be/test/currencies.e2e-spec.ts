import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  ECatalogStatus,
  EPermissionAction,
  EAuditModule,
} from '@finny/shared';
import { CashSourceKind, CashSourceStatus, CompanyRole } from '@prisma/client';
import { toDateColumn } from '../src/database/date-column';
import { allow, IGroup, ISession, openSession, setUpGroup } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { currencySchema, mentionsSchema } from './support/schemas';
import { versionOf } from './support/versions';

const IP = '203.0.113.130';

describe('FIN-02 UC 4.13: currencies', () => {
  let app: ITestApp;
  let group: IGroup;
  /** Kế toán trưởng at Hoàn Long, holding every FIN-02 cell of the default matrix. */
  let ktt: ISession;

  const add = (session: ISession, body: object): Promise<IReply> =>
    app.api.post('/currencies', {
      ...session,
      ip: IP,
      body: { name: 'Đô la Mỹ', decimals: 2, isBase: false, ...body },
    });
  const list = async (session: ISession) =>
    currencySchema.array().parse((await app.api.get('/currencies', { token: session.token })).data);
  const codeOf = (reply: IReply) => mentionsSchema.parse(reply.body).code;
  const mentionsOf = (reply: IReply) => mentionsSchema.parse(reply.body).mentions;
  /** Each write is made on the currency as it is now. */
  const edit = async (code: string, body: object): Promise<IReply> =>
    app.api.patch(`/currencies/${code}`, {
      ...ktt,
      ip: IP,
      body: { ...body, expectedUpdatedAt: await versionOf(app, 'currency', code) },
    });
  const act = async (code: string, action: 'deactivate' | 'reactivate'): Promise<IReply> =>
    app.api.post(`/currencies/${code}/${action}`, {
      ...ktt,
      ip: IP,
      body: { expectedUpdatedAt: await versionOf(app, 'currency', code) },
    });
  const remove = async (code: string): Promise<IReply> => {
    const version = encodeURIComponent(await versionOf(app, 'currency', code));
    return app.api.delete(`/currencies/${code}?expectedUpdatedAt=${version}`, { ...ktt, ip: IP });
  };
  /** A cash source of Hoàn Long in `currencyCode`, written straight into the table. */
  const source = async (code: string, currencyCode: string, status: CashSourceStatus) => {
    const account = await app.prisma.account.create({
      data: {
        code: `1122${code.length}${Date.now() % 1000}`,
        name: 'Tiền gửi',
        level: 1,
        type: 'ASSET',
      },
    });
    return app.prisma.cashSource.create({
      data: {
        companyId: group.hoanLong.id,
        code,
        name: `Nguồn ${code}`,
        kind: CashSourceKind.BANK,
        bankId: (await app.prisma.bank.findFirstOrThrow({ select: { id: true } })).id,
        accountNumber: `${Date.now()}${code.length}`,
        currencyCode,
        accountId: account.id,
        custodianUserId: group.people.chiefAccountant.id,
        status,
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
  });

  afterAll(() => app.close());

  it('H01 lists VND as the base currency, seeded with no decimals', async () => {
    expect(await list(ktt)).toEqual([
      {
        code: 'VND',
        name: 'Đồng Việt Nam',
        decimals: 0,
        isBase: true,
        status: ECatalogStatus.Active,
        isUsed: false,
        updatedAt: expect.any(String) as string,
      },
    ]);
  });

  it('H02 adds USD as active and logs the creation', async () => {
    const reply = await add(ktt, { code: 'USD' });

    expect(reply.status).toBe(201);
    expect(currencySchema.parse(reply.data)).toMatchObject({ code: 'USD', status: 'ACTIVE' });
    expect(
      await app.prisma.auditLog.count({
        where: {
          action: EAuditAction.Create,
          objectType: EAuditObjectType.Currency,
          objectId: 'USD',
        },
      }),
    ).toBe(1);
  });

  it('H03 changes the name and decimals of an unused currency, logging before and after', async () => {
    await add(ktt, { code: 'USD' });

    const reply = await edit('USD', { name: 'US Dollar', decimals: 0, isBase: false });

    expect(currencySchema.parse(reply.data)).toMatchObject({ name: 'US Dollar', decimals: 0 });
    const line = await app.prisma.auditLog.findFirstOrThrow({
      where: { action: EAuditAction.Update, objectId: 'USD' },
    });
    expect(line.before).toEqual({ name: 'Đô la Mỹ', decimals: 2 });
    expect(line.after).toEqual({ name: 'US Dollar', decimals: 0 });
  });

  it('H04 stops and restarts a currency with no source; it stays listed while inactive', async () => {
    await add(ktt, { code: 'USD' });

    await act('USD', 'deactivate');
    expect((await list(ktt)).find((row) => row.code === 'USD')?.status).toBe('INACTIVE');
    await act('USD', 'reactivate');
    expect((await list(ktt)).find((row) => row.code === 'USD')?.status).toBe('ACTIVE');
  });

  it('H05 deletes an unused currency', async () => {
    await add(ktt, { code: 'EUR', name: 'Euro' });

    const reply = await remove('EUR');

    expect(reply.status).toBe(204);
    expect((await list(ktt)).map((row) => row.code)).toEqual(['VND']);
  });

  it('E05 two people adding GBP together get one row and one 2a', async () => {
    const replies = await Promise.all([add(ktt, { code: 'GBP' }), add(ktt, { code: 'GBP' })]);

    expect(replies.map((reply) => reply.status).sort()).toEqual([201, 409]);
    const refused = replies.find((reply) => reply.status === 409) as IReply;
    expect(codeOf(refused)).toBe(EApiErrorCode.CurrencyCodeTaken);
    expect(mentionsOf(refused)).toEqual(['GBP']);
    expect(await app.prisma.currency.count({ where: { code: 'GBP' } })).toBe(1);
  });

  it.each([['usd'], ['US'], ['USDD'], ['U5D']])(
    'R02 to R04, E01 refuses the code %s (2e)',
    async (code) => {
      expect((await add(ktt, { code })).status).toBe(400);
    },
  );

  it('R06 refuses the base mark on another currency (2b)', async () => {
    expect(codeOf(await add(ktt, { code: 'CNY', isBase: true }))).toBe(
      EApiErrorCode.CurrencyBaseOnlyVnd,
    );
  });

  it('R07, R14, R15 keep VND active, undeleted and the base currency', async () => {
    const stop = await act('VND', 'deactivate');
    const removal = await remove('VND');
    const unmark = await edit('VND', { name: 'Đồng Việt Nam', decimals: 0, isBase: false });

    expect([codeOf(stop), codeOf(removal), codeOf(unmark)]).toEqual([
      EApiErrorCode.CurrencyBaseCannotDeactivate,
      EApiErrorCode.CurrencyBaseCannotDelete,
      EApiErrorCode.CurrencyBaseFlagLocked,
    ]);
  });

  it('R08 refuses to stop USD while an active source uses it, naming the source (2g)', async () => {
    await add(ktt, { code: 'USD' });
    await source('VCB-USD', 'USD', CashSourceStatus.ACTIVE);

    const reply = await act('USD', 'deactivate');

    expect(codeOf(reply)).toBe(EApiErrorCode.CurrencyUsedByActiveCashSource);
    expect(mentionsOf(reply)).toEqual(['USD', 'VCB-USD']);
  });

  it('R08b refuses while a new source waits for the CEO (issue #19)', async () => {
    await add(ktt, { code: 'USD' });
    await source('VCB-USD', 'USD', CashSourceStatus.PENDING);

    const reply = await act('USD', 'deactivate');

    expect(codeOf(reply)).toBe(EApiErrorCode.CurrencyUsedByPendingCashSource);
  });

  it('E06 lets USD stop when its only source is inactive with nothing pending', async () => {
    await add(ktt, { code: 'USD' });
    await source('TCB-USD', 'USD', CashSourceStatus.INACTIVE);

    const reply = await act('USD', 'deactivate');

    expect(reply.status).toBe(200);
  });

  it('R09, R10 keep a used currency undeleted and its decimals as they are', async () => {
    await add(ktt, { code: 'USD' });
    await source('TCB-USD', 'USD', CashSourceStatus.INACTIVE);

    const removal = await remove('USD');
    const decimals = await edit('USD', { name: 'Đô la Mỹ', decimals: 0, isBase: false });

    expect(codeOf(removal)).toBe(EApiErrorCode.CurrencyInUse);
    expect(codeOf(decimals)).toBe(EApiErrorCode.CurrencyDecimalsLocked);
    expect(mentionsOf(decimals)).toEqual(['USD']);
  });

  it('R105, R106 a currency only a journal entry uses keeps its decimals and is not deleted', async () => {
    await add(ktt, { code: 'USD' });
    const companyId = group.hoanLong.id;
    const year = await app.prisma.fiscalYear.create({
      data: {
        companyId,
        year: 2027,
        startDate: toDateColumn('2027-01-01'),
        endDate: toDateColumn('2027-12-31'),
      },
    });
    const period = await app.prisma.accountingPeriod.create({
      data: {
        companyId,
        fiscalYearId: year.id,
        number: 1,
        startDate: toDateColumn('2027-01-01'),
        endDate: toDateColumn('2027-01-31'),
      },
    });
    // A draft is enough: QT-02 a counts a row pointing to it, whatever its status.
    await app.prisma.journalEntry.create({
      data: {
        companyId,
        status: 'DRAFT',
        kind: 'NORMAL',
        origin: 'MANUAL',
        postingDate: toDateColumn('2027-01-15'),
        fiscalYearId: year.id,
        periodId: period.id,
        documentNumberSource: 'SYSTEM',
        currencyCode: 'USD',
        exchangeRate: 25_000,
        inputMode: 'LINE',
        totalAmount: 25_000,
        createdById: ktt.userId,
        updatedById: ktt.userId,
      },
    });
    const editDecimals = (decimals: number) =>
      edit('USD', { name: 'Đô la', decimals, isBase: false });

    expect((await list(ktt)).find(({ code }) => code === 'USD')?.isUsed).toBe(true);
    const decimals = await editDecimals(0);
    expect(codeOf(decimals)).toBe(EApiErrorCode.CurrencyDecimalsLocked);
    expect(mentionsOf(decimals)).toEqual(['USD']);
    expect((await editDecimals(2)).status).toBe(200);
    expect(codeOf(await remove('USD'))).toBe(EApiErrorCode.CurrencyInUse);
    expect((await list(ktt)).find(({ code }) => code === 'USD')?.decimals).toBe(2);
  });

  it('R16 refuses another code in an edit (issue #25 câu 3)', async () => {
    await add(ktt, { code: 'EUR', name: 'Euro' });

    const reply = await edit('EUR', { code: 'EUX', name: 'Euro', decimals: 2, isBase: false });

    expect(codeOf(reply)).toBe(EApiErrorCode.CurrencyCodeLocked);
  });

  it('R12, R13 refuse a status the currency already has (FIN-01 mục 6 dòng 12)', async () => {
    await add(ktt, { code: 'USD' });

    const reactivate = await act('USD', 'reactivate');

    expect(codeOf(reactivate)).toBe(EApiErrorCode.CurrencyStatusChanged);
  });

  it('R72 a viewer reads the list but every write is refused', async () => {
    await allow(app, CompanyRole.MANAGER, [[EAuditModule.Fin02, EPermissionAction.View]]);
    const viewer = await openSession(app, group.people.salesHead.email, {
      ip: IP,
      companyId: group.hoanLong.id,
    });

    expect((await app.api.get('/currencies', { token: viewer.token })).status).toBe(200);
    expect((await add(viewer, { code: 'USD' })).status).toBe(403);
  });
});
