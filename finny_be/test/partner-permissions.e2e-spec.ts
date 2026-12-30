import { randomUUID } from 'node:crypto';
import {
  composePermissionCode,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditRejectionReason,
  ECompanyRole,
  EPartnerKind,
  EPartnerSearchMatchField,
  EPartnerStatus,
  EPermissionAction,
  IPartner,
  IPartnerBankAccount,
  IPartnerGroup,
  IWorkingCompany,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import { createCompany, grantRole, ICompanyActor, registerAt, signIn } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { allowPartnerDirectory, partnerBody } from './support/partners';
import {
  bankSchema,
  loginResultSchema,
  partnerGroupSchema,
  partnerListItemSchema,
  partnerSchema,
  partnerWithSavedAliasSchema,
  savedPartnerBankAccountSchema,
  sessionUserSchema,
} from './support/schemas';

const { Create, Delete, Update, View } = EPermissionAction;

type TCall = [method: 'get' | 'post' | 'patch' | 'delete', path: string, body?: object];

const importPath = `/partner-imports/${randomUUID()}`;
/** What the page "Nhập từ Excel" reads (UC 4.6), of an import that does not exist. */
const IMPORT_READS: TCall[] = [
  ['get', '/partner-imports'],
  ['get', '/partner-import-rows/pending'],
  ['get', importPath],
  ['get', `${importPath}/rows`],
  ['get', `${importPath}/assigned-codes`],
  ['get', `${importPath}/account-notes`],
  ['get', `${importPath}/error-rows`],
];

describe('FIN-03 QT-19: who may do what on the directory', () => {
  let app: ITestApp;
  let hoanLong: IWorkingCompany;
  let accountant: ICompanyActor;
  let partner: IPartner;
  let group: IPartnerGroup;
  let account: IPartnerBankAccount;

  const call = (as: ICompanyActor, [method, path, body]: TCall): Promise<IReply> =>
    app.api[method](path, { token: as.accessToken, companyId: as.companyId, body });

  const statusesOf = async (as: ICompanyActor, calls: TCall[]): Promise<number[]> => {
    const replies: IReply[] = [];
    for (const each of calls) {
      replies.push(await call(as, each));
    }
    return replies.map(({ status }) => status);
  };

  const rejections = () =>
    app.prisma.auditLog.findMany({
      where: { action: EAuditAction.Rejected, module: EAuditModule.Fin03 },
      select: { actorId: true, companyId: true, after: true },
      orderBy: { seq: 'asc' },
    });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    // A requester whose role may edit, but not deactivate (QT-19 d, e).
    await allowPartnerDirectory(app, { [ECompanyRole.Requester]: [Update] });
    hoanLong = await createCompany(app, { code: 'HL', name: 'Công ty Hoàn Long' });
    accountant = await registerAt(app, hoanLong, [CompanyRole.ACCOUNTANT]);
    const created = await call(accountant, [
      'post',
      '/partners',
      partnerBody({ code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An', taxCode: '0101234567' }),
    ]);
    partner = partnerSchema.parse(created.data);
    group = partnerGroupSchema.parse(
      (await call(accountant, ['post', '/partner-groups', { code: 'VPP', name: 'Văn phòng phẩm' }]))
        .data,
    );
    const [bank] = bankSchema.array().parse((await call(accountant, ['get', '/banks'])).data);
    account = savedPartnerBankAccountSchema.parse(
      (
        await call(accountant, [
          'post',
          `/partners/${partner.id}/bank-accounts`,
          { bankId: bank?.id, accountNo: '0011004567890', accountHolder: 'MINH AN' },
        ])
      ).data,
    );
  });

  afterAll(() => app.close());

  it('shows nothing of the directory to a role without its View cell', async () => {
    const cashier = await registerAt(app, hoanLong, [CompanyRole.CASHIER]);

    const statuses = await statusesOf(cashier, [
      ['get', '/partners'],
      ['get', `/partners/${partner.id}`],
      ['get', '/partner-groups'],
      ['get', `/partners/${partner.id}/bank-accounts`],
      ['get', '/internal-companies'],
      ['get', '/partner-imports'],
      ['get', '/partner-import-rows/pending'],
      ['get', '/partner-merge-suggestions'],
      ['get', `/partners/${partner.id}/code-changes/pending`],
      ['get', '/partner-code-changes/preview'],
    ]);

    expect(statuses).toEqual(Array(10).fill(403));
  });

  it('lets a role with View only read, and refuses each write with the cell it needs (QT-19 c to e)', async () => {
    const manager = await registerAt(app, hoanLong, [CompanyRole.MANAGER]);
    const accountPath = `/partners/${partner.id}/bank-accounts`;
    const codeChange = { newCode: 'NCC-01', reason: 'Khớp MISA' };
    const pair = { firstPartnerId: partner.id, secondPartnerId: randomUUID() };
    const writes: [cell: EPermissionAction, call: TCall][] = [
      [Create, ['post', '/partners', partnerBody({ code: null, name: 'Mới' })]],
      [Create, ['post', '/partners/duplicate-suggestions', { name: 'Minh An' }]],
      // A read only the "Thêm đối tác" form needs.
      [Create, ['get', '/partners/code-check?code=NCC-01']],
      [Update, ['patch', `/partners/${partner.id}`, { name: 'Tên mới' }]],
      [Create, ['post', `/partners/${partner.id}/aliases`, { name: 'Minh An' }]],
      [Update, ['post', '/partner-groups', { code: 'IN', name: 'In ấn' }]],
      [Update, ['patch', `/partner-groups/${group.id}`, { name: 'Văn phòng' }]],
      [Update, ['delete', `/partner-groups/${group.id}`]],
      [Update, ['post', accountPath, { accountNo: '1', accountHolder: 'A' }]],
      [Delete, ['delete', `${accountPath}/${account.id}`]],
      [Update, ['post', `/partners/${partner.id}/code-changes`, codeChange]],
      [Create, ['post', '/partner-imports', { fileName: 'DanhBa.xlsx', rows: [] }]],
      [Create, ['post', `/partner-import-rows/${randomUUID()}/resolve`, { action: 'SKIP' }]],
      [Create, ['post', '/partner-merge-suggestions', pair]],
    ];

    const reads = await statusesOf(manager, [
      ['get', '/partners'],
      ['get', `/partners/${partner.id}`],
      ['get', '/partner-groups'],
      ['get', `/partners/${partner.id}/bank-accounts`],
      ['get', '/internal-companies'],
      ['get', '/partner-merge-suggestions'],
    ]);
    const refused = await statusesOf(
      manager,
      writes.map(([, write]) => write),
    );

    expect(reads).toEqual(Array(6).fill(200));
    expect(refused).toEqual(Array(writes.length).fill(403));
    const logged = await rejections();
    expect(logged.map(({ after }) => after)).toMatchObject(
      writes.map(([cell]) => ({ attempted: composePermissionCode(EAuditModule.Fin03, cell) })),
    );
    expect(logged[0]).toEqual({
      actorId: manager.user.id,
      companyId: hoanLong.id,
      after: {
        path: '/api/v1/partners',
        attempted: 'FIN-03.create',
        reason: EAuditRejectionReason.MissingPermission,
      },
    });
  });

  it('reads imports to the Create cell alone, not to Update, nor to an administrator (UC 4.6, QT-19 c)', async () => {
    const manager = await registerAt(app, hoanLong, [CompanyRole.MANAGER]);
    // Holds the Update cell: it shows the numbers of an error file in full, but opens no import.
    const requester = await registerAt(app, hoanLong, [CompanyRole.REQUESTER]);
    const mindra = await createCompany(app, { code: 'MDR', name: 'Công ty Mindra' });
    const administrator = await registerAt(app, hoanLong, [CompanyRole.ACCOUNTANT]);
    await grantRole(app, administrator.user.id, mindra.id, CompanyRole.COMPANY_ADMIN);

    const read = await statusesOf(accountant, IMPORT_READS);
    const refused = [
      await statusesOf(manager, IMPORT_READS),
      await statusesOf(requester, IMPORT_READS),
      await statusesOf(administrator, IMPORT_READS),
    ];

    expect(read).toEqual([200, 200, 404, 404, 404, 404, 404]);
    const allRefused = IMPORT_READS.map(() => 403);
    expect(refused).toEqual([allRefused, allRefused, allRefused]);
    const linesOf = (as: ICompanyActor, reason: EAuditRejectionReason) =>
      IMPORT_READS.map(([, path]) => ({
        actorId: as.user.id,
        after: { path: `/api/v1${path}`, attempted: 'FIN-03.create', reason },
      }));
    expect(await rejections()).toMatchObject([
      ...linesOf(manager, EAuditRejectionReason.MissingPermission),
      ...linesOf(requester, EAuditRejectionReason.MissingPermission),
      ...linesOf(administrator, EAuditRejectionReason.AdministratorRole),
    ]);
  });

  it('needs the Delete cell to deactivate or use again, the Update cell to edit (QT-19 d, e)', async () => {
    const requester = await registerAt(app, hoanLong, [CompanyRole.REQUESTER]);
    const accountPath = `/partners/${partner.id}/bank-accounts/${account.id}`;

    const edited = await call(requester, ['patch', `/partners/${partner.id}`, { name: 'Minh An' }]);
    const deactivate: TCall = [
      'patch',
      `/partners/${partner.id}`,
      { status: EPartnerStatus.Inactive },
    ];
    const refused = [
      await call(requester, deactivate),
      await call(requester, ['patch', accountPath, { isActive: false }]),
      await call(requester, ['delete', accountPath]),
    ];
    const renamedAccount = await call(requester, ['patch', accountPath, { branch: 'Hà Nội' }]);
    const deactivated = await call(accountant, deactivate);

    expect(edited.status).toBe(200);
    expect(refused.map(({ status, code }) => [status, code])).toEqual(
      Array(3).fill([403, EApiErrorCode.PermissionDenied]),
    );
    expect(renamedAccount.status).toBe(200);
    expect(deactivated.status).toBe(200);
    expect(partnerSchema.parse(deactivated.data).status).toBe(EPartnerStatus.Inactive);
  });

  it('keeps the name typed as an alias with the Create cell alone (QT-22 b)', async () => {
    await allowPartnerDirectory(app, { [ECompanyRole.Manager]: [Create] });
    const manager = await registerAt(app, hoanLong, [CompanyRole.MANAGER]);

    const kept = await call(manager, [
      'post',
      `/partners/${partner.id}/aliases`,
      { name: 'Minh An' },
    ]);
    const edited = await call(manager, ['patch', `/partners/${partner.id}`, { name: 'Minh An' }]);

    expect(kept.status).toBe(200);
    expect(partnerWithSavedAliasSchema.parse(kept.data)).toMatchObject({
      aliases: ['Minh An'],
      savedAlias: 'Minh An',
    });
    expect([edited.status, edited.code]).toEqual([403, EApiErrorCode.PermissionDenied]);
  });

  it('finds partners by ID and account numbers, phones and emails with the Update cell (UC 4.1 bước 3)', async () => {
    const [bank] = bankSchema.array().parse((await call(accountant, ['get', '/banks'])).data);
    await call(accountant, [
      'patch',
      `/partners/${partner.id}`,
      { phone: '024 3888 0002', email: 'KeToan@MinhAn.vn' },
    ]);
    const person = partnerSchema.parse(
      (
        await call(accountant, [
          'post',
          '/partners',
          partnerBody({
            code: 'NCC-05',
            name: 'Trần Thị Hoa',
            kind: EPartnerKind.Individual,
            identityNo: '001090012345',
          }),
        ])
      ).data,
    );
    // QT-13.3 f: a number taken from a partner merged into this one. Set by hand: P0-T09 merges.
    await app.prisma.partner.update({
      where: { id: person.id },
      data: { otherIdentityNos: ['079090054321'] },
    });
    const requester = await registerAt(app, hoanLong, [CompanyRole.REQUESTER]);
    const manager = await registerAt(app, hoanLong, [CompanyRole.MANAGER]);
    const mindra = await createCompany(app, { code: 'MDR', name: 'Công ty Mindra' });
    const administrator = await registerAt(app, hoanLong, [CompanyRole.ACCOUNTANT]);
    await grantRole(app, administrator.user.id, mindra.id, CompanyRole.COMPANY_ADMIN);
    const found = async (as: ICompanyActor, words: string) => {
      const reply = await call(as, ['get', `/partners?q=${encodeURIComponent(words)}`]);
      expect(reply.status).toBe(200);
      return partnerListItemSchema
        .array()
        .parse(reply.data)
        .map(({ code, searchMatches }) => ({ code, searchMatches }));
    };
    const { BankAccount, Email, IdentityNo, Phone } = EPartnerSearchMatchField;
    const byAccount = {
      code: 'DT00125',
      searchMatches: [{ field: BankAccount, value: '0011004567890', bankName: bank?.shortName }],
    };

    await expect(found(accountant, '0011 0045 67890')).resolves.toEqual([byAccount]);
    await expect(found(requester, '4567890')).resolves.toEqual([byAccount]);
    // Spaces, dots and dashes of a phone count for nothing, as in QT-21 b.
    await expect(found(accountant, '0243888')).resolves.toEqual([
      {
        code: 'DT00125',
        searchMatches: [{ field: Phone, value: '024 3888 0002', bankName: null }],
      },
    ]);
    // Saved in lower case (FIN-01 email rule); looked for in any case.
    await expect(found(accountant, 'KETOAN@minhan')).resolves.toEqual([
      {
        code: 'DT00125',
        searchMatches: [{ field: Email, value: 'ketoan@minhan.vn', bankName: null }],
      },
    ]);
    // A person's numbers stay masked in the list (QT-34 a), other ID numbers included.
    await expect(found(accountant, '001090012345')).resolves.toEqual([
      {
        code: 'NCC-05',
        searchMatches: [{ field: IdentityNo, value: '********2345', bankName: null }],
      },
    ]);
    await expect(found(accountant, '079090054321')).resolves.toEqual([
      {
        code: 'NCC-05',
        searchMatches: [{ field: IdentityNo, value: '********4321', bankName: null }],
      },
    ]);
    // View alone, or an administrator (QT-34 b), finds none of them.
    for (const as of [manager, administrator]) {
      for (const words of ['0011004567890', '0243888', 'ketoan@', '001090012345']) {
        await expect(found(as, words)).resolves.toEqual([]);
      }
    }
    // The fields every reader searches still find the partner, with nothing to explain.
    await expect(found(manager, 'vat tu')).resolves.toEqual([
      { code: 'DT00125', searchMatches: [] },
    ]);
  });

  it('refuses an administrator any write, even with the accountant role at the working company', async () => {
    const mindra = await createCompany(app, { code: 'MDR', name: 'Công ty Mindra' });
    const both = await registerAt(app, hoanLong, [CompanyRole.ACCOUNTANT]);
    await grantRole(app, both.user.id, mindra.id, CompanyRole.COMPANY_ADMIN);

    const read = await call(both, ['get', '/partners']);
    const created = await call(both, [
      'post',
      '/partners',
      partnerBody({ code: null, name: 'Mới' }),
    ]);
    const edited = await call(both, ['patch', `/partners/${partner.id}`, { name: 'Minh An' }]);
    const imported = await call(both, [
      'post',
      '/partner-imports',
      { fileName: 'DanhBa.xlsx', rows: [] },
    ]);
    const resolved = await call(both, [
      'post',
      `/partner-import-rows/${randomUUID()}/resolve`,
      { action: 'SKIP' },
    ]);
    const session = sessionUserSchema.parse((await call(both, ['get', '/auth/me'])).data);
    const signedIn = loginResultSchema.parse((await signIn(app, both.user.email)).data);

    expect(read.status).toBe(200);
    expect([created.status, created.code]).toEqual([403, EApiErrorCode.PermissionDenied]);
    expect([edited.status, imported.status, resolved.status]).toEqual([403, 403, 403]);
    const refused = { reason: EAuditRejectionReason.AdministratorRole };
    expect(await rejections()).toMatchObject([
      { after: { attempted: 'FIN-03.create', ...refused } },
      { after: { attempted: 'FIN-03.update', ...refused } },
      { after: { attempted: 'FIN-03.create', ...refused } },
      { after: { attempted: 'FIN-03.create', ...refused } },
    ]);
    // FIN-03 §1 in the session as well, so the pages hide the buttons the server refuses, and
    // say why when one is opened all the same (UC 4.2 1a).
    for (const { permissions, isAdministrator } of [session, signedIn.user]) {
      expect(permissions).toContain('FIN-03.view');
      expect(permissions.filter((code) => /^FIN-03\.(create|update|delete)$/.test(code))).toEqual(
        [],
      );
      expect(isAdministrator).toBe(true);
    }
    const accountantSession = sessionUserSchema.parse(
      (await call(accountant, ['get', '/auth/me'])).data,
    );
    expect(accountantSession.isAdministrator).toBe(false);
  });

  it('refuses a page opened without its cell, one rejected line each time (FIN-01 NFR 11, UC 4.2 1a)', async () => {
    const cashier = await registerAt(app, hoanLong, [CompanyRole.CASHIER]);
    const manager = await registerAt(app, hoanLong, [CompanyRole.MANAGER]);
    const mindra = await createCompany(app, { code: 'MDR', name: 'Công ty Mindra' });
    const administrator = await registerAt(app, hoanLong, [CompanyRole.ACCOUNTANT]);
    await grantRole(app, administrator.user.id, mindra.id, CompanyRole.COMPANY_ADMIN);
    const detailPage = `/catalogs/partners/${partner.id}`;
    const editPage = `${detailPage}/edit`;
    const newPage = '/catalogs/partners/new';
    const open = (as: ICompanyActor, action: EPermissionAction, path: string): Promise<IReply> =>
      call(as, ['post', '/access/screen-checks', { module: EAuditModule.Fin03, action, path }]);

    const refused = [
      await open(cashier, View, detailPage),
      await open(manager, Create, newPage),
      await open(manager, Update, editPage),
      await open(administrator, Update, editPage),
      await open(administrator, Update, editPage),
    ];
    const opened = [
      await open(manager, View, detailPage),
      await open(administrator, View, detailPage),
    ];

    expect(refused.map(({ status, code }) => [status, code])).toEqual(
      Array(refused.length).fill([403, EApiErrorCode.PermissionDenied]),
    );
    expect(opened.map(({ status }) => status)).toEqual([204, 204]);
    const { MissingPermission, AdministratorRole } = EAuditRejectionReason;
    const line = (
      as: ICompanyActor,
      path: string,
      attempted: string,
      reason: EAuditRejectionReason,
    ) => ({ actorId: as.user.id, companyId: hoanLong.id, after: { path, attempted, reason } });
    expect(await rejections()).toEqual([
      line(cashier, detailPage, 'FIN-03.view', MissingPermission),
      line(manager, newPage, 'FIN-03.create', MissingPermission),
      line(manager, editPage, 'FIN-03.update', MissingPermission),
      line(administrator, editPage, 'FIN-03.update', AdministratorRole),
      line(administrator, editPage, 'FIN-03.update', AdministratorRole),
    ]);
  });

  it('tells the pages the directory cells each one holds, for them to show those buttons only (UC 4.3 bước 4, QT-19 c to e)', async () => {
    const manager = await registerAt(app, hoanLong, [CompanyRole.MANAGER]);
    const requester = await registerAt(app, hoanLong, [CompanyRole.REQUESTER]);
    const cellsOf = async (as: ICompanyActor) => {
      const { permissions, isAdministrator } = sessionUserSchema.parse(
        (await call(as, ['get', '/auth/me'])).data,
      );
      const cells = permissions.filter((code) => code.startsWith('FIN-03.')).sort();
      return { cells, isAdministrator };
    };

    await expect(cellsOf(manager)).resolves.toEqual({
      cells: ['FIN-03.view'],
      isAdministrator: false,
    });
    // Update without Delete: "Sửa" and "Thêm tài khoản", not "Ngừng dùng" or "Xóa".
    await expect(cellsOf(requester)).resolves.toEqual({
      cells: ['FIN-03.update', 'FIN-03.view'],
      isAdministrator: false,
    });
    await expect(cellsOf(accountant)).resolves.toEqual({
      cells: ['FIN-03.create', 'FIN-03.delete', 'FIN-03.export', 'FIN-03.update', 'FIN-03.view'],
      isAdministrator: false,
    });
  });

  it('refuses a write that names another working company (FIN-01 QT-08 d, e)', async () => {
    const reply = await app.api.post('/partners', {
      token: accountant.accessToken,
      companyId: randomUUID(),
      body: partnerBody({ code: null, name: 'Mới' }),
    });

    expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.WorkingCompanyChanged]);
    expect(await app.prisma.partner.count()).toBe(1);
  });

  it('keeps the steps of a code change by role: opening a request needs no cell (QT-24.2 f)', async () => {
    const sent = await call(accountant, [
      'post',
      `/partners/${partner.id}/code-changes`,
      { newCode: 'NCC-01', reason: 'Khớp mã bên MISA' },
    ]);
    const cashier = await registerAt(app, hoanLong, [CompanyRole.CASHIER]);
    const { id } = z.object({ id: z.uuid() }).parse(sent.data);

    expect(sent.status).toBe(201);
    expect((await call(cashier, ['get', `/partner-code-changes/${id}`])).status).toBe(200);
  });
});
