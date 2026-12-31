import {
  composePermissionCode,
  EAccountDueDateSource,
  EAccountScope,
  EAccountTermSplit,
  EAccountType,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditRejectionReason,
  EAuditScreen,
  EBalanceNature,
  ECatalogStatus,
  ECompanyStatus,
  EManualControlLevel,
  EPermissionAction,
  IWorkingCompany,
  TSessionUser,
} from '@finny/shared';
import { CompanyRole, OutboxStatus } from '@prisma/client';
import { z } from 'zod';
import {
  allow,
  grantRole,
  IGroup,
  ISession,
  openSession,
  PASSWORD,
  registerAt,
  setUpGroup,
  signIn,
  waitFor,
} from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { breakAuditLog, repairAuditLog } from './support/audit-log';
import { resetDatabase } from './support/database';
import { flattenMilestones } from './support/history';
import {
  accountExportSchema,
  accountRaisePreviewSchema,
  accountSchema,
  loginResultSchema,
  mentionsSchema,
  recordHistoryEntrySchema,
  sessionUserSchema,
} from './support/schemas';

const IP = '203.0.113.120';
const ACCOUNTANT_CELLS = [
  EPermissionAction.View,
  EPermissionAction.Create,
  EPermissionAction.Update,
  EPermissionAction.Delete,
  EPermissionAction.Export,
].map((action): [EAuditModule, EPermissionAction] => [EAuditModule.Fin02, action]);

describe('FIN-02 UC 4.1, 4.2: chart of accounts', () => {
  let app: ITestApp;
  let group: IGroup;
  /** Kế toán trưởng, working in Hoàn Long, holds every FIN-02 cell. */
  let ktt: ISession;
  /** A second chief accountant session, for requests sent together. */
  let ktt2: ISession;
  /** Kế toán trưởng working in Mindra. */
  let kttMd: ISession;

  const shared = (code: string, parentId: string | null, rest: object = {}) =>
    app.prisma.account.create({
      data: {
        code,
        name: `Tài khoản ${code}`,
        parentId,
        level: parentId ? 2 : 1,
        type: EAccountType.Expense,
        balanceNature: EBalanceNature.Debit,
        ...rest,
      },
    });
  const own = (companyId: string, code: string, parentId: string) =>
    app.prisma.account.create({
      data: {
        companyId,
        code,
        name: `Tài khoản riêng ${code}`,
        parentId,
        level: 3,
        type: EAccountType.Asset,
        balanceNature: EBalanceNature.Debit,
      },
    });
  /** The 4e warning is the subject of account-regulations.e2e-spec; here it is acknowledged. */
  const add = (session: ISession, body: object): Promise<IReply> =>
    app.api.post('/accounts', {
      ...session,
      ip: IP,
      body: {
        type: EAccountType.Expense,
        balanceNature: EBalanceNature.Debit,
        acknowledgeMissingRegulation: true,
        ...body,
      },
    });
  /** The version a form opened now would send (US-01 H61). */
  const versionOf = async (id: string) =>
    (
      await app.prisma.account.findUniqueOrThrow({ where: { id }, select: { updatedAt: true } })
    ).updatedAt.toISOString();
  const tree = async (session: ISession, query = '') => {
    const reply = await app.api.get(`/accounts${query}`, { token: session.token });
    return accountSchema.array().parse(reply.data);
  };
  /** An export is about the screen (FIN-21, table 4.1 row 6); every other line about an account. */
  const lines = (action: EAuditAction) =>
    app.prisma.auditLog.findMany({
      where:
        action === EAuditAction.Export
          ? {
              action,
              objectType: EAuditObjectType.Screen,
              after: { path: ['screen'], equals: EAuditScreen.Accounts },
            }
          : { action, objectType: EAuditObjectType.Account },
    });
  const mentionsOf = (reply: IReply) => mentionsSchema.parse(reply.body).mentions;
  const outbox = () =>
    app.prisma.notificationOutbox.findMany({
      where: { kind: 'CONTROL_ACCOUNT_LEVEL_CHANGED' },
      select: { recipientUserIds: true, payload: true },
    });
  const recipients = async () => (await outbox()).flatMap((row) => row.recipientUserIds);
  const outboxPayloads = async () => (await outbox()).map((row) => row.payload);
  /** The notice one recipient was sent: each is told of the raised children as they see them. */
  const toldOf = async (userId: string) =>
    (await outbox()).find(({ recipientUserIds }) => recipientUserIds.includes(userId))?.payload;

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    const { chiefAccountant } = group.people;
    ktt = await openSession(app, chiefAccountant.email, { ip: IP, companyId: group.hoanLong.id });
    ktt2 = await openSession(app, chiefAccountant.email, { ip: IP, companyId: group.hoanLong.id });
    kttMd = await openSession(app, chiefAccountant.email, { ip: IP, companyId: group.mindra.id });
  });

  afterEach(() =>
    waitFor(
      async () =>
        (await app.prisma.notificationOutbox.count({ where: { status: OutboxStatus.PENDING } })) ===
        0,
    ),
  );

  afterAll(() => app.close());

  describe('the tree (UC 4.1)', () => {
    it('H02 computes "Được hạch toán" at the working company', async () => {
      const parent = await shared('1388', null);
      await own(group.hoanLong.id, '13881', parent.id);

      const atHl = await tree(ktt);
      const atMd = await tree(kttMd);

      expect(atHl.map(({ code, isPostable, isOwn }) => [code, isPostable, isOwn])).toEqual([
        ['1388', false, false],
        ['13881', true, true],
      ]);
      expect(atMd.map(({ code, isPostable }) => [code, isPostable])).toEqual([['1388', true]]);
    });

    it('R26 reads every status with ALL, active accounts without one, and refuses another', async () => {
      const parent = await shared('6417', null);
      await shared('64171', parent.id, { status: ECatalogStatus.Inactive });
      await shared('64172', parent.id);
      const codes = async (query: string) => (await tree(ktt, query)).map(({ code }) => code);

      expect(await codes('?status=ALL')).toEqual(['6417', '64171', '64172']);
      expect(await codes('?status=INACTIVE')).toContain('64171');
      expect(await codes('')).toEqual(['6417', '64172']);
      expect((await app.api.get('/accounts?status=XYZ', { token: ktt.token })).status).toBe(400);
    });

    it('R02 refuses whoever holds the administrator role, and logs it', async () => {
      const admin = await openSession(app, group.people.administrator.email, { ip: IP });

      const reply = await app.api.get('/accounts', { token: admin.token });

      expect(reply.status).toBe(403);
      expect(await lines(EAuditAction.Rejected)).toHaveLength(0);
      expect(
        await app.prisma.auditLog.count({
          where: { action: EAuditAction.Rejected, module: EAuditModule.Fin02 },
        }),
      ).toBe(1);
    });

    it('E07 an empty filter gives no rows and no line', async () => {
      await shared('6417', null);

      const empty = await app.api.post('/accounts/export?q=khongtontai', { ...ktt, ip: IP });

      expect(empty.code).toBe(EApiErrorCode.AccountExportEmpty);
      expect(await lines(EAuditAction.Export)).toHaveLength(0);
    });

    it('R13 reading the rows logs nothing: a file that fails in the browser leaves no line', async () => {
      await shared('6417', null);

      const rows = await app.api.post('/accounts/export', { ...ktt, ip: IP });

      expect(accountExportSchema.parse(rows.data).rows.map(({ code }) => code)).toEqual(['6417']);
      expect(await lines(EAuditAction.Export)).toHaveLength(0);
    });

    it('H05 logs one line once the browser says the file is written, counting the filtered rows', async () => {
      await shared('6417', null);
      await shared('1121', null, { type: EAccountType.Asset });

      await app.api.post('/accounts/export?type=EXPENSE', { ...ktt, ip: IP });
      const done = await app.api.post('/accounts/export/done?type=EXPENSE', { ...ktt, ip: IP });

      expect(done.status).toBe(204);
      const logged = await lines(EAuditAction.Export);
      expect(logged).toHaveLength(1);
      expect(logged[0]).toMatchObject({ objectType: EAuditObjectType.Screen, objectId: null });
      expect(logged[0]?.after).toMatchObject({
        screen: EAuditScreen.Accounts,
        count: 1,
        filter: { type: EAccountType.Expense },
      });
    });

    it('E07 logs nothing for a filter with no rows, even when asked straight', async () => {
      await shared('6417', null);

      const done = await app.api.post('/accounts/export/done?q=khongtontai', { ...ktt, ip: IP });

      expect(done.code).toBe(EApiErrorCode.AccountExportEmpty);
      expect(await lines(EAuditAction.Export)).toHaveLength(0);
    });

    it('R14 refuses to log an export without "Xuất dữ liệu"', async () => {
      // Trưởng bộ phận kinh doanh: Quản lý at Hoàn Long, View only on FIN-02.
      const viewer = await openSession(app, group.people.salesHead.email, {
        ip: IP,
        companyId: group.hoanLong.id,
      });
      const done = await app.api.post('/accounts/export/done', { ...viewer, ip: IP });

      expect(done.status).toBe(403);
      expect(await lines(EAuditAction.Export)).toHaveLength(0);
    });
  });

  describe('adding an account (UC 4.2)', () => {
    it('FIN-21 US-01 R11 saves no account when its audit line cannot be written (E1)', async () => {
      const parent = await shared('6417', null);
      const accounts = await app.prisma.account.count();
      const logged = await app.prisma.auditLog.count();
      await breakAuditLog(app);

      const reply = await add(ktt, {
        scope: EAccountScope.Company,
        parentId: parent.id,
        code: '64171',
        name: 'Phí sàn thương mại điện tử',
      }).finally(() => repairAuditLog(app));

      expect([reply.status, reply.code]).toEqual([500, EApiErrorCode.AuditLogWriteFailed]);
      expect(await app.prisma.account.count()).toBe(accounts);
      expect(await app.prisma.auditLog.count()).toBe(logged);
    });

    it('H06 adds an own child, inheriting the parent, and logs it', async () => {
      const parent = await shared('6417', null, {
        requiresDepartment: true,
        manualControlLevel: EManualControlLevel.Sensitive,
      });

      const reply = await add(ktt, {
        scope: EAccountScope.Company,
        parentId: parent.id,
        code: '64171',
        name: 'Phí sàn thương mại điện tử',
      });

      expect(reply.status).toBe(201);
      expect(accountSchema.parse(reply.data)).toMatchObject({
        level: 2,
        isOwn: true,
        requiresDepartment: true,
        manualControlLevel: EManualControlLevel.Sensitive,
        status: ECatalogStatus.Active,
      });
      expect(await lines(EAuditAction.Create)).toHaveLength(1);
    });

    it('US-13 H03, E06, E07 a new child takes the three report attributes of its parent', async () => {
      const deposits = {
        termSplit: EAccountTermSplit.SplitWithCashEquivalent,
        balanceBySubAccount: false,
        dueDateSource: EAccountDueDateSource.TermDepositList,
      };
      const byHand = {
        termSplit: EAccountTermSplit.Split,
        balanceBySubAccount: false,
        dueDateSource: EAccountDueDateSource.PaymentTermManual,
      };
      const tax = { termSplit: EAccountTermSplit.None, balanceBySubAccount: true };
      const defaults = {
        termSplit: EAccountTermSplit.None,
        balanceBySubAccount: false,
        dueDateSource: null,
      };
      const parents = {
        '12811': (await shared('1281', null, deposits)).id,
        '33341': (await shared('3334', null, tax)).id,
        '64211': (await shared('6421', null)).id,
      };
      const other = await shared('3388', null, byHand);
      const addChild = async (scope: EAccountScope, code: string, parentId: string) => {
        const reply = await add(ktt, { scope, parentId, code, name: `Tài khoản con ${code}` });
        expect(reply.status).toBe(201);
        return accountSchema.parse(reply.data);
      };

      const deposit = await addChild(EAccountScope.Shared, '12811', parents['12811']);
      expect(deposit).toMatchObject(deposits);
      // A child of an account a user added: as its own parent, whatever the seeded one above says.
      expect(await addChild(EAccountScope.Shared, '128111', deposit.id)).toMatchObject(deposits);
      expect(await addChild(EAccountScope.Company, '33881', other.id)).toMatchObject(byHand);
      expect(await addChild(EAccountScope.Shared, '33341', parents['33341'])).toMatchObject({
        ...tax,
        dueDateSource: null,
      });
      expect(await addChild(EAccountScope.Shared, '64211', parents['64211'])).toMatchObject(
        defaults,
      );
    });

    it('US-13 E08 its balance is the one chosen, not the one of the parent', async () => {
      const parent = await shared('1381', null, { type: EAccountType.Asset });

      const reply = await add(ktt, {
        scope: EAccountScope.Shared,
        parentId: parent.id,
        code: '13812',
        name: 'Tài sản thiếu tại kho',
        type: EAccountType.Asset,
        balanceNature: EBalanceNature.Both,
      });

      expect(accountSchema.parse(reply.data).balanceNature).toBe(EBalanceNature.Both);
    });

    it('US-13 R08 refuses an attribute sent by the caller, on a new account and on an edit', async () => {
      const parent = await shared('6421', null);
      const body = { scope: EAccountScope.Shared, parentId: parent.id, code: '64211', name: 'Con' };

      for (const attribute of [
        { termSplit: EAccountTermSplit.Split },
        { balanceBySubAccount: true },
        { dueDateSource: EAccountDueDateSource.AllocationSchedule },
      ]) {
        const refusal = `property ${Object.keys(attribute).join()} should not exist`;
        const added = await add(ktt, { ...body, ...attribute });
        expect(added.status).toBe(400);
        expect(JSON.stringify(added.body)).toContain(refusal);
        const edit = await app.api.patch(`/accounts/${parent.id}`, {
          ...ktt,
          ip: IP,
          body: { ...attribute, expectedUpdatedAt: await versionOf(parent.id) },
        });
        expect(edit.status).toBe(400);
        expect(JSON.stringify(edit.body)).toContain(refusal);
      }

      expect(await app.prisma.account.count({ where: { code: '64211' } })).toBe(0);
      expect(await lines(EAuditAction.Create)).toHaveLength(0);
    });

    it('R07, R08, R09, R09b, E03 apply QT-05 to codes', async () => {
      const parent = await shared('1388', null);
      await own(group.hoanLong.id, '13881', parent.id);

      const sharedTaken = await add(ktt, {
        scope: EAccountScope.Shared,
        parentId: null,
        code: '1388',
        name: 'X',
      });
      const ownTaken = await add(ktt, {
        scope: EAccountScope.Company,
        parentId: parent.id,
        code: '13881',
        name: 'X',
      });
      const ownOfOther = await add(ktt, {
        scope: EAccountScope.Shared,
        parentId: parent.id,
        code: '13881',
        name: 'X',
      });
      const sameAtMindra = await add(kttMd, {
        scope: EAccountScope.Company,
        parentId: parent.id,
        code: '13881',
        name: 'X',
      });

      expect(sharedTaken.code).toBe(EApiErrorCode.AccountCodeTaken);
      expect(ownTaken.code).toBe(EApiErrorCode.AccountCodeTaken);
      expect([mentionsOf(sharedTaken), mentionsOf(ownTaken)]).toEqual([['1388'], ['13881']]);
      expect(ownOfOther.code).toBe(EApiErrorCode.AccountCodeOwnedByCompany);
      expect(mentionsOf(ownOfOther)).toEqual(['13881', group.hoanLong.name]);
      expect(sameAtMindra.status).toBe(201);
    });

    it('R10, R11 refuse a wrong prefix, an own account without parent, a shared one under an own one', async () => {
      const parent = await shared('6417', null);
      const ownParent = await own(group.hoanLong.id, '64179', parent.id);

      const prefix = await add(ktt, {
        scope: EAccountScope.Company,
        parentId: parent.id,
        code: '64281',
        name: 'X',
      });
      const noParent = await add(ktt, {
        scope: EAccountScope.Company,
        parentId: null,
        code: '9991',
        name: 'X',
      });
      const underOwn = await add(ktt, {
        scope: EAccountScope.Shared,
        parentId: ownParent.id,
        code: '641791',
        name: 'X',
      });

      expect([prefix.code, noParent.code, underOwn.code]).toEqual([
        EApiErrorCode.AccountCodePrefixMismatch,
        EApiErrorCode.AccountParentRequired,
        EApiErrorCode.AccountSharedUnderOwn,
      ]);
      expect(mentionsOf(underOwn)).toEqual(['64179', group.hoanLong.name]);
      expect(await app.prisma.account.count()).toBe(2);
    });

    it('E09 two requests for the same code: one is saved', async () => {
      const parent = await shared('6417', null);
      const body = { scope: EAccountScope.Company, parentId: parent.id, code: '64172', name: 'X' };

      const replies = await Promise.all([add(ktt, body), add(ktt2, body)]);

      expect(replies.map(({ status }) => status).sort()).toEqual([201, 409]);
      expect(await app.prisma.account.count({ where: { code: '64172' } })).toBe(1);
    });

    it('E10 a shared and an own account with one code, sent together: one is saved', async () => {
      const parent = await shared('1388', null);

      const replies = await Promise.all([
        add(ktt, { scope: EAccountScope.Company, parentId: parent.id, code: '13882', name: 'X' }),
        add(ktt2, { scope: EAccountScope.Shared, parentId: parent.id, code: '13882', name: 'X' }),
      ]);

      expect(replies.filter(({ status }) => status === 201)).toHaveLength(1);
      expect(replies.map(({ code }) => code).filter((code) => code !== undefined)).toEqual([
        expect.stringMatching(/^ACCOUNT_CODE_(TAKEN|OWNED_BY_COMPANY)$/),
      ]);
      expect(await app.prisma.account.count({ where: { code: '13882' } })).toBe(1);
    });

    it('R12 an inactive company is read only', async () => {
      await shared('6417', null);
      await app.prisma.company.update({
        where: { id: group.mindra.id },
        data: { status: ECompanyStatus.Inactive },
      });

      const read = await app.api.get('/accounts', { token: kttMd.token });
      const write = await add(kttMd, {
        scope: EAccountScope.Shared,
        parentId: null,
        code: '9',
        name: 'X',
      });

      expect(read.status).toBe(200);
      expect(write.code).toBe(EApiErrorCode.CompanyInactive);
    });
  });

  describe('editing (UC 4.2 luồng sửa)', () => {
    it('H09 a dimension turned on reaches every child', async () => {
      const parent = await shared('6417', null);
      const child = await own(group.hoanLong.id, '64171', parent.id);

      const reply = await app.api.patch(`/accounts/${parent.id}`, {
        ...ktt,
        ip: IP,
        body: { expectedUpdatedAt: await versionOf(parent.id), requiresProject: true },
      });

      expect(reply.status).toBe(200);
      expect(
        (await app.prisma.account.findUniqueOrThrow({ where: { id: child.id } })).requiresProject,
      ).toBe(true);
    });

    it('H10, R15 change the control level: never looser than the parent, the CEO told', async () => {
      const parent = await shared('6417', null, {
        manualControlLevel: EManualControlLevel.Sensitive,
      });
      const child = await own(group.hoanLong.id, '64171', parent.id);
      await app.prisma.account.update({
        where: { id: child.id },
        data: { manualControlLevel: EManualControlLevel.Sensitive },
      });
      const patch = async (level: EManualControlLevel) =>
        app.api.patch(`/accounts/${child.id}`, {
          ...ktt,
          ip: IP,
          body: { expectedUpdatedAt: await versionOf(child.id), manualControlLevel: level },
          confirmPassword: PASSWORD,
        });

      const looser = await patch(EManualControlLevel.Free);
      const stricter = await patch(EManualControlLevel.Blocked);

      expect(looser.code).toBe(EApiErrorCode.AccountControlLooserThanParent);
      expect(stricter.status).toBe(200);
      expect(await lines(EAuditAction.ChangePolicy)).toHaveLength(1);
      expect(await recipients()).toEqual([group.people.ceoHoanLong.id]);
      expect(await outboxPayloads()).toEqual([
        expect.objectContaining({ actorRole: 'Kế toán trưởng', raisedCodes: [] }),
      ]);
    });

    it('H18 a stricter parent raises every looser child below it, in one save (issue #5)', async () => {
      const parent = await shared('6417', null);
      const looser = await own(group.hoanLong.id, '64171', parent.id);
      const grandchild = await app.prisma.account.create({
        data: {
          companyId: group.hoanLong.id,
          code: '641711',
          name: 'Cháu',
          parentId: looser.id,
          level: 4,
          type: EAccountType.Expense,
          balanceNature: EBalanceNature.Debit,
        },
      });
      const stricter = await shared('64172', parent.id, {
        manualControlLevel: EManualControlLevel.Blocked,
      });
      const preview = await app.api.get(
        `/accounts/${parent.id}/control-raise?level=${EManualControlLevel.Sensitive}`,
        { token: ktt.token },
      );

      const reply = await app.api.patch(`/accounts/${parent.id}`, {
        ...ktt,
        ip: IP,
        body: {
          expectedUpdatedAt: await versionOf(parent.id),
          manualControlLevel: EManualControlLevel.Sensitive,
        },
        confirmPassword: PASSWORD,
      });

      expect(accountRaisePreviewSchema.parse(preview.data)).toEqual({
        codes: ['64171', '641711'],
        otherCompanyCount: 0,
      });
      expect(reply.status).toBe(200);
      const levels = await app.prisma.account.findMany({
        where: { id: { in: [looser.id, grandchild.id, stricter.id] } },
        orderBy: { code: 'asc' },
        select: { code: true, manualControlLevel: true },
      });
      expect(levels).toEqual([
        { code: '64171', manualControlLevel: EManualControlLevel.Sensitive },
        { code: '641711', manualControlLevel: EManualControlLevel.Sensitive },
        { code: '64172', manualControlLevel: EManualControlLevel.Blocked },
      ]);
      expect(await lines(EAuditAction.ChangePolicy)).toHaveLength(3);
      expect(await toldOf(group.people.ceoHoanLong.id)).toMatchObject({
        accountCode: '6417',
        raisedCodes: ['64171', '641711'],
        otherCompanyCount: 0,
      });
      expect(await toldOf(group.people.directorMindra.id)).toMatchObject({
        raisedCodes: [],
        otherCompanyCount: 2,
      });
      const history = await app.api.get(`/accounts/${looser.id}/history`, { token: ktt.token });
      expect(
        flattenMilestones(
          z.object({ data: z.array(recordHistoryEntrySchema) }).parse(history.body).data,
        ).map(({ after, followedCode }) => ({ after, followedCode })),
      ).toEqual([{ after: EManualControlLevel.Sensitive, followedCode: '6417' }]);
    });

    it('H20 own accounts of a company the reader does not see are raised but only counted (issue #14)', async () => {
      await allow(app, CompanyRole.ACCOUNTANT, [
        ...ACCOUNTANT_CELLS,
        [EAuditModule.Fin02, EPermissionAction.ChangePolicy],
      ]);
      const kt = await registerAt(app, group.hoanLong, [CompanyRole.ACCOUNTANT]);
      const asKt = { token: kt.accessToken, companyId: kt.companyId, ip: IP };
      const parent = await shared('1388', null, {
        manualControlLevel: EManualControlLevel.Sensitive,
      });
      await own(group.hoanLong.id, '13881', parent.id);
      const ofMindra = await own(group.mindra.id, '13882', parent.id);

      const preview = await app.api.get(
        `/accounts/${parent.id}/control-raise?level=${EManualControlLevel.Blocked}`,
        { token: kt.accessToken },
      );
      const saved = await app.api.patch(`/accounts/${parent.id}`, {
        ...asKt,
        body: {
          expectedUpdatedAt: await versionOf(parent.id),
          manualControlLevel: EManualControlLevel.Blocked,
        },
        confirmPassword: PASSWORD,
      });

      expect(saved.status).toBe(200);
      expect(accountRaisePreviewSchema.parse(preview.data)).toEqual({
        codes: ['13881'],
        otherCompanyCount: 1,
      });
      expect(
        (await app.prisma.account.findUniqueOrThrow({ where: { id: ofMindra.id } }))
          .manualControlLevel,
      ).toBe(EManualControlLevel.Blocked);
      expect(await toldOf(group.people.ceoHoanLong.id)).toMatchObject({
        raisedCodes: ['13881'],
        otherCompanyCount: 1,
      });
      expect(await toldOf(group.people.directorMindra.id)).toMatchObject({
        raisedCodes: ['13882'],
        otherCompanyCount: 1,
      });
    });

    it('E12 a looser parent leaves its stricter children as they are', async () => {
      const parent = await shared('6417', null, {
        manualControlLevel: EManualControlLevel.Sensitive,
      });
      const child = await shared('64171', parent.id, {
        manualControlLevel: EManualControlLevel.Blocked,
      });

      await app.api.patch(`/accounts/${parent.id}`, {
        ...ktt,
        ip: IP,
        body: {
          expectedUpdatedAt: await versionOf(parent.id),
          manualControlLevel: EManualControlLevel.Free,
        },
        confirmPassword: PASSWORD,
      });

      expect(
        (await app.prisma.account.findUniqueOrThrow({ where: { id: child.id } }))
          .manualControlLevel,
      ).toBe(EManualControlLevel.Blocked);
      expect(await outboxPayloads()).toEqual([
        expect.objectContaining({ raisedCodes: [], otherCompanyCount: 0 }),
        expect.objectContaining({ raisedCodes: [], otherCompanyCount: 0 }),
      ]);
    });

    it('H10 a shared account: the CEO of every company is told, by code only', async () => {
      const account = await shared('6417', null);

      await app.api.patch(`/accounts/${account.id}`, {
        ...ktt,
        ip: IP,
        body: {
          expectedUpdatedAt: await versionOf(account.id),
          manualControlLevel: EManualControlLevel.Sensitive,
        },
        confirmPassword: PASSWORD,
      });

      expect((await recipients()).sort()).toEqual(
        [group.people.ceoHoanLong.id, group.people.directorMindra.id].sort(),
      );
      expect(JSON.stringify(await outboxPayloads())).not.toContain(account.name);
    });

    it('R16 without "Đổi chính sách" only the level the account already has is accepted', async () => {
      await allow(app, CompanyRole.ACCOUNTANT, ACCOUNTANT_CELLS);
      const kt = await registerAt(app, group.hoanLong, [CompanyRole.ACCOUNTANT]);
      const parent = await shared('6417', null);
      const asKt = { token: kt.accessToken, companyId: kt.companyId, ip: IP };

      const same = await app.api.patch(`/accounts/${parent.id}`, {
        ...asKt,
        body: {
          expectedUpdatedAt: await versionOf(parent.id),
          name: 'Đổi tên',
          manualControlLevel: EManualControlLevel.Free,
        },
      });
      const child = await add(
        { token: kt.accessToken, companyId: kt.companyId, userId: '' },
        {
          scope: EAccountScope.Company,
          parentId: parent.id,
          code: '64179',
          name: 'X',
          manualControlLevel: EManualControlLevel.Free,
        },
      );
      const stricterChild = await add(
        { token: kt.accessToken, companyId: kt.companyId, userId: '' },
        {
          scope: EAccountScope.Company,
          parentId: parent.id,
          code: '64178',
          name: 'X',
          manualControlLevel: EManualControlLevel.Blocked,
        },
      );

      expect(same.status).toBe(200);
      expect(child.status).toBe(201);
      expect(stricterChild.code).toBe(EApiErrorCode.AccountPolicyChangeDenied);
      expect(await lines(EAuditAction.ChangePolicy)).toHaveLength(0);
    });

    describe('US-01: the level of a shared account needs "Đổi chính sách" at Hoàn Long (QT-63 f)', () => {
      const { Free, Sensitive, Blocked } = EManualControlLevel;
      type TSession = Pick<ISession, 'token' | 'companyId' | 'userId'>;
      /** KTT at Mindra only. */
      let md: TSession;
      /** KTT at Hoàn Long and accountant at Mindra, a session at each. */
      let hlktAtHoanLong: TSession;
      let hlktAtMindra: TSession;
      /** Accountant at both, a session at each: no "Đổi chính sách" anywhere. */
      let ktAtHoanLong: TSession;
      let ktAtMindra: TSession;
      let parentId: string;
      let ownOfMindraId: string;

      const sessionsAt = async (first: IWorkingCompany, role: CompanyRole) => {
        const actor = await registerAt(app, first, [role]);
        const other = first.id === group.mindra.id ? group.hoanLong : group.mindra;
        await grantRole(app, actor.user.id, other.id, CompanyRole.ACCOUNTANT);
        const at = (companyId: string) => openSession(app, actor.user.email, { ip: IP, companyId });
        return { here: await at(first.id), there: await at(other.id) };
      };
      const addUnder = (
        session: TSession,
        scope: EAccountScope,
        code: string,
        level: EManualControlLevel,
      ) =>
        add(session, {
          scope,
          parentId: scope === EAccountScope.Shared ? parentId : ownOfMindraId,
          code,
          name: 'X',
          manualControlLevel: level,
        });
      const patch = async (
        { token, companyId }: TSession,
        id: string,
        body: object,
        confirmPassword?: string,
      ) =>
        app.api.patch(`/accounts/${id}`, {
          token,
          companyId,
          ip: IP,
          body: { expectedUpdatedAt: await versionOf(id), ...body },
          ...(confirmPassword === undefined ? {} : { confirmPassword }),
        });
      const setLevel = (session: TSession, id: string, level: EManualControlLevel = Sensitive) =>
        patch(session, id, { manualControlLevel: level }, PASSWORD);
      const preview = ({ token }: TSession, id: string) =>
        app.api.get(`/accounts/${id}/control-raise?level=${Blocked}`, { token });
      const levels = async () =>
        Object.fromEntries(
          (await app.prisma.account.findMany()).map((a) => [a.code, a.manualControlLevel]),
        );
      const rejections = () =>
        app.prisma.auditLog.findMany({
          where: { action: EAuditAction.Rejected },
          orderBy: { seq: 'asc' },
          select: { actorId: true, companyId: true, module: true, after: true },
        });
      const rejectedLine = ({ userId, companyId }: TSession, path: string) => ({
        actorId: userId,
        companyId,
        module: EAuditModule.Fin02,
        after: {
          path,
          attempted: composePermissionCode(EAuditModule.Fin02, EPermissionAction.ChangePolicy),
          reason: EAuditRejectionReason.MissingPermission,
        },
      });
      const expectDenied = (reply: IReply, company: IWorkingCompany) => {
        expect([reply.status, reply.code]).toEqual([403, EApiErrorCode.AccountPolicyChangeDenied]);
        expect(mentionsOf(reply)).toEqual([company.name]);
      };
      /** The three accounts of the setup as they were, no line of a change, no notice. */
      const expectNothingChanged = async () => {
        expect(await levels()).toEqual({ '6417': Free, '64171': Free, '64172': Free });
        for (const action of [
          EAuditAction.Create,
          EAuditAction.Update,
          EAuditAction.ChangePolicy,
        ]) {
          expect(await lines(action)).toHaveLength(0);
        }
        expect(await app.prisma.notificationOutbox.count()).toBe(0);
      };

      beforeEach(async () => {
        await allow(app, CompanyRole.ACCOUNTANT, ACCOUNTANT_CELLS);
        const mdActor = await registerAt(app, group.mindra, [CompanyRole.CHIEF_ACCOUNTANT]);
        md = { token: mdActor.accessToken, companyId: group.mindra.id, userId: mdActor.user.id };
        const hlkt = await sessionsAt(group.hoanLong, CompanyRole.CHIEF_ACCOUNTANT);
        [hlktAtHoanLong, hlktAtMindra] = [hlkt.here, hlkt.there];
        const kt = await sessionsAt(group.hoanLong, CompanyRole.ACCOUNTANT);
        [ktAtHoanLong, ktAtMindra] = [kt.here, kt.there];
        parentId = (await shared('6417', null, { manualControlLevel: Free })).id;
        ownOfMindraId = (await own(group.mindra.id, '64171', parentId)).id;
        await own(group.hoanLong.id, '64172', parentId);
      });

      it('H50 held at both, working in Mindra: a stricter shared child is added', async () => {
        const reply = await addUnder(kttMd, EAccountScope.Shared, '64179', Sensitive);

        expect(reply.status).toBe(201);
        expect(await levels()).toMatchObject({ '64179': Sensitive, '6417': Free });
        expect(await lines(EAuditAction.Create)).toHaveLength(1);
        expect(await rejections()).toEqual([]);
      });

      it('H51 held at both, working in Mindra: the level is changed, logged and told', async () => {
        const reply = await setLevel(kttMd, parentId);

        expect(reply.status).toBe(200);
        expect(await levels()).toEqual({
          '6417': Sensitive,
          '64171': Sensitive,
          '64172': Sensitive,
        });
        expect(await lines(EAuditAction.ChangePolicy)).toHaveLength(3);
        expect((await recipients()).sort()).toEqual(
          [group.people.ceoHoanLong.id, group.people.directorMindra.id].sort(),
        );
        expect(await toldOf(group.people.directorMindra.id)).toMatchObject({
          actorRole: 'Kế toán trưởng',
        });
      });

      it('H52 held at Hoàn Long, working there: added and changed', async () => {
        const added = await addUnder(hlktAtHoanLong, EAccountScope.Shared, '64178', Sensitive);
        const changed = await setLevel(hlktAtHoanLong, parentId);

        expect([added.status, changed.status]).toEqual([201, 200]);
        expect(await levels()).toMatchObject({ '64178': Sensitive, '6417': Sensitive });
      });

      it('H53 held at Mindra only: its own accounts are added and changed as before', async () => {
        const added = await addUnder(md, EAccountScope.Company, '641711', Sensitive);
        const changed = await setLevel(md, ownOfMindraId);

        expect([added.status, changed.status]).toEqual([201, 200]);
        expect(await levels()).toMatchObject({ '641711': Sensitive, '64171': Sensitive });
        expect(await lines(EAuditAction.ChangePolicy)).toHaveLength(1);
        expect(await recipients()).toEqual([group.people.directorMindra.id]);
      });

      it('H54 held at Mindra only: the level a shared account starts from is accepted', async () => {
        const added = await addUnder(md, EAccountScope.Shared, '64179', Free);
        const renamed = await patch(md, parentId, { name: 'Đổi tên', manualControlLevel: Free });

        expect([added.status, renamed.status]).toEqual([201, 200]);
        expect(await app.prisma.notificationOutbox.count()).toBe(0);
        expect(await rejections()).toEqual([]);
      });

      it('R49, R60 held at Mindra only: a stricter shared child is refused, logged once', async () => {
        const reply = await addUnder(md, EAccountScope.Shared, '64179', Sensitive);

        expectDenied(reply, group.hoanLong);
        await expectNothingChanged();
        expect(await rejections()).toEqual([rejectedLine(md, '/api/v1/accounts')]);
      });

      it('R50, R61 held at Mindra only: a shared level is not changed, logged once', async () => {
        const reply = await setLevel(md, parentId);

        expectDenied(reply, group.hoanLong);
        await expectNothingChanged();
        expect(await rejections()).toEqual([rejectedLine(md, `/api/v1/accounts/${parentId}`)]);
      });

      it('H58 held at Hoàn Long only, working in Mindra: a stricter shared child is added', async () => {
        const reply = await addUnder(hlktAtMindra, EAccountScope.Shared, '64179', Sensitive);

        expect(reply.status).toBe(201);
        expect(await levels()).toMatchObject({ '64179': Sensitive, '6417': Free });
        expect(await rejections()).toEqual([]);
      });

      it('H59 held at Hoàn Long only, working in Mindra: changed, told with the role held there', async () => {
        const reply = await setLevel(hlktAtMindra, parentId);

        expect(reply.status).toBe(200);
        expect(await levels()).toEqual({
          '6417': Sensitive,
          '64171': Sensitive,
          '64172': Sensitive,
        });
        expect(await lines(EAuditAction.ChangePolicy)).toHaveLength(3);
        expect(await toldOf(group.people.directorMindra.id)).toMatchObject({
          actorRole: 'Kế toán trưởng',
        });
      });

      it('H60 held at Hoàn Long only, working in Mindra: the children it would raise are read', async () => {
        const reply = await preview(hlktAtMindra, parentId);

        expect(reply.status).toBe(200);
        expect(accountRaisePreviewSchema.parse(reply.data)).toEqual({
          codes: ['64171', '64172'],
          otherCompanyCount: 0,
        });
        expect(await rejections()).toEqual([]);
      });

      it('R65 held at Hoàn Long, no "Tạo" or "Sửa" at Mindra: refused by the guard as before', async () => {
        const actor = await registerAt(app, group.hoanLong, [CompanyRole.CHIEF_ACCOUNTANT]);
        await grantRole(app, actor.user.id, group.mindra.id, CompanyRole.REPORT_VIEWER);
        await allow(app, CompanyRole.REPORT_VIEWER, [[EAuditModule.Fin02, EPermissionAction.View]]);
        const viewer = await openSession(app, actor.user.email, {
          ip: IP,
          companyId: group.mindra.id,
        });

        const replies = [
          await addUnder(viewer, EAccountScope.Shared, '64179', Sensitive),
          await setLevel(viewer, parentId),
          await preview(viewer, parentId),
        ];

        expect(replies.map(({ code }) => code)).toEqual(
          replies.map(() => EApiErrorCode.PermissionDenied),
        );
        await expectNothingChanged();
      });

      it('R66 held at Hoàn Long, Mindra inactive: refused as before', async () => {
        await app.prisma.company.update({
          where: { id: group.mindra.id },
          data: { status: ECompanyStatus.Inactive },
        });

        const replies = [
          await addUnder(hlktAtMindra, EAccountScope.Shared, '64179', Sensitive),
          await setLevel(hlktAtMindra, parentId),
        ];

        expect(replies.map(({ code }) => code)).toEqual(
          replies.map(() => EApiErrorCode.CompanyInactive),
        );
        await expectNothingChanged();
      });

      it('R52 held nowhere, working in Mindra: refused, naming Hoàn Long', async () => {
        expectDenied(
          await addUnder(ktAtMindra, EAccountScope.Shared, '64179', Sensitive),
          group.hoanLong,
        );
        expectDenied(await setLevel(ktAtMindra, parentId), group.hoanLong);
        await expectNothingChanged();
      });

      it('R53 held nowhere, working in Hoàn Long: refused, naming Hoàn Long', async () => {
        expectDenied(await setLevel(ktAtHoanLong, parentId, Blocked), group.hoanLong);
        await expectNothingChanged();
      });

      it('R54, R62 an own account: "Đổi chính sách" at Hoàn Long does not count, logged once each', async () => {
        expectDenied(
          await addUnder(hlktAtMindra, EAccountScope.Company, '641711', Sensitive),
          group.mindra,
        );
        expectDenied(await setLevel(hlktAtMindra, ownOfMindraId), group.mindra);
        await expectNothingChanged();
        expect(await rejections()).toEqual([
          rejectedLine(hlktAtMindra, '/api/v1/accounts'),
          rejectedLine(hlktAtMindra, `/api/v1/accounts/${ownOfMindraId}`),
        ]);
      });

      it('R55 an own account, held nowhere: refused, naming Mindra', async () => {
        expectDenied(await setLevel(ktAtMindra, ownOfMindraId), group.mindra);
        await expectNothingChanged();
      });

      it('R56 the password is neither asked for nor counted', async () => {
        const level = { manualControlLevel: Sensitive };

        expectDenied(await patch(md, parentId, level), group.hoanLong);
        expectDenied(await patch(md, parentId, level, 'wrong-Passw0rd'), group.hoanLong);

        expect(await app.prisma.loginFailureCounter.count({ where: { attempts: { gt: 0 } } })).toBe(
          0,
        );
      });

      it('R57 held at Mindra only: the children a shared level would raise are not read, logged once', async () => {
        const ofShared = await preview(md, parentId);
        const ofOwn = await preview(md, ownOfMindraId);

        expectDenied(ofShared, group.hoanLong);
        expect(ofShared.data).toBeUndefined();
        expect(ofOwn.status).toBe(200);
        expect(await rejections()).toEqual([
          rejectedLine(md, `/api/v1/accounts/${parentId}/control-raise`),
        ]);
      });

      it('R67 an own account: its children are not read without the right at Mindra, logged once each', async () => {
        expectDenied(await preview(hlktAtMindra, ownOfMindraId), group.mindra);
        expectDenied(await preview(ktAtMindra, ownOfMindraId), group.mindra);
        const path = `/api/v1/accounts/${ownOfMindraId}/control-raise`;
        expect(await rejections()).toEqual([
          rejectedLine(hlktAtMindra, path),
          rejectedLine(ktAtMindra, path),
        ]);
      });

      it('R68 an administrator who is chief accountant at Hoàn Long too: refused by the guard, logged once each', async () => {
        const actor = await registerAt(app, group.hoanLong, [
          CompanyRole.COMPANY_ADMIN,
          CompanyRole.CHIEF_ACCOUNTANT,
        ]);
        const admin = {
          token: actor.accessToken,
          companyId: group.hoanLong.id,
          userId: actor.user.id,
        };

        const replies = [
          await preview(admin, parentId),
          await addUnder(admin, EAccountScope.Shared, '64179', Sensitive),
          await setLevel(admin, parentId),
        ];

        expect(replies.map(({ status, code }) => [status, code])).toEqual(
          replies.map(() => [403, EApiErrorCode.PermissionDenied]),
        );
        await expectNothingChanged();
        const { Create, Update } = EPermissionAction;
        const hardLocked = (path: string, action: EPermissionAction) => ({
          ...rejectedLine(admin, path),
          after: {
            path,
            attempted: composePermissionCode(EAuditModule.Fin02, action),
            reason: EAuditRejectionReason.HardLock,
          },
        });
        expect(await rejections()).toEqual([
          hardLocked(`/api/v1/accounts/${parentId}/control-raise`, Update),
          hardLocked('/api/v1/accounts', Create),
          hardLocked(`/api/v1/accounts/${parentId}`, Update),
        ]);
      });

      it('R58, R63 looser than the parent is refused as such first (3b), and not logged', async () => {
        await app.prisma.account.update({
          where: { id: parentId },
          data: { manualControlLevel: Sensitive },
        });
        const child = await shared('64170', parentId, { manualControlLevel: Sensitive });

        const reply = await setLevel(md, child.id, Free);

        expect(reply.code).toBe(EApiErrorCode.AccountControlLooserThanParent);
        expect(await levels()).toMatchObject({ '64170': Sensitive });
        expect(await rejections()).toEqual([]);
      });

      it('R59 a refused level saves no other field sent with it', async () => {
        const before = await app.prisma.account.findUniqueOrThrow({ where: { id: parentId } });

        expectDenied(
          await patch(md, parentId, { name: 'Đổi tên', manualControlLevel: Sensitive }, PASSWORD),
          group.hoanLong,
        );

        expect(await app.prisma.account.findUniqueOrThrow({ where: { id: parentId } })).toEqual(
          before,
        );
      });

      it('E48 every answer of the session tells the cells held at Hoàn Long', async () => {
        const cell = composePermissionCode(EAuditModule.Fin02, EPermissionAction.ChangePolicy);
        const sessionOf = async ({ token }: TSession) =>
          sessionUserSchema.parse((await app.api.get('/auth/me', { token })).data);
        const holds = ({ permissions, rootPermissions }: TSessionUser) => ({
          here: permissions.includes(cell),
          atRoot: rootPermissions.includes(cell),
        });
        const { email } = await sessionOf(md);
        const login = loginResultSchema.parse((await signIn(app, email, { ip: IP })).data);
        const moved = await app.api.post('/auth/active-company', {
          token: hlktAtMindra.token,
          body: { companyId: group.hoanLong.id },
        });

        expect(holds(login.user)).toEqual({ here: true, atRoot: false });
        expect(holds(await sessionOf(md))).toEqual({ here: true, atRoot: false });
        expect(holds(await sessionOf(kttMd))).toEqual({ here: true, atRoot: true });
        expect(holds(await sessionOf(ktAtMindra))).toEqual({ here: false, atRoot: false });
        // Its session at Mindra has just moved: the answer is of Hoàn Long.
        expect(holds(sessionUserSchema.parse(moved.data))).toEqual({ here: true, atRoot: true });
        const back = await openSession(app, (await sessionOf(hlktAtHoanLong)).email, {
          ip: IP,
          companyId: group.mindra.id,
        });
        expect(holds(await sessionOf(back))).toEqual({ here: false, atRoot: true });
      });
    });

    it('R16 the children a level would raise are not read without "Đổi chính sách"', async () => {
      await allow(app, CompanyRole.ACCOUNTANT, ACCOUNTANT_CELLS);
      const kt = await registerAt(app, group.hoanLong, [CompanyRole.ACCOUNTANT]);
      const account = await shared('6417', null);

      const reply = await app.api.get(
        `/accounts/${account.id}/control-raise?level=${EManualControlLevel.Blocked}`,
        { token: kt.accessToken },
      );

      expect([reply.status, reply.code]).toEqual([403, EApiErrorCode.AccountPolicyChangeDenied]);
    });

    it('H18 an own account of another company has no children to raise here', async () => {
      const parent = await shared('1388', null);
      const ofHoanLong = await own(group.hoanLong.id, '13881', parent.id);

      const reply = await app.api.get(
        `/accounts/${ofHoanLong.id}/control-raise?level=${EManualControlLevel.Blocked}`,
        { token: kttMd.token },
      );

      expect(reply.status).toBe(404);
    });

    it('R16 without "Đổi chính sách" the level is refused, nothing sent', async () => {
      await allow(app, CompanyRole.ACCOUNTANT, ACCOUNTANT_CELLS);
      const kt = await registerAt(app, group.hoanLong, [CompanyRole.ACCOUNTANT]);
      const account = await shared('6417', null);

      const reply = await app.api.patch(`/accounts/${account.id}`, {
        token: kt.accessToken,
        companyId: kt.companyId,
        ip: IP,
        body: {
          expectedUpdatedAt: await versionOf(account.id),
          manualControlLevel: EManualControlLevel.Blocked,
        },
      });

      expect(reply.code).toBe(EApiErrorCode.AccountPolicyChangeDenied);
      expect(mentionsOf(reply)).toEqual([group.hoanLong.name]);
      expect(await app.prisma.notificationOutbox.count()).toBe(0);
    });

    describe("the caller's password for a new control level (mục 2.3 dòng 13)", () => {
      const { Free, Sensitive, Blocked } = EManualControlLevel;
      let childId: string;

      const patch = async (
        session: Pick<ISession, 'token' | 'companyId'>,
        body: object,
        confirmPassword?: string,
      ) =>
        app.api.patch(`/accounts/${childId}`, {
          token: session.token,
          companyId: session.companyId,
          ip: IP,
          body: { expectedUpdatedAt: await versionOf(childId), ...body },
          ...(confirmPassword === undefined ? {} : { confirmPassword }),
        });
      const levelOf = async (id: string) =>
        (await app.prisma.account.findUniqueOrThrow({ where: { id } })).manualControlLevel;
      const wrongTries = async () =>
        (await app.prisma.loginFailureCounter.findMany()).reduce(
          (sum, { attempts }) => sum + attempts,
          0,
        );
      const setUp = async (parentLevel: EManualControlLevel, level: EManualControlLevel) => {
        const parent = await shared('6417', null, { manualControlLevel: parentLevel });
        childId = (await own(group.hoanLong.id, '64171', parent.id)).id;
        await app.prisma.account.update({
          where: { id: childId },
          data: { manualControlLevel: level },
        });
        return parent;
      };

      it('R28 without it nothing is saved, logged or sent', async () => {
        await setUp(Free, Free);

        const reply = await patch(ktt, { name: 'Đổi tên', manualControlLevel: Sensitive });

        expect(reply.status).toBe(403);
        expect(reply.code).toBe(EApiErrorCode.PasswordConfirmationRequired);
        expect(await levelOf(childId)).toBe(Free);
        expect(await lines(EAuditAction.ChangePolicy)).toHaveLength(0);
        expect(await lines(EAuditAction.Update)).toHaveLength(0);
        expect(await outbox()).toHaveLength(0);
      });

      it('R29 H28 a wrong one is counted like a wrong login and changes nothing; the right one saves', async () => {
        await setUp(Free, Free);

        const wrong = await patch(ktt, { manualControlLevel: Sensitive }, 'wrong-Passw0rd');

        expect(wrong.code).toBe(EApiErrorCode.PasswordConfirmationWrong);
        expect(await levelOf(childId)).toBe(Free);
        expect(await wrongTries()).toBe(1);

        expect((await patch(ktt, { manualControlLevel: Sensitive }, PASSWORD)).status).toBe(200);
        expect(await levelOf(childId)).toBe(Sensitive);
        expect(await lines(EAuditAction.ChangePolicy)).toHaveLength(1);
        expect(await recipients()).toEqual([group.people.ceoHoanLong.id]);
      });

      it('E19 a looser level asks for it too', async () => {
        await setUp(Free, Blocked);

        expect((await patch(ktt, { manualControlLevel: Free })).code).toBe(
          EApiErrorCode.PasswordConfirmationRequired,
        );
        expect((await patch(ktt, { manualControlLevel: Free }, PASSWORD)).status).toBe(200);
        expect(await outbox()).toHaveLength(1);
      });

      it('E18 the level the account already has asks for none and tells nobody', async () => {
        await setUp(Free, Sensitive);

        const reply = await patch(ktt, { name: 'Đổi tên', manualControlLevel: Sensitive });

        expect(reply.status).toBe(200);
        expect(accountSchema.parse(reply.data).name).toBe('Đổi tên');
        expect(await lines(EAuditAction.ChangePolicy)).toHaveLength(0);
        expect(await outbox()).toHaveLength(0);
      });

      it('H29 the children raised with the account are saved by the one password', async () => {
        const parent = await setUp(Free, Free);

        const reply = await app.api.patch(`/accounts/${parent.id}`, {
          ...ktt,
          ip: IP,
          body: { expectedUpdatedAt: await versionOf(parent.id), manualControlLevel: Blocked },
          confirmPassword: PASSWORD,
        });

        expect(reply.status).toBe(200);
        expect([await levelOf(parent.id), await levelOf(childId)]).toEqual([Blocked, Blocked]);
        expect(await toldOf(group.people.ceoHoanLong.id)).toMatchObject({
          accountCode: '6417',
          raisedCodes: ['64171'],
        });
      });

      it('R30 without "Đổi chính sách" it is 3c, and a wrong password is not counted', async () => {
        await setUp(Free, Free);
        await allow(app, CompanyRole.ACCOUNTANT, ACCOUNTANT_CELLS);
        const kt = await registerAt(app, group.hoanLong, [CompanyRole.ACCOUNTANT]);
        const asKt = { token: kt.accessToken, companyId: kt.companyId };

        const replies = [
          await patch(asKt, { manualControlLevel: Sensitive }),
          await patch(asKt, { manualControlLevel: Sensitive }, 'wrong-Passw0rd'),
        ];

        expect(replies.map(({ code }) => code)).toEqual([
          EApiErrorCode.AccountPolicyChangeDenied,
          EApiErrorCode.AccountPolicyChangeDenied,
        ]);
        expect(await wrongTries()).toBe(0);
        expect(await levelOf(childId)).toBe(Free);
      });

      it('R31 looser than the parent is 3b, asked for no password', async () => {
        await setUp(Sensitive, Sensitive);

        expect((await patch(ktt, { manualControlLevel: Free })).code).toBe(
          EApiErrorCode.AccountControlLooserThanParent,
        );
        // 3b before 3c, as the flow chart of 4.2 has it.
        await allow(app, CompanyRole.ACCOUNTANT, ACCOUNTANT_CELLS);
        const kt = await registerAt(app, group.hoanLong, [CompanyRole.ACCOUNTANT]);
        const asKt = { token: kt.accessToken, companyId: kt.companyId };
        expect((await patch(asKt, { manualControlLevel: Free }, 'wrong-Passw0rd')).code).toBe(
          EApiErrorCode.AccountControlLooserThanParent,
        );
        expect(await wrongTries()).toBe(0);
        expect(await levelOf(childId)).toBe(Sensitive);
      });

      it('E20 a new child stricter than its parent asks for none (issue #89)', async () => {
        const parent = await setUp(Free, Free);

        const reply = await add(ktt, {
          scope: EAccountScope.Company,
          parentId: parent.id,
          code: '64175',
          name: 'X',
          manualControlLevel: Blocked,
        });

        expect(reply.status).toBe(201);
        expect(accountSchema.parse(reply.data).manualControlLevel).toBe(Blocked);
        expect(await outbox()).toHaveLength(0);
      });

      it('E21 an edit carrying the old level cannot undo a change saved at the same moment', async () => {
        await setUp(Free, Sensitive);

        const expectedUpdatedAt = await versionOf(childId);
        const [renamed, blocked] = await Promise.all([
          patch(ktt, { expectedUpdatedAt, name: 'Đổi tên', manualControlLevel: Sensitive }),
          patch(ktt2, { expectedUpdatedAt, manualControlLevel: Blocked }, PASSWORD),
        ]);

        // US-01 E55: both were opened on the same version, so whichever comes second is refused.
        const isBlockedFirst = blocked.status === 200;
        expect([renamed.status, blocked.status].sort()).toEqual([200, 409]);
        expect((isBlockedFirst ? renamed : blocked).code).toBe(EApiErrorCode.AccountChangedByYou);
        expect(await levelOf(childId)).toBe(isBlockedFirst ? Blocked : Sensitive);
        expect(await lines(EAuditAction.ChangePolicy)).toHaveLength(isBlockedFirst ? 1 : 0);
      });
    });
  });

  describe('status and deletion', () => {
    const post = (session: ISession, id: string, step: string) =>
      app.api.post(`/accounts/${id}/${step}`, { ...session, ip: IP });

    it('R17, H11, R18, H12, R20, R21 move the status by the rules', async () => {
      const parent = await shared('6417', null);
      const child = await own(group.hoanLong.id, '64171', parent.id);

      const withChild = await post(ktt, parent.id, 'deactivate');
      const childOff = await post(ktt, child.id, 'deactivate');
      const again = await post(ktt, child.id, 'deactivate');
      await post(ktt, parent.id, 'deactivate');
      const underInactive = await post(ktt, child.id, 'reactivate');
      await post(ktt, parent.id, 'reactivate');
      const back = await post(ktt, child.id, 'reactivate');
      const active = await post(ktt, child.id, 'reactivate');

      expect(withChild.code).toBe(EApiErrorCode.AccountHasActiveChildren);
      expect(childOff.status).toBe(200);
      expect(again.code).toBe(EApiErrorCode.AccountStatusChanged);
      expect(underInactive.code).toBe(EApiErrorCode.AccountParentNotActive);
      expect(mentionsOf(underInactive)).toEqual(['6417']);
      expect(back.status).toBe(200);
      expect(active.code).toBe(EApiErrorCode.AccountStatusChanged);
    });

    it('H13 deletes an unused child; the parent is postable again', async () => {
      const parent = await shared('6417', null);
      const child = await own(group.hoanLong.id, '64171', parent.id);

      const inUse = await app.api.delete(`/accounts/${parent.id}`, { ...ktt, ip: IP });
      const removed = await app.api.delete(`/accounts/${child.id}`, { ...ktt, ip: IP });

      expect(inUse.code).toBe(EApiErrorCode.AccountInUse);
      expect(removed.status).toBe(204);
      expect((await tree(ktt)).map(({ code, isPostable }) => [code, isPostable])).toEqual([
        ['6417', true],
      ]);
      expect(await lines(EAuditAction.Delete)).toHaveLength(1);
    });

    it('R19 no child under an inactive account', async () => {
      const parent = await shared('6417', null, { status: ECatalogStatus.Inactive });

      const reply = await add(ktt, {
        scope: EAccountScope.Company,
        parentId: parent.id,
        code: '64171',
        name: 'X',
      });

      expect(reply.code).toBe(EApiErrorCode.AccountParentNotActive);
      expect(mentionsOf(reply)).toEqual(['6417']);
    });
  });
});
