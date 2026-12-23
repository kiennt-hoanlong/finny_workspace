import { randomUUID } from 'node:crypto';
import {
  EAuditModule,
  EAuditSource,
  ECatalogStatus,
  EMisaAccountFilter,
  EPermissionAction,
  filterMisaAccounts,
} from '@finny/shared';
import { CompanyRole, Prisma } from '@prisma/client';
import { composeSystemAuditContext } from '../src/common/decorators/audit-context.decorator';
import { IAuditContext } from '../src/common/interfaces/audit-context.interface';
import { LedgerWriteService } from '../src/modules/journal/ledger-write.service';
import {
  EMisaLookupMiss,
  EMisaSaveRefusal,
} from '../src/modules/misa-accounts/misa-account-lookup.rules';
import {
  MisaAccountLookupService,
  TSavedMisaChoice,
} from '../src/modules/misa-accounts/misa-account-lookup.service';
import {
  allow,
  createUser,
  grantRole,
  IGroup,
  ISession,
  openSession,
  setUpGroup,
} from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  createOwnAccount,
  createSharedAccount,
  findLookupEdits,
  findSharedAccountId,
  misaAccountSchema,
  readLookupRow,
  seedMisaLookup,
} from './support/misa-accounts';

/**
 * The two calls "Nhập bút toán nhập bù" (FIN-13 UC 4.17) makes on the lookup, before it has a route:
 * the service on the real database, inside the transaction of a caller.
 */
describe('FIN-02 UC 4.6: the lookup as FIN-13 uses it (QT-30 f, g)', () => {
  let app: ITestApp;
  let group: IGroup;
  let lookup: MisaAccountLookupService;
  let ledger: LedgerWriteService;
  /** Tạo of FIN-13, without Sửa of FIN-02 (kiểm thêm 8). */
  let clerkId: string;

  const contextOf = (actorId: string, companyId: string): IAuditContext => ({
    ...composeSystemAuditContext(EAuditSource.User),
    actorId,
    companyId,
  });

  const resolve = async (codes: string[], companyId = group.hoanLong.id) =>
    app.prisma.$transaction((tx) => lookup.findFinnyAccounts(tx, companyId, codes));
  const resolveOne = async (code: string, companyId?: string) =>
    (await resolve([code], companyId)).get(code);

  /** As a caller does: the choice and its log line in one ledger write. */
  const save = (
    code: string,
    accountId: string,
    { actorId = clerkId, companyId = group.hoanLong.id, after = async () => {} } = {},
  ): Promise<TSavedMisaChoice> =>
    ledger.run(companyId, { audit: contextOf(actorId, companyId) }, async (tx) => {
      const saved = await lookup.saveChoice(tx, { companyId, actorId, code, accountId });
      await after();
      return { result: saved, auditEntries: saved.auditEntry ? [saved.auditEntry] : [] };
    });
  const saveCode = async (code: string, finnyCode: string) =>
    save(code, await findSharedAccountId(app, finnyCode));

  const point = async (code: string, finnyCode: string) =>
    app.prisma.misaAccount.update({
      where: { code },
      data: { finnyAccountId: await findSharedAccountId(app, finnyCode) },
    });
  const change = (code: string, data: Prisma.AccountUpdateManyMutationInput) =>
    app.prisma.account.updateMany({ where: { code, companyId: null }, data });
  const finnyCodeOf = async (code: string) =>
    (await readLookupRow(app, code)).finnyAccount?.code ?? null;

  beforeAll(async () => {
    app = await startApp();
    lookup = app.get(MisaAccountLookupService);
    ledger = app.get(LedgerWriteService);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    seedMisaLookup();
    clerkId = (await createUser(app, { name: 'Kế toán nhập liệu' })).id;
  });

  afterAll(() => app.close());

  describe('looking up (QT-30 f)', () => {
    it('H17, E35 gives the account of the row, 4111 too', async () => {
      await point('5118', '5111');

      expect(await resolveOne('5118')).toEqual({
        account: {
          id: await findSharedAccountId(app, '5111'),
          code: '5111',
          name: expect.any(String) as string,
        },
        miss: null,
      });
      expect((await resolveOne('4111'))?.account?.code).toBe('4111');
    });

    it('E38 answers each code asked, one asked twice only once', async () => {
      await point('5118', '5111');

      const found = await resolve(['5118', '334', '9999', '334']);

      expect([...found].map(([code, { account, miss }]) => [code, account?.code ?? miss])).toEqual([
        ['5118', '5111'],
        ['334', EMisaLookupMiss.NoAccount],
        ['9999', EMisaLookupMiss.CodeUnknown],
      ]);
    });

    it('E33 a seeded row pointing to a locked account gives its reason (issue #66)', async () => {
      expect(await finnyCodeOf('1361')).toBe('1361');
      expect(await resolveOne('1361')).toEqual({
        account: null,
        miss: EMisaLookupMiss.PostingLocked,
      });
    });

    it('R38, R39, R40, R41 follows what becomes of the account', async () => {
      await point('5118', '5111');

      await change('5111', { postingLocked: true });
      expect((await resolveOne('5118'))?.miss).toBe(EMisaLookupMiss.PostingLocked);
      await change('5111', { status: ECatalogStatus.Inactive });
      expect((await resolveOne('5118'))?.miss).toBe(EMisaLookupMiss.Inactive);
      expect((await resolveOne('5118'))?.miss).toBe(EMisaLookupMiss.Inactive);
      await change('5111', { status: ECatalogStatus.Active, postingLocked: false });
      await createSharedAccount(app, '51111', '5111');
      expect((await resolveOne('5118'))?.miss).toBe(EMisaLookupMiss.NotLeaf);
    });

    it('E34 looks at the children of the company typing in', async () => {
      await point('6421', '6417');
      await createOwnAccount(app, group.mindra.id, '64179', '6417');

      expect((await resolveOne('6421'))?.account?.code).toBe('6417');
      expect((await resolveOne('6421', group.mindra.id))?.miss).toBe(EMisaLookupMiss.NotLeaf);
    });
  });

  describe('keeping a choice (QT-30 g)', () => {
    it('H18, H19 gives the row the account, who and when; the list shows it as edited', async () => {
      const first = await saveCode('334', '3341');

      expect(first).toMatchObject({ isSaved: true, refusal: null });
      const row = await readLookupRow(app, '334');
      expect(row).toMatchObject({ finnyAccount: { code: '3341' }, editedById: clerkId });
      expect(row.editedAt).not.toBeNull();
      expect((await resolveOne('334'))?.account?.code).toBe('3341');
      const viewer = await openSession(app, group.people.chiefAccountant.email);
      const list = misaAccountSchema
        .array()
        .parse((await app.api.get('/misa-accounts', { token: viewer.token })).data);
      expect(filterMisaAccounts(list, { show: EMisaAccountFilter.Edited })).toMatchObject([
        { code: '334', editedBy: { name: 'Kế toán nhập liệu' } },
      ]);

      const { id: otherId } = await createUser(app, { name: 'Người khác' });
      await save('334', await findSharedAccountId(app, '3348'), { actorId: otherId });

      expect(await readLookupRow(app, '334')).toMatchObject({
        finnyAccount: { code: '3348' },
        editedById: otherId,
      });
      const lines = await findLookupEdits(app);
      expect(lines.map(({ actorId, before, after }) => [actorId, before, after])).toMatchObject([
        [clerkId, { finnyAccountCode: null }, { finnyAccountCode: '3341' }],
        [otherId, { finnyAccountCode: '3341' }, { finnyAccountCode: '3348' }],
      ]);
    });

    it('E36, E37 replaces an account put out of use; a child elsewhere is no obstacle', async () => {
      await change('5111', { status: ECatalogStatus.Inactive });
      await createOwnAccount(app, group.mindra.id, '64179', '6417');

      expect((await saveCode('5111', '5113')).isSaved).toBe(true);
      expect((await saveCode('6421', '6417')).isSaved).toBe(true);
      expect(await finnyCodeOf('5111')).toBe('5113');
    });

    it('R42, R48 keeps no own account, and names its company', async () => {
      const own = await createOwnAccount(app, group.hoanLong.id, '64171', '6417');
      const refusal = {
        isSaved: false,
        auditEntry: null,
        refusal: { reason: EMisaSaveRefusal.OwnAccount, companyName: group.hoanLong.name },
      };

      expect(await save('6421', own)).toEqual(refusal);
      expect(await save('9999', own)).toEqual(refusal);
      expect((await readLookupRow(app, '6421')).editedAt).toBeNull();
      expect(await findLookupEdits(app)).toEqual([]);
    });

    it('R43 adds no row for a code outside the list', async () => {
      const saved = await saveCode('9999', '5111');

      expect(saved.refusal).toEqual({ reason: EMisaSaveRefusal.CodeUnknown, companyName: null });
      expect(await app.prisma.misaAccount.count()).toBe(118);
    });

    it('R44, R45, R46, R47 keeps no account that cannot be used, and names no company', async () => {
      await change('5113', { status: ECatalogStatus.Inactive });
      const ownMd = await createOwnAccount(app, group.mindra.id, '64181', '6418');
      const ids = [
        await findSharedAccountId(app, '5113'),
        await findSharedAccountId(app, '1361'),
        await findSharedAccountId(app, '112'),
        randomUUID(),
        ownMd,
      ];

      for (const id of ids) {
        expect((await save('334', id)).refusal).toEqual({
          reason: EMisaSaveRefusal.AccountUnusable,
          companyName: null,
        });
      }
      expect((await readLookupRow(app, '334')).editedAt).toBeNull();
    });

    it('E39 leaves nothing when the transaction of the caller fails', async () => {
      const failing = save('334', await findSharedAccountId(app, '3341'), {
        after: () => Promise.reject(new Error('the import failed')),
      });

      await expect(failing).rejects.toThrow('the import failed');
      expect((await readLookupRow(app, '334')).editedAt).toBeNull();
      expect(await findLookupEdits(app)).toEqual([]);
    });
  });

  describe('against the screen of UC 4.6 (2.3 dòng 6)', () => {
    const openEditor = async (): Promise<ISession> => {
      const user = await createUser(app, { defaultCompanyId: group.hoanLong.id });
      await grantRole(app, user.id, group.hoanLong.id, CompanyRole.CASHIER);
      await allow(app, CompanyRole.CASHIER, [
        [EAuditModule.Fin02, EPermissionAction.View],
        [EAuditModule.Fin02, EPermissionAction.Update],
      ]);
      return openSession(app, user.email, { companyId: group.hoanLong.id });
    };
    const edit = async (session: ISession, expected: Date, finnyCode: string) =>
      app.api.patch(`/misa-accounts/${(await readLookupRow(app, '334')).id}`, {
        ...session,
        body: {
          finnyAccountId: await findSharedAccountId(app, finnyCode),
          expectedUpdatedAt: expected.toISOString(),
        },
      });

    it('R15 a form read before the choice is refused, naming who made it', async () => {
      const editor = await openEditor();
      const { updatedAt } = await readLookupRow(app, '334');
      await saveCode('334', '3341');

      const reply = await edit(editor, updatedAt, '3348');

      expect(reply.status).toBe(409);
      expect(JSON.stringify(reply.body)).toContain('Kế toán nhập liệu');
      expect(await finnyCodeOf('334')).toBe('3341');
    });

    it('E26 both at once leave the account and the person of one write', async () => {
      const editor = await openEditor();
      for (let round = 0; round < 3; round += 1) {
        const { updatedAt } = await readLookupRow(app, '334');

        const [reply] = await Promise.all([
          edit(editor, updatedAt, '3348'),
          saveCode('334', '3341'),
        ]);

        const row = await readLookupRow(app, '334');
        // The save of FIN-13 always goes through: last, it stays; first, the screen is refused.
        expect([200, 409]).toContain(reply.status);
        expect(row).toMatchObject({ finnyAccount: { code: '3341' }, editedById: clerkId });
      }
    });
  });
});
