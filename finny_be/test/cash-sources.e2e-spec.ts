import {
  composePermissionCode,
  EAccountType,
  EApiErrorCode,
  EApprovalRequestStatus,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECashSourceWarning,
  EPermissionAction,
} from '@finny/shared';
import { CashSourceStatus, CompanyRole, UserStatus } from '@prisma/client';
import { z } from 'zod';
import { ApprovalsService } from '../src/modules/approvals/approvals.service';
import { LoginAttemptsService } from '../src/modules/auth/login-attempts.service';
import {
  IGroup,
  ISession,
  openSession,
  PASSWORD,
  registerAt,
  setUpGroup,
  signIn,
  waitFor,
} from './support/actors';
import { IReply, uploadFile } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { BLANK_PDF } from './support/documents';
import { removeRoleUrl } from './support/roles';
import { companyDetailSchema, fieldsRejectedSchema, mentionsSchema } from './support/schemas';
import { versionOf } from './support/versions';

const IP = '203.0.113.140';
const OTHER_IP = '203.0.113.141';
const MAX_ATTEMPTS = Number(process.env.LOGIN_MAX_ATTEMPTS);

const sourceSchema = z.looseObject({
  id: z.uuid(),
  code: z.string(),
  status: z.string(),
  accountNumber: z.string().nullable(),
  isAccountNumberMasked: z.boolean(),
  isMissingFile: z.boolean(),
  pendingKinds: z.array(z.string()),
  withdrawableRequestId: z.uuid().nullable(),
  isAccountUsable: z.boolean(),
  isCurrencyActive: z.boolean(),
});
const savedSchema = z.looseObject({ source: sourceSchema, warnings: z.array(z.string()) });
const requestSchema = z.looseObject({
  id: z.uuid(),
  status: z.string(),
  rights: z.object({ canDecide: z.boolean(), canWithdraw: z.boolean() }),
});
const fieldCodes = (reply: IReply): string[] =>
  z
    .looseObject({ fieldErrors: z.array(z.object({ code: z.string() })) })
    .parse(reply.body)
    .fieldErrors.map(({ code }) => code);

describe('FIN-02 UC 4.16 and FIN-21 UC 4.9: cash sources and the CEO', () => {
  let app: ITestApp;
  let group: IGroup;
  /** Kế toán trưởng at Hoàn Long: every FIN-02 cell, Accountant and Chief accountant roles. */
  let ktt: ISession;
  /** Tổng giám đốc Hoàn Long: decides the requests of Hoàn Long. */
  let tgd: ISession;
  let accounts: Record<string, string>;
  let bankId: string;

  const account = async (code: string, parentCode: string | null) => {
    const row = await app.prisma.account.create({
      data: {
        code,
        name: `Tài khoản ${code}`,
        parentId: parentCode ? accounts[parentCode] : null,
        level: parentCode ? 2 : 1,
        type: EAccountType.Asset,
      },
    });
    accounts[code] = row.id;
  };
  const bankDraft = (rest: object = {}) => ({
    code: 'VCB-HL',
    name: 'Tiền gửi Vietcombank Hoàn Long',
    kind: 'BANK',
    bankId,
    walletProvider: null,
    accountNumber: '0071000123456',
    branch: null,
    currencyCode: 'VND',
    accountId: accounts['1121'],
    custodianUserId: group.people.chiefAccountant.id,
    minBalance: null,
    maxCashBalance: null,
    confirmationFileId: null,
    ...rest,
  });
  /** The edit form: the custodian changes by its own route, never by an edit. */
  const editDraft = (rest: object = {}) =>
    Object.fromEntries(
      Object.entries(bankDraft(rest)).filter(([field]) => field !== 'custodianUserId'),
    );
  const send = (session: ISession, rest: object = {}): Promise<IReply> =>
    app.api.post('/cash-sources', {
      ...session,
      ip: IP,
      body: { ...bankDraft(rest), reason: 'Mở tài khoản mới' },
    });
  /** Each write on a source is made on it as it is now. */
  const versionNow = (id: string) => versionOf(app, 'cashSource', id);
  const patch = async (id: string, body: object): Promise<IReply> =>
    app.api.patch(`/cash-sources/${id}`, {
      ...ktt,
      ip: IP,
      body: { ...body, expectedUpdatedAt: await versionNow(id) },
    });
  const request = async (
    session: ISession,
    id: string,
    action: 'custodian' | 'deactivate' | 'reactivate',
    body: object,
  ): Promise<IReply> =>
    app.api.post(`/cash-sources/${id}/${action}`, {
      ...session,
      ip: IP,
      body: { ...body, expectedUpdatedAt: await versionNow(id) },
    });
  const check = (rest: object): Promise<IReply> =>
    app.api.post('/cash-sources/check', { ...ktt, ip: IP, body: bankDraft(rest) });
  const sourceOf = (reply: IReply) => savedSchema.parse(reply.data).source;
  const pendingRequest = (sourceId: string) =>
    app.prisma.approvalRequest.findFirstOrThrow({
      where: { targetKey: sourceId, status: EApprovalRequestStatus.Pending },
    });
  const approve = (session: ISession, id: string): Promise<IReply> =>
    app.api.post(`/approvals/${id}/approve`, { ...session, ip: IP, confirmPassword: PASSWORD });
  const notices = (kind: string) =>
    app.prisma.notificationOutbox.findMany({
      where: { kind },
      select: { recipientUserIds: true, payload: true },
    });
  /** A source the CEO already confirmed. */
  const confirmed = async (rest: object = {}) => {
    const source = sourceOf(await send(ktt, rest));
    await approve(tgd, (await pendingRequest(source.id)).id);
    return source;
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    accounts = {};
    await account('111', null);
    await account('1111', '111');
    await account('1112', '111');
    await account('112', null);
    await account('1121', '112');
    await account('1122', '112');
    await account('131', null);
    await app.prisma.currency.create({ data: { code: 'USD', name: 'Đô la Mỹ', decimals: 2 } });
    bankId = (await app.prisma.bank.findUniqueOrThrow({ where: { code: 'VCB' } })).id;
    const at = { ip: IP, companyId: group.hoanLong.id };
    ktt = await openSession(app, group.people.chiefAccountant.email, at);
    tgd = await openSession(app, group.people.ceoHoanLong.email, at);
  });

  afterEach(() =>
    waitFor(
      async () =>
        (await app.prisma.notificationOutbox.count({ where: { status: 'PENDING' } })) === 0,
    ),
  );

  afterAll(() => app.close());

  describe('adding a source (bước 2, 3)', () => {
    it('H11 H30 waits for the CEO, who is told once without the reason', async () => {
      const reply = await send(ktt);

      expect(reply.status).toBe(201);
      const source = sourceOf(reply);
      expect(source).toMatchObject({
        status: CashSourceStatus.PENDING,
        pendingKinds: ['CASH_SOURCE_CREATE'],
      });
      expect(source.withdrawableRequestId).not.toBeNull();
      const told = await notices('CONTROL_APPROVAL_REQUESTED');
      expect(told).toHaveLength(1);
      expect(told[0]?.recipientUserIds).toEqual([group.people.ceoHoanLong.id]);
      expect(JSON.stringify(told[0]?.payload)).not.toContain('Mở tài khoản mới');
      expect(
        await app.prisma.auditLog.count({
          where: { action: EAuditAction.Create, objectType: EAuditObjectType.ApprovalRequest },
        }),
      ).toBe(1);
    });

    it('H13 E14 warns of a missing file and of a number another company uses, and saves', async () => {
      await app.prisma.cashSource.create({
        data: {
          companyId: group.mindra.id,
          code: 'VCB-MD',
          name: 'Tiền gửi Mindra',
          kind: 'BANK',
          bankId,
          accountNumber: '0071000123456',
          currencyCode: 'VND',
          accountId: accounts['1121'] ?? '',
          custodianUserId: group.people.chiefAccountant.id,
          status: CashSourceStatus.ACTIVE,
        },
      });

      const reply = await check({});

      expect(z.looseObject({ warnings: z.array(z.string()) }).parse(reply.data).warnings).toEqual([
        ECashSourceWarning.MissingFile,
        ECashSourceWarning.AccountNumberElsewhere,
      ]);
    });

    it.each([
      ['R22 131', { accountId: 'acc:131' }, EApiErrorCode.CashSourceAccountNotCash],
      ['R24 a bank on 1111', { accountId: 'acc:1111' }, EApiErrorCode.CashSourceAccountMismatch],
      ['R25 USD on 1121', { currencyCode: 'USD' }, EApiErrorCode.CashSourceAccountMismatch],
      ['R25b VND on 1122', { accountId: 'acc:1122' }, EApiErrorCode.CashSourceAccountMismatch],
      ['R28 no bank', { bankId: null }, EApiErrorCode.CashSourceBankRequired],
      [
        'R27 a cash box with no maximum',
        { kind: 'CASH', bankId: null, accountNumber: null, accountId: 'acc:1111' },
        EApiErrorCode.CashSourceMaxBalanceRequired,
      ],
      [
        'R31 a manager as custodian',
        { custodianUserId: 'person:salesHead' },
        EApiErrorCode.CashSourceCustodianIneligible,
      ],
    ])('%s is refused with its field code', async (_case, rest, code) => {
      const resolved = Object.fromEntries(
        Object.entries(rest).map(([key, value]) => {
          if (typeof value === 'string' && value.startsWith('acc:')) {
            return [key, accounts[value.slice(4)]];
          }
          if (typeof value === 'string' && value.startsWith('person:')) {
            return [key, group.people[value.slice(7) as 'salesHead'].id];
          }
          return [key, value];
        }),
      );

      expect(fieldCodes(await check(resolved))).toContain(code);
    });

    it.each([
      ['R118 no account number', { accountNumber: null }, ['accountNumber']],
      ['R119 neither', { bankId: null, accountNumber: null }, ['bankId', 'accountNumber']],
    ])('%s is 3c under each field missing', async (_case, rest, fields) => {
      const reply = await check(rest);

      expect(fieldsRejectedSchema.parse(reply.body).fieldErrors).toEqual(
        fields.map((field) => ({
          field,
          code: EApiErrorCode.CashSourceBankRequired,
          mentions: [],
        })),
      );
    });

    it('E106 R117 tells 3d under each negative amount and 3e beside it, saving nothing', async () => {
      const both = { minBalance: -1, maxCashBalance: -1 };
      const cashBox = {
        kind: 'CASH',
        bankId: null,
        accountNumber: null,
        accountId: accounts['1111'],
        minBalance: -1,
      };
      const negative = (field: string) => ({
        field,
        code: EApiErrorCode.CashSourceAmountNegative,
        mentions: [],
      });

      for (const reply of [await check(both), await send(ktt, both)]) {
        expect(fieldsRejectedSchema.parse(reply.body).fieldErrors).toEqual([
          negative('minBalance'),
          negative('maxCashBalance'),
        ]);
      }
      expect(fieldsRejectedSchema.parse((await check(cashBox)).body).fieldErrors).toEqual([
        negative('minBalance'),
        {
          field: 'maxCashBalance',
          code: EApiErrorCode.CashSourceMaxBalanceRequired,
          mentions: [],
        },
      ]);
      expect(await app.prisma.cashSource.count()).toBe(0);
    });

    it.each([
      ['H115 R120 the bank picked, not the name sent with it', true, 'MoMo', 'Vietcombank', null],
      ['H116 the name typed', false, 'MoMo', 'MoMo', 'MoMo'],
    ])('an e-wallet keeps %s, and the CEO reads it', async (_case, isPicked, typed, told, kept) => {
      const picked = isPicked ? bankId : null;
      const source = sourceOf(
        await send(ktt, { kind: 'E_WALLET', bankId: picked, walletProvider: typed }),
      );

      expect(
        await app.prisma.cashSource.findUniqueOrThrow({ where: { id: source.id } }),
      ).toMatchObject({ bankId: picked, walletProvider: kept });
      // What the CEO reads stands in `items` (approvals.service, `submit`).
      expect((await pendingRequest(source.id)).changes).toMatchObject({
        items: expect.arrayContaining([{ field: 'bank', before: null, after: told }]) as unknown,
      });
    });

    it('E15 a USD bank source on 1122 passes', async () => {
      expect((await check({ currencyCode: 'USD', accountId: accounts['1122'] })).status).toBe(200);
    });

    it('R20 R36 a code already active is 3a, one still waiting is 1a', async () => {
      await confirmed();
      const taken = await check({ accountNumber: '1' });
      expect(fieldsRejectedSchema.parse(taken.body).fieldErrors).toEqual([
        {
          field: 'code',
          code: EApiErrorCode.CashSourceCodeTaken,
          mentions: ['VCB-HL', group.hoanLong.name],
        },
      ]);
      await send(ktt, { code: 'VCB2-HL', accountNumber: '2' });
      expect(fieldCodes(await check({ code: 'VCB2-HL', accountNumber: '3' }))).toContain(
        EApiErrorCode.ApprovalAlreadyPending,
      );
    });

    it('R33 the same account number at the same company is refused, naming the source', async () => {
      await confirmed();
      expect(fieldCodes(await check({ code: 'VCB3-HL' }))).toContain(
        EApiErrorCode.CashSourceAccountNumberTaken,
      );
    });

    it('R60 R62 a send with no reason or one over 500 characters creates nothing', async () => {
      const empty = await app.api.post('/cash-sources', {
        ...ktt,
        ip: IP,
        body: { ...bankDraft(), reason: '  ' },
      });
      const long = await app.api.post('/cash-sources', {
        ...ktt,
        ip: IP,
        body: { ...bankDraft(), reason: 'x'.repeat(501) },
      });

      expect(empty.code).toBe(EApiErrorCode.ApprovalReasonRequired);
      expect(long.code).toBe(EApiErrorCode.ApprovalReasonTooLong);
      expect(await app.prisma.cashSource.count()).toBe(0);
    });

    it('E44 two sends of one code at once give one source and one request', async () => {
      const replies = await Promise.all([send(ktt), send(ktt, { accountNumber: '9' })]);

      expect(replies.map((reply) => reply.status).sort()).toEqual([201, 400]);
      expect(await app.prisma.cashSource.count()).toBe(1);
      expect(await app.prisma.approvalRequest.count()).toBe(1);
    });
  });

  describe('"Hiện" (QT-59 k, FIN-01 QT-21a f)', () => {
    const reveal = (session: ISession, id: string): Promise<IReply> =>
      app.api.get(`/cash-sources/${id}/account-number`, { ...session, ip: IP });
    const reveals = () =>
      app.prisma.auditLog.findMany({
        where: { action: EAuditAction.Reveal },
        select: { actorId: true, companyId: true, objectType: true, objectId: true, after: true },
      });

    it('FIN-21 US-01 H26 keeps the account number out of the log in a readable form', async () => {
      await send(ktt);

      const [{ lines } = { lines: '' }] = await app.prisma.$queryRaw<{ lines: string }[]>`
        SELECT json_agg(l)::text AS lines FROM "audit_logs" l`;
      expect(lines).toContain('accountNumber');
      expect(lines).not.toContain('0071000123456');
    });

    it('E111 writes one line of the log at each press, without the number', async () => {
      const source = sourceOf(await send(ktt));

      expect((await reveal(tgd, source.id)).data).toEqual({ accountNumber: '0071000123456' });
      await reveal(tgd, source.id);

      const line = {
        actorId: group.people.ceoHoanLong.id,
        companyId: group.hoanLong.id,
        objectType: EAuditObjectType.CashSource,
        objectId: source.id,
        after: { field: 'accountNumber' },
      };
      expect(await reveals()).toEqual([line, line]);
    });

    it('E111 writes nothing for a source of another company', async () => {
      const source = sourceOf(await send(ktt));
      const elsewhere = await openSession(app, group.people.directorMindra.email, {
        ip: IP,
        companyId: group.mindra.id,
      });

      expect((await reveal(elsewhere, source.id)).status).toBe(404);
      expect(await reveals()).toEqual([]);
    });
  });

  describe('the decision (FIN-21 4.9)', () => {
    it('H40 confirms with the password: active, logged twice with one trace, both told', async () => {
      const source = sourceOf(await send(ktt));
      const request = await pendingRequest(source.id);

      const reply = await approve(tgd, request.id);

      expect(requestSchema.parse(reply.data).status).toBe(EApprovalRequestStatus.Approved);
      expect(
        (await app.prisma.cashSource.findUniqueOrThrow({ where: { id: source.id } })).status,
      ).toBe(CashSourceStatus.ACTIVE);
      const lines = await app.prisma.auditLog.findMany({
        where: { action: EAuditAction.Update, objectId: { in: [source.id, request.id] } },
        select: { traceId: true, module: true },
      });
      expect(lines.map(({ module }) => module).sort()).toEqual(['FIN-02', 'FIN-21']);
      expect(new Set(lines.map(({ traceId }) => traceId)).size).toBe(1);
      expect(await notices('APPROVAL_DECIDED')).toHaveLength(1);
      expect(await notices('CASH_SOURCE_CUSTODIAN_ASSIGNED')).toHaveLength(1);
      expect(await notices('CONTROL_APPROVAL_REQUESTED')).toHaveLength(1);
    });

    it('R57 a wrong password confirms nothing', async () => {
      const request = await pendingRequest(sourceOf(await send(ktt)).id);

      const reply = await app.api.post(`/approvals/${request.id}/approve`, {
        ...tgd,
        ip: IP,
        confirmPassword: 'wrong-Passw0rd',
      });

      expect(reply.status).toBeGreaterThanOrEqual(400);
      expect((await pendingRequest(request.targetKey)).status).toBe(EApprovalRequestStatus.Pending);
    });

    it('R56 the requester cannot confirm their own request', async () => {
      const request = await pendingRequest(sourceOf(await send(ktt)).id);

      expect((await approve(ktt, request.id)).status).toBe(403);
    });

    it('H41 R50 a rejection needs a note, and frees the code', async () => {
      const request = await pendingRequest(sourceOf(await send(ktt)).id);
      const reject = (note?: string) =>
        app.api.post(`/approvals/${request.id}/reject`, { ...tgd, ip: IP, body: { note } });

      expect((await reject('  ')).code).toBe(EApiErrorCode.ApprovalNoteRequired);
      expect((await reject('Chưa cần mở')).status).toBe(200);
      expect(await app.prisma.cashSource.count()).toBe(0);
      expect((await send(ktt)).status).toBe(201);
    });

    it('H31 R52 the requester withdraws a waiting request, not a decided one', async () => {
      const first = sourceOf(await send(ktt));
      const withdraw = (id: string) =>
        app.api.post(`/approvals/${id}/withdraw`, { ...ktt, ip: IP });

      expect((await withdraw(first.withdrawableRequestId ?? '')).status).toBe(200);
      expect(await app.prisma.cashSource.count()).toBe(0);
      const second = sourceOf(await send(ktt));
      const request = await pendingRequest(second.id);
      await approve(tgd, request.id);
      expect((await withdraw(request.id)).code).toBe(EApiErrorCode.ApprovalWithdrawDecided);
    });

    it('E41 two confirmations at once: one applies, the other is told it was handled', async () => {
      const request = await pendingRequest(sourceOf(await send(ktt)).id);

      const replies = await Promise.all([approve(tgd, request.id), approve(tgd, request.id)]);

      expect(replies.map((reply) => reply.status).sort()).toEqual([200, 409]);
      expect(await notices('APPROVAL_DECIDED')).toHaveLength(1);
    });

    it('E41 a confirmation and a rejection at once: one decision, one notice', async () => {
      const request = await pendingRequest(sourceOf(await send(ktt)).id);

      const replies = await Promise.all([
        approve(tgd, request.id),
        app.api.post(`/approvals/${request.id}/reject`, {
          ...tgd,
          ip: IP,
          body: { note: 'Không' },
        }),
      ]);

      expect(replies.map((reply) => reply.status).sort()).toEqual([200, 409]);
      expect(await notices('APPROVAL_DECIDED')).toHaveLength(1);
      expect(
        await app.prisma.auditLog.count({
          where: { action: EAuditAction.Update, objectType: EAuditObjectType.ApprovalRequest },
        }),
      ).toBe(1);
    });

    it('E45 a withdrawal and a confirmation at once: the source follows the one that won', async () => {
      const source = sourceOf(await send(ktt));
      const request = await pendingRequest(source.id);

      const [approved, withdrawn] = await Promise.all([
        approve(tgd, request.id),
        app.api.post(`/approvals/${request.id}/withdraw`, { ...ktt, ip: IP }),
      ]);

      expect([approved.status, withdrawn.status].sort()).toEqual([200, 409]);
      const left = await app.prisma.cashSource.findUnique({ where: { id: source.id } });
      expect(left?.status ?? 'GONE').toBe(
        approved.status === 200 ? CashSourceStatus.ACTIVE : 'GONE',
      );
    });

    it('H32 the detail lists the confirmation file of the source with the evidence, and opens it', async () => {
      const upload = await uploadFile(
        app.baseUrl,
        ktt,
        '/cash-sources/attachments/upload',
        'xac-nhan.pdf',
        BLANK_PDF,
      );
      const fileId = z.object({ storedFileId: z.uuid() }).parse(upload.data).storedFileId;
      const request = await pendingRequest(
        sourceOf(await send(ktt, { confirmationFileId: fileId })).id,
      );

      const detail = z
        .looseObject({ evidenceFiles: z.array(z.object({ id: z.string(), fileName: z.string() })) })
        .parse((await app.api.get(`/approvals/${request.id}`, { token: tgd.token })).data);

      expect(detail.evidenceFiles).toEqual([{ id: fileId, fileName: 'xac-nhan.pdf' }]);
      const download = await fetch(`${app.baseUrl}/approvals/${request.id}/files/${fileId}`, {
        headers: { Authorization: `Bearer ${tgd.token}` },
      });
      expect([download.status, await download.text()]).toEqual([200, BLANK_PDF.toString()]);
    });

    it('R51 a requester locked meanwhile: not confirmed, still waiting', async () => {
      const request = await pendingRequest(sourceOf(await send(ktt)).id);
      await app.prisma.user.update({
        where: { id: group.people.chiefAccountant.id },
        data: { status: UserStatus.LOCKED },
      });

      expect((await approve(tgd, request.id)).code).toBe(EApiErrorCode.ApprovalRequesterInactive);
      expect((await pendingRequest(request.targetKey)).status).toBe(EApprovalRequestStatus.Pending);
    });

    describe('one sentence when several things fail (6a, issue #82)', () => {
      let request: Awaited<ReturnType<typeof pendingRequest>>;

      const requesterId = () => group.people.chiefAccountant.id;
      /** Someone types a wrong password for the requester, from their own address. */
      const lockTemporarily = async () => {
        for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
          await signIn(app, group.people.chiefAccountant.email, {
            ip: OTHER_IP,
            password: 'Wrong-passw0rd',
          });
        }
      };
      const lockForLong = () =>
        app.prisma.user.update({
          where: { id: requesterId() },
          data: { status: UserStatus.LOCKED },
        });
      const stopAccount = () =>
        app.prisma.account.update({
          where: { id: accounts['1121'] },
          data: { status: 'INACTIVE' },
        });
      const takeCreateAway = () =>
        app.prisma.rolePermission.deleteMany({
          where: {
            permissionCode: composePermissionCode(EAuditModule.Fin02, EPermissionAction.Create),
          },
        });
      const stopCustodian = () =>
        app.prisma.userCompanyRole.deleteMany({ where: { userId: requesterId() } });
      const expectRefused = async (code: EApiErrorCode) => {
        const confirmations = () =>
          app.prisma.auditLog.count({
            where: { action: EAuditAction.Update, objectType: EAuditObjectType.ApprovalRequest },
          });

        expect((await approve(tgd, request.id)).code).toBe(code);

        expect((await pendingRequest(request.targetKey)).status).toBe(
          EApprovalRequestStatus.Pending,
        );
        expect(
          await app.prisma.cashSource.findUnique({
            where: { id: request.targetKey },
            select: { status: true },
          }),
        ).toEqual({ status: CashSourceStatus.PENDING });
        expect(await confirmations()).toBe(0);
        expect(await notices('APPROVAL_DECIDED')).toHaveLength(0);
      };

      beforeEach(async () => {
        request = await pendingRequest(sourceOf(await send(ktt)).id);
      });

      it('R110 a requester locked for a while by wrong passwords comes before the account', async () => {
        await lockTemporarily();
        await stopAccount();

        await expectRefused(EApiErrorCode.ApprovalRequesterTemporarilyLocked);
      });

      it('E105 the request is confirmed once that lock is over', async () => {
        await lockTemporarily();
        await expectRefused(EApiErrorCode.ApprovalRequesterTemporarilyLocked);
        const { count } = await app.prisma.loginFailureCounter.updateMany({
          where: {
            emailHash: LoginAttemptsService.hashEmail(group.people.chiefAccountant.email),
            lockedUntil: { not: null },
          },
          data: { lockedUntil: new Date(Date.now() - 1000) },
        });

        expect(count).toBe(1);
        expect((await approve(tgd, request.id)).status).toBe(200);
      });

      it('R111 a requester locked for long is named before the account, and before a short lock', async () => {
        await lockTemporarily();
        await lockForLong();
        await stopAccount();

        await expectRefused(EApiErrorCode.ApprovalRequesterInactive);
      });

      it('R112 an account out of use is named before the permission the requester lost', async () => {
        await takeCreateAway();
        await stopAccount();

        await expectRefused(EApiErrorCode.ApprovalAccountUnusable);
      });

      it('R113 the custodian is named before the account and the permission', async () => {
        await stopCustodian();
        await stopAccount();

        await expectRefused(EApiErrorCode.ApprovalCustodianIneligible);
      });
    });

    it('H45 R65 a CEO requester goes to the other company, or nowhere when there is none', async () => {
      await app.prisma.rolePermission.create({
        data: {
          role: CompanyRole.CEO,
          permissionCode: composePermissionCode(EAuditModule.Fin02, EPermissionAction.Create),
        },
      });
      const reply = await send(tgd);
      const request = await pendingRequest(sourceOf(reply).id);
      const gdMd = await openSession(app, group.people.directorMindra.email, {
        ip: IP,
        companyId: group.mindra.id,
      });

      expect(
        requestSchema.parse(
          (await app.api.get(`/approvals/${request.id}`, { token: gdMd.token })).data,
        ).rights,
      ).toEqual({
        canDecide: true,
        canWithdraw: false,
      });
      await app.prisma.userCompanyRole.deleteMany({
        where: { userId: group.people.directorMindra.id, role: CompanyRole.CEO },
      });
      expect((await send(tgd, { code: 'X-HL', accountNumber: '5' })).code).toBe(
        EApiErrorCode.ApprovalNoDecider,
      );
    });

    it('E42 a CEO of another company does not see the request', async () => {
      await send(ktt);
      const gdMd = await openSession(app, group.people.directorMindra.email, {
        ip: IP,
        companyId: group.mindra.id,
      });

      expect((await app.api.get('/approvals', { token: gdMd.token })).data).toEqual([]);
    });
  });

  describe('a confirmed source', () => {
    it('H20 R40 R43b an edit saves at once and tells the CEO; locked fields and the code are refused', async () => {
      const source = await confirmed();
      const edit = (rest: object) => patch(source.id, editDraft(rest));

      expect((await edit({ name: 'VCB Hoàn Long', code: undefined })).status).toBe(200);
      expect(await notices('CONTROL_CASH_SOURCE_CHANGED')).toHaveLength(1);
      expect((await edit({ accountNumber: '1', code: undefined })).code).toBe(
        EApiErrorCode.CashSourceFieldLocked,
      );
      expect((await edit({ code: 'VCB1-HL' })).code).toBe(EApiErrorCode.CashSourceCodeLocked);
    });

    it('E107 the bank of an e-wallet stays while its name changes', async () => {
      const wallet = { kind: 'E_WALLET', name: 'Ví thu tiền' };
      const source = await confirmed(wallet);
      const reply = await patch(
        source.id,
        editDraft({ ...wallet, name: 'Ví mới', code: undefined }),
      );

      expect(reply.status).toBe(200);
      expect(
        await app.prisma.cashSource.findUniqueOrThrow({ where: { id: source.id } }),
      ).toMatchObject({ name: 'Ví mới', bankId, walletProvider: null });
    });

    it('R117 an edit to a negative amount is refused under its field', async () => {
      const source = await confirmed();
      const reply = await patch(source.id, editDraft({ maxCashBalance: -1, code: undefined }));

      expect(fieldsRejectedSchema.parse(reply.body).fieldErrors).toEqual([
        { field: 'maxCashBalance', code: EApiErrorCode.CashSourceAmountNegative, mentions: [] },
      ]);
    });

    it('H22 R44 E96 a custodian change waits and locks; a stop waiting still lets the name change', async () => {
      const kt = await registerAt(app, group.hoanLong, [CompanyRole.ACCOUNTANT]);
      const source = await confirmed();
      const custodian = (userId: string) =>
        request(ktt, source.id, 'custodian', { custodianUserId: userId, reason: 'Bàn giao' });

      expect((await custodian(kt.user.id)).status).toBe(200);
      expect((await patch(source.id, editDraft({ name: 'Mới', code: undefined }))).code).toBe(
        EApiErrorCode.ApprovalTargetLocked,
      );
      await approve(tgd, (await pendingRequest(source.id)).id);
      await request(ktt, source.id, 'deactivate', { reason: 'Đóng tài khoản' });
      expect((await patch(source.id, editDraft({ name: 'Mới', code: undefined }))).status).toBe(
        200,
      );
      const version = encodeURIComponent(await versionNow(source.id));
      const removal = await app.api.delete(
        `/cash-sources/${source.id}?expectedUpdatedAt=${version}`,
        { ...ktt, ip: IP },
      );
      expect(removal.code).toBe(EApiErrorCode.ApprovalTargetLocked);
    });

    /**
     * QT-59 n: a source waiting for its custodian change takes no other request, so both wait only
     * when the stop was sent first.
     */
    describe('a stop and a custodian change waiting together (Xác nhận 2d)', () => {
      /** Another chief accountant of Hoàn Long: sends the stop. */
      let kt: ISession;
      let newCustodianId: string;
      let sourceId: string;
      let stopId: string;
      let changeId: string;

      const post = (caller: ISession, path: string, body: object = {}) =>
        app.api.post(path, { ...caller, ip: IP, body });
      const stop = (id: string) => request(kt, id, 'deactivate', { reason: 'Đóng quỹ' });
      const changeCustodian = (id: string) =>
        request(ktt, id, 'custodian', {
          custodianUserId: newCustodianId,
          reason: 'Bàn giao',
        });
      const statusOf = async (id: string) =>
        (await app.prisma.approvalRequest.findUniqueOrThrow({ where: { id } })).status;
      const requestOf = (kind: 'CASH_SOURCE_DEACTIVATE' | 'CASH_SOURCE_CUSTODIAN_CHANGE') =>
        app.prisma.approvalRequest.findFirstOrThrow({
          where: { targetKey: sourceId, kind },
          orderBy: { createdAt: 'desc' },
        });
      const stored = () =>
        app.prisma.cashSource.findUniqueOrThrow({
          where: { id: sourceId },
          select: { status: true, custodianUserId: true },
        });
      const expiredNotices = () => notices('CASH_SOURCE_CUSTODIAN_CHANGE_EXPIRED');

      beforeEach(async () => {
        const other = await registerAt(app, group.hoanLong, [CompanyRole.CHIEF_ACCOUNTANT]);
        kt = { token: other.accessToken, companyId: group.hoanLong.id, userId: other.user.id };
        const accountant = await registerAt(app, group.hoanLong, [CompanyRole.ACCOUNTANT]);
        newCustodianId = accountant.user.id;
        sourceId = (await confirmed()).id;
        expect((await stop(sourceId)).status).toBe(200);
        expect((await changeCustodian(sourceId)).status).toBe(200);
        stopId = (await requestOf('CASH_SOURCE_DEACTIVATE')).id;
        changeId = (await requestOf('CASH_SOURCE_CUSTODIAN_CHANGE')).id;
        await app.prisma.notificationOutbox.deleteMany({ where: { status: 'SENT' } });
      });

      it('H107 H108 the stop confirmed first makes the custodian change expire and tells who sent it', async () => {
        const reply = await approve(tgd, stopId);

        expect(reply.status).toBe(200);
        expect(await stored()).toEqual({
          status: CashSourceStatus.INACTIVE,
          custodianUserId: ktt.userId,
        });
        expect(await statusOf(changeId)).toBe(EApprovalRequestStatus.Expired);
        const [told, ...more] = await expiredNotices();
        const { decidedAt } = await requestOf('CASH_SOURCE_DEACTIVATE');
        expect(more).toEqual([]);
        expect(told).toEqual({
          recipientUserIds: [ktt.userId],
          payload: {
            sourceCode: 'VCB-HL',
            companyName: group.hoanLong.name,
            at: decidedAt?.toISOString(),
          },
        });
        expect(
          (await notices('APPROVAL_DECIDED')).map((notice) => notice.recipientUserIds),
        ).toEqual([[kt.userId]]);
        expect(await notices('CASH_SOURCE_CUSTODIAN_ASSIGNED')).toHaveLength(0);
        expect(await notices('CASH_SOURCE_CUSTODIAN_RELEASED')).toHaveLength(0);
        const lines = await app.prisma.auditLog.findMany({
          where: {
            action: EAuditAction.Update,
            objectType: EAuditObjectType.ApprovalRequest,
            objectId: { in: [stopId, changeId] },
          },
          select: { objectId: true, traceId: true, after: true },
        });
        expect(lines).toHaveLength(2);
        expect(new Set(lines.map(({ traceId }) => traceId)).size).toBe(1);
        expect(lines.find(({ objectId }) => objectId === changeId)?.after).toMatchObject({
          status: EApprovalRequestStatus.Expired,
        });
        const detail = await app.api.get(`/approvals/${changeId}`, { token: ktt.token });
        expect(requestSchema.parse(detail.data)).toMatchObject({
          status: EApprovalRequestStatus.Expired,
          rights: { canDecide: false, canWithdraw: false },
        });
      });

      it('R94 an expired change can no longer be confirmed, rejected or withdrawn', async () => {
        await approve(tgd, stopId);
        await waitFor(async () => (await expiredNotices()).length === 1);

        const replies = [
          await approve(tgd, changeId),
          await post(tgd, `/approvals/${changeId}/reject`, { note: 'Không' }),
          await post(ktt, `/approvals/${changeId}/withdraw`),
        ];

        expect(replies.map(({ status }) => status)).toEqual([409, 409, 409]);
        expect(await statusOf(changeId)).toBe(EApprovalRequestStatus.Expired);
        expect((await stored()).custodianUserId).toBe(ktt.userId);
        expect(await expiredNotices()).toHaveLength(1);
        expect(await notices('APPROVAL_DECIDED')).toHaveLength(1);
      });

      it('E99 a source used again takes a new custodian change; the old one stays expired', async () => {
        await approve(tgd, stopId);
        await request(kt, sourceId, 'reactivate', { reason: 'Dùng lại quỹ' });
        await approve(tgd, (await pendingRequest(sourceId)).id);

        expect((await changeCustodian(sourceId)).status).toBe(200);

        const again = await requestOf('CASH_SOURCE_CUSTODIAN_CHANGE');
        expect(again.id).not.toBe(changeId);
        expect(again.status).toBe(EApprovalRequestStatus.Pending);
        expect(await statusOf(changeId)).toBe(EApprovalRequestStatus.Expired);
      });

      it('E96 the custodian change confirmed first leaves the stop waiting; both end up confirmed', async () => {
        expect((await approve(tgd, changeId)).status).toBe(200);
        expect(await stored()).toEqual({
          status: CashSourceStatus.ACTIVE,
          custodianUserId: newCustodianId,
        });
        expect(await statusOf(stopId)).toBe(EApprovalRequestStatus.Pending);

        expect((await approve(tgd, stopId)).status).toBe(200);

        expect((await stored()).status).toBe(CashSourceStatus.INACTIVE);
        expect(await statusOf(changeId)).toBe(EApprovalRequestStatus.Approved);
        expect(await expiredNotices()).toHaveLength(0);
      });

      it('R95 a rejected stop leaves the custodian change waiting', async () => {
        const reply = await post(tgd, `/approvals/${stopId}/reject`, { note: 'Vẫn dùng quỹ' });

        expect(reply.status).toBe(200);
        expect((await stored()).status).toBe(CashSourceStatus.ACTIVE);
        expect(await statusOf(changeId)).toBe(EApprovalRequestStatus.Pending);
        expect(await expiredNotices()).toHaveLength(0);
      });

      it('R96 a stop that fails its check (6a) expires nothing', async () => {
        await app.prisma.rolePermission.deleteMany({
          where: {
            permissionCode: composePermissionCode(EAuditModule.Fin02, EPermissionAction.Delete),
          },
        });

        const reply = await approve(tgd, stopId);

        expect(reply.code).toBe(EApiErrorCode.ApprovalRequesterLacksPermission);
        expect(await statusOf(stopId)).toBe(EApprovalRequestStatus.Pending);
        expect(await statusOf(changeId)).toBe(EApprovalRequestStatus.Pending);
        expect((await stored()).status).toBe(CashSourceStatus.ACTIVE);
        expect(await expiredNotices()).toHaveLength(0);
      });

      it('E97 both confirmed at once: the change applies before the stop, or expires with it', async () => {
        const [stopped, changed] = await Promise.all([
          approve(tgd, stopId),
          approve(tgd, changeId),
        ]);

        expect(stopped.status).toBe(200);
        const { status, custodianUserId } = await stored();
        expect(status).toBe(CashSourceStatus.INACTIVE);
        const hasChanged = changed.status === 200;
        expect(changed.status).toBe(hasChanged ? 200 : 409);
        expect(await statusOf(changeId)).toBe(
          hasChanged ? EApprovalRequestStatus.Approved : EApprovalRequestStatus.Expired,
        );
        expect(custodianUserId).toBe(hasChanged ? newCustodianId : ktt.userId);
        expect(await expiredNotices()).toHaveLength(hasChanged ? 0 : 1);
      });

      it('E98 the stop confirmed as the change is withdrawn: it ends in one state only', async () => {
        const [stopped, withdrawn] = await Promise.all([
          approve(tgd, stopId),
          post(ktt, `/approvals/${changeId}/withdraw`),
        ]);

        expect(stopped.status).toBe(200);
        expect(await stored()).toEqual({
          status: CashSourceStatus.INACTIVE,
          custodianUserId: ktt.userId,
        });
        const isWithdrawn = withdrawn.status === 200;
        expect(withdrawn.status).toBe(isWithdrawn ? 200 : 409);
        expect(await statusOf(changeId)).toBe(
          isWithdrawn ? EApprovalRequestStatus.Withdrawn : EApprovalRequestStatus.Expired,
        );
        expect(await expiredNotices()).toHaveLength(isWithdrawn ? 0 : 1);
      });
    });

    it('R41b R42 the same custodian, or an inactive source, cannot change custodian', async () => {
      const source = await confirmed();
      const custodian = () =>
        request(ktt, source.id, 'custodian', {
          custodianUserId: group.people.chiefAccountant.id,
          reason: 'x',
        });

      expect((await custodian()).code).toBe(EApiErrorCode.CashSourceSameCustodian);
      await app.prisma.cashSource.update({
        where: { id: source.id },
        data: { status: CashSourceStatus.INACTIVE },
      });
      expect((await custodian()).code).toBe(EApiErrorCode.CashSourceInactiveLocked);
    });

    it('R51e a source whose currency stopped is not sent to be used again', async () => {
      const source = await confirmed({ currencyCode: 'USD', accountId: accounts['1122'] });
      await app.prisma.cashSource.update({
        where: { id: source.id },
        data: { status: CashSourceStatus.INACTIVE },
      });
      await app.prisma.currency.update({ where: { code: 'USD' }, data: { status: 'INACTIVE' } });

      const reply = await request(ktt, source.id, 'reactivate', { reason: 'x' });

      expect(reply.code).toBe(EApiErrorCode.CashSourceReactivateCurrencyInactive);
      expect(await app.prisma.approvalRequest.count({ where: { status: 'PENDING' } })).toBe(0);
    });

    it('R104 a source whose account has a child is told so in the list, and is not sent (3b)', async () => {
      const stopped = await confirmed({ code: 'TCB-HL' });
      await confirmed({
        code: 'TM-USD',
        accountNumber: '2',
        currencyCode: 'USD',
        accountId: accounts['1122'],
      });
      await app.prisma.cashSource.updateMany({ data: { status: CashSourceStatus.INACTIVE } });
      await account('11211', '1121');
      await app.prisma.currency.update({ where: { code: 'USD' }, data: { status: 'INACTIVE' } });

      const list = z
        .array(sourceSchema)
        .parse((await app.api.get('/cash-sources?status=INACTIVE', { token: ktt.token })).data);
      const reply = await request(ktt, stopped.id, 'reactivate', { reason: 'Dùng lại' });

      expect(list.map(({ code, isAccountUsable }) => [code, isAccountUsable])).toEqual([
        ['TCB-HL', false],
        ['TM-USD', true],
      ]);
      expect(list.map(({ code, isCurrencyActive }) => [code, isCurrencyActive])).toEqual([
        ['TCB-HL', true],
        ['TM-USD', false],
      ]);
      expect(mentionsSchema.parse(reply.body)).toMatchObject({
        code: EApiErrorCode.CashSourceReactivateAccountUnusable,
        mentions: ['TCB-HL', '1121'],
      });
      expect(await app.prisma.approvalRequest.count({ where: { status: 'PENDING' } })).toBe(0);
    });

    describe('the account of a source (UC 4.2 1c, 3a, 3b)', () => {
      const stop = () =>
        app.api.post(`/accounts/${accounts['1121']}/deactivate`, { ...ktt, ip: IP });
      const remove = () => app.api.delete(`/accounts/${accounts['1121']}`, { ...ktt, ip: IP });
      const refusalOf = (reply: IReply) => mentionsSchema.parse(reply.body);
      const accountRow = () =>
        app.prisma.account.findUnique({
          where: { id: accounts['1121'] },
          select: { status: true },
        });

      it('R51d a source waiting refuses a stop and a deletion, named', async () => {
        await send(ktt);

        const replies = [await stop(), await remove()];

        expect(replies.map(refusalOf)).toEqual(
          replies.map(
            () =>
              expect.objectContaining({
                code: EApiErrorCode.AccountUsedByPendingCashSource,
                mentions: ['1121', 'VCB-HL'],
              }) as unknown,
          ),
        );
        expect(await accountRow()).toEqual({ status: 'ACTIVE' });
      });

      it('R80 R102 with an active source and one waiting, only the active one is named', async () => {
        await confirmed();
        await send(ktt, { code: 'VCB9-HL', accountNumber: '9' });

        expect((await stop()).body).toMatchObject({
          code: EApiErrorCode.AccountUsedByCatalogues,
          mentions: ['1121'],
          details: [{ code: 'CASH_SOURCE', count: 1, entries: [{ code: 'VCB-HL' }] }],
        });
        expect((await remove()).code).toBe(EApiErrorCode.AccountInUse);
        expect(await accountRow()).toEqual({ status: 'ACTIVE' });
      });

      it('H88 an item in use and an active source are told together; the item before a waiting source', async () => {
        const waiting = await send(ktt);
        const item = await app.prisma.expenseItem.create({
          data: {
            code: 'VP-THUE',
            name: 'Thuê văn phòng',
            nameFold: 'thue van phong',
            nature: 'ADMIN',
            level: 1,
            status: 'ACTIVE',
            suggestedAccountId: accounts['1121'],
          },
        });
        const ofItem = {
          code: 'EXPENSE_ITEM',
          count: 1,
          entries: [{ code: 'VP-THUE', name: 'Thuê văn phòng' }],
        };

        expect((await stop()).body).toMatchObject({
          code: EApiErrorCode.AccountUsedByCatalogues,
          details: [ofItem],
        });
        await approve(tgd, (await pendingRequest(sourceOf(waiting).id)).id);

        expect((await stop()).body).toMatchObject({
          code: EApiErrorCode.AccountUsedByCatalogues,
          details: [ofItem, { code: 'CASH_SOURCE', count: 1, entries: [{ code: 'VCB-HL' }] }],
        });
        expect(await accountRow()).toEqual({ status: 'ACTIVE' });
        await app.prisma.expenseItem.delete({ where: { id: item.id } });
      });

      it('R103 a deletion of an account used in another catalogue is 3a, not 3b', async () => {
        await send(ktt);
        await app.prisma.expenseItem.create({
          data: {
            code: 'VP-THUE',
            name: 'Thuê văn phòng',
            nameFold: 'thue van phong',
            nature: 'ADMIN',
            level: 1,
            suggestedAccountId: accounts['1121'],
          },
        });

        expect((await remove()).code).toBe(EApiErrorCode.AccountInUse);
        expect(await accountRow()).not.toBeNull();
      });

      it('E101 deleted as the CEO rejects the source: gone with it, or 3b; no foreign key leaks', async () => {
        const source = sourceOf(await send(ktt));
        const request = await pendingRequest(source.id);

        const [removed, rejected] = await Promise.all([
          remove(),
          app.api.post(`/approvals/${request.id}/reject`, {
            ...tgd,
            ip: IP,
            body: { note: 'Không mở' },
          }),
        ]);

        expect(rejected.status).toBe(200);
        expect(await app.prisma.cashSource.count()).toBe(0);
        const isGone = removed.status === 204;
        expect([removed.status, removed.code]).toEqual(
          isGone ? [204, undefined] : [409, EApiErrorCode.AccountUsedByPendingCashSource],
        );
        expect((await accountRow()) === null).toBe(isGone);
      });
    });

    it('R82 H80 dual roles stay on while an accountant keeps an active source', async () => {
      await confirmed();
      const admin = await openSession(app, group.people.administrator.email, {
        ip: IP,
        companyId: group.hoanLong.id,
      });
      const turnOff = async () => {
        const company = companyDetailSchema.parse(
          (await app.api.get(`/companies/${group.hoanLong.id}`, { token: admin.token })).data,
        );
        return app.api.patch(`/companies/${group.hoanLong.id}`, {
          ...admin,
          ip: IP,
          body: {
            name: company.name,
            shortName: company.shortName,
            taxCode: company.taxCode,
            address: company.address,
            parentId: company.parent?.id ?? null,
            ownershipRatio: company.ownershipRatio,
            chiefAccountantId: company.chiefAccountant?.id ?? null,
            legalRepresentativeId: company.legalRepresentative?.id ?? null,
            isDualRoleAllowed: false,
            updatedAt: company.updatedAt,
          },
        });
      };

      expect(fieldCodes(await turnOff())).toContain(EApiErrorCode.DualRoleCustodianNotCashier);
    });
  });

  describe('a custodian who stops being eligible (FIN-01 QT-37.3)', () => {
    /** A Kế toán at Hoàn Long, made custodian of an active source. */
    const accountantKeeping = async () => {
      const kt = await registerAt(app, group.hoanLong, [CompanyRole.ACCOUNTANT]);
      await confirmed({ custodianUserId: kt.user.id });
      return kt.user.id;
    };
    const admin = () =>
      openSession(app, group.people.administrator.email, { ip: IP, companyId: group.hoanLong.id });

    it('H90 a removed role tells the administrator and those who may change the custodian', async () => {
      const keeper = await accountantKeeping();
      const qt = await admin();

      await app.api.delete(
        await removeRoleUrl(app, keeper, group.hoanLong.id, CompanyRole.ACCOUNTANT),
        {
          ...qt,
          ip: IP,
          confirmPassword: PASSWORD,
          body: {},
        },
      );

      expect((await notices('CUSTODIAN_ROLE_REMOVED')).flatMap((n) => n.recipientUserIds)).toEqual([
        group.people.administrator.id,
      ]);
      expect((await notices('CUSTODIAN_INELIGIBLE')).flatMap((n) => n.recipientUserIds)).toEqual([
        group.people.chiefAccountant.id,
      ]);
    });

    it('H91 H94 a lock names the source in the answer and tells who may change it; the profile lists it before', async () => {
      const keeper = await accountantKeeping();
      const profile = await openSession(
        app,
        (await app.prisma.user.findUniqueOrThrow({ where: { id: keeper } })).email,
        {
          ip: IP,
          companyId: group.hoanLong.id,
        },
      );
      expect(
        z
          .looseObject({ custodianOf: z.array(z.looseObject({ label: z.string() })) })
          .parse((await app.api.get('/me/profile', { token: profile.token })).data)
          .custodianOf.map(({ label }) => label),
      ).toEqual(['VCB-HL Tiền gửi Vietcombank Hoàn Long']);
      const qt = await admin();

      const reply = await app.api.post(`/users/${keeper}/lock`, { ...qt, ip: IP, body: {} });

      expect(
        z
          .looseObject({
            standings: z.array(
              z.looseObject({ kind: z.string(), cashSourceLabel: z.string().nullable() }),
            ),
          })
          .parse(reply.data)
          .standings.filter(({ kind }) => kind === 'CUSTODIAN')
          .map(({ cashSourceLabel }) => cashSourceLabel),
      ).toEqual(['VCB-HL Tiền gửi Vietcombank Hoàn Long']);
      expect(await notices('CUSTODIAN_INELIGIBLE')).toHaveLength(1);
    });

    it('E90 removing Kế toán from the chief accountant keeps them eligible: no notice', async () => {
      await confirmed();
      const qt = await admin();

      await app.api.delete(
        await removeRoleUrl(
          app,
          group.people.chiefAccountant.id,
          group.hoanLong.id,
          CompanyRole.ACCOUNTANT,
        ),
        {
          ...qt,
          ip: IP,
          confirmPassword: PASSWORD,
          body: {},
        },
      );

      expect(await notices('CUSTODIAN_ROLE_REMOVED')).toHaveLength(0);
      expect(await notices('CUSTODIAN_INELIGIBLE')).toHaveLength(0);
    });

    it('H95 the review shows a row for the source until the custodian changes', async () => {
      const keeper = await accountantKeeping();
      await app.prisma.user.update({ where: { id: keeper }, data: { status: UserStatus.LOCKED } });
      const qt = await admin();

      const rows = z
        .array(
          z.looseObject({ notes: z.array(z.string()), cashSourceLabel: z.string().nullable() }),
        )
        .parse(
          z.looseObject({ data: z.unknown() }).parse(
            (
              await app.api.get(`/access-review?companyId=${group.hoanLong.id}`, {
                token: qt.token,
              })
            ).body,
          ).data,
        );

      expect(
        rows
          .filter(({ notes }) => notes.includes('CUSTODIAN_INELIGIBLE'))
          .map(({ cashSourceLabel }) => cashSourceLabel),
      ).toEqual(['VCB-HL Tiền gửi Vietcombank Hoàn Long']);
    });
  });

  describe('reminders (QT-38.2)', () => {
    it('H50 E50 E54 reminds on day 5, not day 4, and once when two runs meet', async () => {
      const request = await pendingRequest(sourceOf(await send(ktt)).id);
      const created = request.createdAt.getTime();
      const day = (n: number) => new Date(created + n * 24 * 60 * 60 * 1000);
      const approvals = app.get(ApprovalsService);

      expect(await approvals.remindDue(day(4))).toBe(0);
      const runs = await Promise.all([approvals.remindDue(day(5)), approvals.remindDue(day(5))]);

      expect(runs.reduce((sum, count) => sum + count, 0)).toBe(1);
      expect(await notices('CONTROL_APPROVAL_REMINDER')).toHaveLength(1);
    });
  });
});
