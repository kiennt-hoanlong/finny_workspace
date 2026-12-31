import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditScreen,
  ECatalogStatus,
  ECompanyRole,
  ECompanyStatus,
  EMisaAccountFilter,
  EPermissionAction,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import {
  allow,
  createUser,
  grantRole,
  IGroup,
  ISession,
  openSession,
  setUpGroup,
} from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  CHART_SEED,
  createOwnAccount,
  createSharedAccount,
  findLookupEdits,
  findSharedAccountId,
  MISA_LOOKUP_SEED,
  misaAccountExportSchema,
  misaAccountSchema,
  readLookupRow,
  runMigration,
  seedMisaLookup,
} from './support/misa-accounts';
import { mentionsSchema } from './support/schemas';

const IP = '203.0.113.150';
const ROWS = 118;
const { Fin02, Fin13 } = EAuditModule;
const { View, Create, Update, Export } = EPermissionAction;

const fieldErrorsSchema = z.looseObject({
  fieldErrors: z.array(
    z.strictObject({ field: z.string(), code: z.string(), mentions: z.array(z.string()) }),
  ),
});

describe('FIN-02 UC 4.6: the lookup of old MISA accounts', () => {
  let app: ITestApp;
  let group: IGroup;
  /** Kế toán trưởng at Hoàn Long, with every FIN-02 cell there and at Mindra. */
  let ktt: ISession;

  /** Someone holding only `cells` at Hoàn Long, through the cashier role, empty by default. */
  const openCashier = async (
    cells: readonly [EAuditModule, EPermissionAction][],
    companyId = group.hoanLong.id,
  ): Promise<ISession> => {
    const user = await createUser(app, { name: 'Người thử quyền', defaultCompanyId: companyId });
    await grantRole(app, user.id, companyId, CompanyRole.CASHIER);
    await allow(app, CompanyRole.CASHIER, cells);
    return openSession(app, user.email, { ip: IP, companyId });
  };
  const openViewer = (): Promise<ISession> =>
    openSession(app, group.people.salesHead.email, { ip: IP, companyId: group.hoanLong.id });

  const list = async (session: ISession) => {
    const reply = await app.api.get('/misa-accounts', { token: session.token, ip: IP });
    return misaAccountSchema.array().parse(reply.data);
  };
  const rowOf = async (session: ISession, code: string) => {
    const row = (await list(session)).find((candidate) => candidate.code === code);
    if (!row) throw new Error(`No row ${code}`);
    return row;
  };
  const patch = (session: ISession, id: string, body: object): Promise<IReply> =>
    app.api.patch(`/misa-accounts/${id}`, { ...session, ip: IP, body });
  /** "Lưu" of the dialog: the row as read now, sent to the account `finnyCode`. */
  const edit = async (session: ISession, code: string, finnyCode: string): Promise<IReply> => {
    const row = await rowOf(session, code);
    return patch(session, row.id, {
      finnyAccountId: await findSharedAccountId(app, finnyCode),
      expectedUpdatedAt: row.updatedAt,
    });
  };
  const fieldErrorsOf = (reply: IReply) => fieldErrorsSchema.parse(reply.body).fieldErrors;
  const mentionsOf = (reply: IReply) => mentionsSchema.parse(reply.body).mentions;
  const finnyCodeOf = async (code: string) =>
    (await readLookupRow(app, code)).finnyAccount?.code ?? null;
  const countExports = () =>
    app.prisma.auditLog.count({
      where: {
        action: EAuditAction.Export,
        objectType: EAuditObjectType.Screen,
        after: { path: ['screen'], equals: EAuditScreen.MisaAccounts },
      },
    });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    seedMisaLookup();
    ktt = await openSession(app, group.people.chiefAccountant.email, {
      ip: IP,
      companyId: group.hoanLong.id,
    });
  });

  afterAll(() => app.close());

  describe('the list (bước 1)', () => {
    it('H01, H02 gives the same 118 rows by code at both companies, as seeded', async () => {
      const atHl = await list(ktt);
      const kttMd = await openSession(app, group.people.chiefAccountant.email, {
        ip: IP,
        companyId: group.mindra.id,
      });

      expect(atHl).toHaveLength(ROWS);
      expect(atHl.filter(({ finnyAccount }) => finnyAccount === null)).toHaveLength(28);
      expect(atHl.every((row) => row.editedBy === null && row.editedAt === null)).toBe(true);
      expect(atHl.map(({ code }) => code)).toEqual(atHl.map(({ code }) => code).sort());
      expect(await list(kttMd)).toEqual(atHl);
    });

    it('E31 joins the accounts by code and shows their name of today', async () => {
      await resetDatabase(app.prisma);
      group = await setUpGroup(app);
      runMigration(CHART_SEED);
      await app.prisma.account.updateMany({ where: { code: '3386' }, data: { name: 'Tên mới' } });
      runMigration(MISA_LOOKUP_SEED);

      const row = await rowOf(await openViewer(), '3385');

      expect(row.finnyAccount).toMatchObject({ code: '3386', name: 'Tên mới' });
    });

    it('E07 a viewer reads it; R20 the administrator role does not; R23 nor does a stranger', async () => {
      const admin = await openSession(app, group.people.administrator.email, { ip: IP });

      expect(await list(await openViewer())).toHaveLength(ROWS);
      expect((await app.api.get('/misa-accounts', { token: admin.token })).status).toBe(403);
      expect((await app.api.get('/misa-accounts')).status).toBe(401);
    });

    it('R19 refuses whoever has no View cell', async () => {
      const stranger = await openCashier([]);

      expect((await app.api.get('/misa-accounts', { token: stranger.token })).status).toBe(403);
    });
  });

  describe('Sửa (bước 3, 4)', () => {
    it('H06 gives the row the account, who did it and when, and logs both accounts', async () => {
      const reply = await edit(ktt, '5118', '5111');

      expect(reply.status).toBe(200);
      const saved = misaAccountSchema.parse(reply.data);
      expect(saved).toMatchObject({ code: '5118', finnyAccount: { code: '5111' } });
      expect(saved.editedBy).toEqual({
        id: ktt.userId,
        name: group.people.chiefAccountant.name,
      });
      expect(saved.editedAt).not.toBeNull();
      expect(await rowOf(ktt, '5118')).toEqual(saved);
      const [line, ...others] = await findLookupEdits(app);
      expect(others).toEqual([]);
      expect(line).toMatchObject({ objectId: saved.id, companyId: null, module: Fin02 });
      expect(line?.before).toMatchObject({ finnyAccountCode: null });
      expect(line?.after).toMatchObject({ finnyAccountCode: '5111' });
    });

    it('H09 a later change by someone else names the later one', async () => {
      const accountant = await openCashier([
        [Fin02, View],
        [Fin02, Update],
      ]);
      await edit(ktt, '5118', '5111');

      const saved = misaAccountSchema.parse((await edit(accountant, '5118', '5113')).data);

      expect(saved.finnyAccount?.code).toBe('5113');
      expect(saved.editedBy?.id).toBe(accountant.userId);
    });

    it('H08, H10, E13 takes another account, 4111 with its children, or the same one again', async () => {
      expect((await edit(ktt, '3385', '3388')).status).toBe(200);
      expect((await edit(ktt, '411', '4111')).status).toBe(200);
      const same = misaAccountSchema.parse((await edit(ktt, '1122', '1122')).data);

      expect(same.finnyAccount?.code).toBe('1122');
      expect(same.editedAt).not.toBeNull();
      expect(await findLookupEdits(app)).toHaveLength(3);
    });

    it('E12, R10 an own child closes the shared parent at its company only (issue #64)', async () => {
      await createOwnAccount(app, group.hoanLong.id, '64171', '6417');
      const kttMd = await openSession(app, group.people.chiefAccountant.email, {
        ip: IP,
        companyId: group.mindra.id,
      });

      const atHl = await edit(ktt, '6421', '6417');
      const atMd = await edit(kttMd, '6421', '6417');

      expect(fieldErrorsOf(atHl)).toEqual([
        {
          field: 'finnyAccountId',
          code: EApiErrorCode.MisaAccountFinnyUnusable,
          mentions: ['6417'],
        },
      ]);
      expect(atMd.status).toBe(200);
      expect((await rowOf(ktt, '6421')).finnyAccount?.code).toBe('6417');
    });

    it('R03 3b: an empty account is refused under its field', async () => {
      const row = await rowOf(ktt, '5118');

      const empty = await patch(ktt, row.id, {
        finnyAccountId: null,
        expectedUpdatedAt: row.updatedAt,
      });
      const missing = await patch(ktt, row.id, { expectedUpdatedAt: row.updatedAt });

      expect([empty.status, missing.status]).toEqual([400, 400]);
      [empty, missing].forEach((reply) => {
        expect(fieldErrorsOf(reply)).toEqual([
          {
            field: 'finnyAccountId',
            code: EApiErrorCode.MisaAccountFinnyRequired,
            mentions: ['5118'],
          },
        ]);
      });
      expect((await readLookupRow(app, '5118')).editedAt).toBeNull();
    });

    it('R04, R06, R07, R08, R09, R05 3a: an account that cannot be used is refused', async () => {
      await app.prisma.account.updateMany({
        where: { code: '5113' },
        data: { status: ECatalogStatus.Inactive },
      });
      const ownHl = await createOwnAccount(app, group.hoanLong.id, '64171', '6417');
      const ownMd = await createOwnAccount(app, group.mindra.id, '64181', '6418');
      const row = await rowOf(ktt, '1122');
      const cases: [id: string, mentions: string[]][] = [
        [await findSharedAccountId(app, '112'), ['112', '1121']],
        [await findSharedAccountId(app, '5113'), ['5113']],
        [await findSharedAccountId(app, '1361'), ['1361']],
        [ownHl, ['64171']],
        [ownMd, []],
        [randomUUID(), []],
      ];

      for (const [finnyAccountId, mentions] of cases) {
        const reply = await patch(ktt, row.id, {
          finnyAccountId,
          expectedUpdatedAt: row.updatedAt,
        });
        expect(reply.status).toBe(400);
        expect(fieldErrorsOf(reply)).toEqual([
          { field: 'finnyAccountId', code: EApiErrorCode.MisaAccountFinnyUnusable, mentions },
        ]);
        expect(JSON.stringify(reply.body)).not.toContain('64181');
      }
      expect(await rowOf(ktt, '1122')).toEqual(row);
      expect(await findLookupEdits(app)).toEqual([]);
    });

    it('R13, R14, R12 a row changed since it was read says by whom, after 3a', async () => {
      const read = await rowOf(ktt, '5118');
      const accountant = await openCashier([
        [Fin02, View],
        [Fin02, Update],
      ]);
      await edit(accountant, '5118', '5111');
      const send = async (finnyCode: string, session = ktt) =>
        patch(session, read.id, {
          finnyAccountId: await findSharedAccountId(app, finnyCode),
          expectedUpdatedAt: read.updatedAt,
        });

      const byOther = await send('5113');
      const byMyself = await send('5113', accountant);
      const unusable = await send('112');

      const { editedAt } = await readLookupRow(app, '5118');
      expect([byOther.status, byOther.code]).toEqual([409, EApiErrorCode.MisaAccountChanged]);
      expect(mentionsOf(byOther)).toEqual([
        '5118',
        'Người thử quyền',
        ECompanyRole.Cashier,
        editedAt?.toISOString(),
      ]);
      expect(byMyself.code).toBe(EApiErrorCode.MisaAccountChangedByYou);
      expect(mentionsOf(byMyself)).toEqual(['5118', editedAt?.toISOString()]);
      expect(fieldErrorsOf(unusable)[0]?.code).toBe(EApiErrorCode.MisaAccountFinnyUnusable);
      expect(await finnyCodeOf('5118')).toBe('5111');
    });

    it('R33, R34 refuses a bad id, an unknown row, a bad mark and an unknown field', async () => {
      const row = await rowOf(ktt, '5118');
      const finnyAccountId = await findSharedAccountId(app, '5111');
      const good = { finnyAccountId, expectedUpdatedAt: row.updatedAt };

      expect((await patch(ktt, 'not-a-uuid', good)).status).toBe(400);
      expect((await patch(ktt, randomUUID(), good)).status).toBe(404);
      expect((await patch(ktt, row.id, { finnyAccountId })).status).toBe(400);
      expect((await patch(ktt, row.id, { ...good, expectedUpdatedAt: 'hôm qua' })).status).toBe(
        400,
      );
      expect((await patch(ktt, row.id, { ...good, note: 'x' })).status).toBe(400);
      expect(await finnyCodeOf('5118')).toBeNull();
    });
  });

  describe('who may edit (3c, QT-63)', () => {
    it('R16 refuses a viewer and logs it; R17 so does "Tạo" of FIN-13', async () => {
      const viewer = await openViewer();
      const clerk = await openCashier([
        [Fin02, View],
        [Fin13, View],
        [Fin13, Create],
      ]);

      const replies = [await edit(viewer, '5118', '5111'), await edit(clerk, '5118', '5111')];

      expect(replies.map(({ code }) => code)).toEqual([
        EApiErrorCode.PermissionDenied,
        EApiErrorCode.PermissionDenied,
      ]);
      expect(await finnyCodeOf('5118')).toBeNull();
      expect(
        await app.prisma.auditLog.count({
          where: { action: EAuditAction.Rejected, module: Fin02 },
        }),
      ).toBe(2);
    });

    it('R18 looks at the cell of the working company only', async () => {
      const user = await createUser(app, { defaultCompanyId: group.mindra.id });
      await grantRole(app, user.id, group.hoanLong.id, CompanyRole.ACCOUNTANT);
      await grantRole(app, user.id, group.mindra.id, CompanyRole.REPORT_VIEWER);
      const session = await openSession(app, user.email, { ip: IP, companyId: group.mindra.id });

      expect((await edit(session, '5118', '5111')).code).toBe(EApiErrorCode.PermissionDenied);
      expect(await finnyCodeOf('5118')).toBeNull();
    });

    it('E10, R21 an inactive company is read, not written nor exported', async () => {
      await app.prisma.company.update({
        where: { id: group.hoanLong.id },
        data: { status: ECompanyStatus.Inactive },
      });

      expect(await list(ktt)).toHaveLength(ROWS);
      expect((await edit(ktt, '5118', '5111')).code).toBe(EApiErrorCode.CompanyInactive);
      const exported = await app.api.post('/misa-accounts/export', { ...ktt, ip: IP });
      expect(exported.code).toBe(EApiErrorCode.CompanyInactive);
      expect(await finnyCodeOf('5118')).toBeNull();
      expect(await countExports()).toBe(0);
    });

    it('R22 refuses a write sent for another company than the working one', async () => {
      const reply = await edit({ ...ktt, companyId: group.mindra.id }, '5118', '5111');

      expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.WorkingCompanyChanged]);
      expect(await finnyCodeOf('5118')).toBeNull();
    });
  });

  it('R29 to R32 QT-27 b: the list itself never changes', async () => {
    const row = await rowOf(ktt, '5118');
    const good = {
      finnyAccountId: await findSharedAccountId(app, '5111'),
      expectedUpdatedAt: row.updatedAt,
    };
    const path = `/misa-accounts/${row.id}`;
    const as = { ...ktt, ip: IP };

    const replies = [
      await app.api.post('/misa-accounts', { ...as, body: { code: '9999', name: 'Mới' } }),
      await patch(ktt, row.id, { ...good, code: '5119' }),
      await patch(ktt, row.id, { ...good, name: 'Tên khác' }),
      await patch(ktt, row.id, { ...good, status: ECatalogStatus.Inactive }),
      // The locked field alone, without what "Lưu" sends: still QT-93 h, not a malformed request.
      await patch(ktt, row.id, { code: '5119' }),
      await patch(ktt, row.id, { name: 'Tên khác' }),
      await patch(ktt, row.id, { status: ECatalogStatus.Inactive }),
      await app.api.post(`${path}/deactivate`, as),
      await app.api.delete(path, as),
    ];

    expect(replies.map(({ status, code }) => [status, code])).toEqual(
      replies.map(() => [409, EApiErrorCode.MisaAccountLocked]),
    );
    expect(await list(ktt)).toHaveLength(ROWS);
    expect(await rowOf(ktt, '5118')).toEqual(row);
    expect((await app.api.delete(path, { ...(await openViewer()), ip: IP })).status).toBe(403);
  });

  describe('Xuất ra Excel (bước 5)', () => {
    const search = (params: Record<string, string>) => `?${new URLSearchParams(params).toString()}`;

    it('H12 gives every row and the head of the file, and logs it once written', async () => {
      const exporter = await openCashier([
        [Fin02, View],
        [Fin02, Export],
      ]);

      const reply = await app.api.post('/misa-accounts/export', { ...exporter, ip: IP });

      const file = misaAccountExportSchema.parse(reply.data);
      expect(file.rows).toHaveLength(ROWS);
      expect(file).toMatchObject({
        companyName: group.hoanLong.name,
        exportedBy: 'Người thử quyền',
      });
      expect(await countExports()).toBe(0);

      const done = await app.api.post('/misa-accounts/export/done', { ...exporter, ip: IP });

      expect(done.status).toBe(204);
      const line = await app.prisma.auditLog.findFirstOrThrow({
        where: {
          action: EAuditAction.Export,
          after: { path: ['screen'], equals: EAuditScreen.MisaAccounts },
        },
        orderBy: { seq: 'desc' },
      });
      expect(line).toMatchObject({
        companyId: group.hoanLong.id,
        module: Fin02,
        objectType: EAuditObjectType.Screen,
        objectId: null,
        before: null,
      });
      expect(line.after).toMatchObject({ screen: EAuditScreen.MisaAccounts });
      expect(line.after).toMatchObject({ count: ROWS });
    });

    it('H13 gives the rows of the search and the filter', async () => {
      const query = search({ q: '33', show: EMisaAccountFilter.Missing });

      const reply = await app.api.post(`/misa-accounts/export${query}`, { ...ktt, ip: IP });

      const { rows } = misaAccountExportSchema.parse(reply.data);
      expect(rows.every((row) => row.finnyAccount === null)).toBe(true);
      expect(rows.map(({ code }) => code)).toContain('334');
      expect(rows.length).toBeLessThan(28);
    });

    it('R25 refuses a filter without a row, and logs none', async () => {
      const query = search({ show: EMisaAccountFilter.Edited });

      const rows = await app.api.post(`/misa-accounts/export${query}`, { ...ktt, ip: IP });
      const done = await app.api.post(`/misa-accounts/export/done${query}`, { ...ktt, ip: IP });

      expect([rows.code, done.code]).toEqual([
        EApiErrorCode.MisaAccountExportEmpty,
        EApiErrorCode.MisaAccountExportEmpty,
      ]);
      expect(await countExports()).toBe(0);
    });

    it('R24 needs "Xuất dữ liệu" for both steps', async () => {
      const editor = await openCashier([
        [Fin02, View],
        [Fin02, Update],
      ]);

      const replies = [
        await app.api.post('/misa-accounts/export', { ...editor, ip: IP }),
        await app.api.post('/misa-accounts/export/done', { ...editor, ip: IP }),
      ];

      expect(replies.map(({ status }) => status)).toEqual([403, 403]);
      expect(await countExports()).toBe(0);
    });
  });

  describe('two requests at once (2.3 dòng 6)', () => {
    it('E23 two people saving one row: one is kept, the other told who', async () => {
      const accountant = await openCashier([
        [Fin02, View],
        [Fin02, Update],
      ]);
      const read = await rowOf(ktt, '5118');
      const send = async (session: ISession, finnyCode: string) =>
        patch(session, read.id, {
          finnyAccountId: await findSharedAccountId(app, finnyCode),
          expectedUpdatedAt: read.updatedAt,
        });

      const replies = await Promise.all([send(ktt, '5111'), send(accountant, '5113')]);

      expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
      const isMine = replies[0]?.status === 200;
      const row = await readLookupRow(app, '5118');
      expect(row.finnyAccount?.code).toBe(isMine ? '5111' : '5113');
      expect(row.editedById).toBe(isMine ? ktt.userId : accountant.userId);
      const refused = replies.find(({ status }) => status === 409);
      expect(refused?.code).toBe(EApiErrorCode.MisaAccountChanged);
      expect(refused && mentionsOf(refused)[1]).toBe(
        isMine ? group.people.chiefAccountant.name : 'Người thử quyền',
      );
      expect(await findLookupEdits(app)).toHaveLength(1);
    });

    it('E24 one person sending it twice: one is kept, the other says so', async () => {
      const read = await rowOf(ktt, '5118');
      const body = {
        finnyAccountId: await findSharedAccountId(app, '5111'),
        expectedUpdatedAt: read.updatedAt,
      };

      const replies = await Promise.all([patch(ktt, read.id, body), patch(ktt, read.id, body)]);

      expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
      expect(replies.find(({ status }) => status === 409)?.code).toBe(
        EApiErrorCode.MisaAccountChangedByYou,
      );
      expect(await findLookupEdits(app)).toHaveLength(1);
    });

    it('E25 a row moved to an account being deleted: either is refused, never both lost', async () => {
      for (const code of ['5191', '5192', '5193', '5194', '5195']) {
        const accountId = await createSharedAccount(app, code, null);
        const read = await rowOf(ktt, '5118');

        const [edited, removed] = await Promise.all([
          patch(ktt, read.id, { finnyAccountId: accountId, expectedUpdatedAt: read.updatedAt }),
          app.api.delete(`/accounts/${accountId}`, { ...ktt, ip: IP }),
        ]);

        const isKept = edited.status === 200;
        expect([edited.status, removed.status]).toEqual(isKept ? [200, 409] : [400, 204]);
        expect(isKept ? removed.code : fieldErrorsOf(edited)[0]?.code).toBe(
          isKept ? EApiErrorCode.AccountInUse : EApiErrorCode.MisaAccountFinnyUnusable,
        );
        expect(await finnyCodeOf('5118')).toBe(isKept ? code : (read.finnyAccount?.code ?? null));
      }
    });
  });

  describe('an account the lookup points to (UC 4.2)', () => {
    it('H16 is put out of use, the row keeping it', async () => {
      await edit(ktt, '5118', '5111');
      const id = await findSharedAccountId(app, '5111');

      const reply = await app.api.post(`/accounts/${id}/deactivate`, { ...ktt, ip: IP });

      expect(reply.status).toBe(200);
      expect((await rowOf(ktt, '5118')).finnyAccount?.code).toBe('5111');
    });

    it('R35 is not deleted while a row points to it', async () => {
      const id = await findSharedAccountId(app, '3386');

      const reply = await app.api.delete(`/accounts/${id}`, { ...ktt, ip: IP });

      expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.AccountInUse]);
      expect(await finnyCodeOf('3385')).toBe('3386');
    });

    it('E40 is deleted once no row points to it any more', async () => {
      const id = await createSharedAccount(app, '5190', null);
      await edit(ktt, '5118', '5190');
      await edit(ktt, '5118', '5113');

      const reply = await app.api.delete(`/accounts/${id}`, { ...ktt, ip: IP });

      expect(reply.status).toBe(204);
    });
  });
});
