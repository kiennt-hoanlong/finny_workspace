import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditRejectionReason,
  EPermissionAction,
  IScreenCheckInput,
  IWorkingCompany,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { createCompany, grantRole, ICompanyActor, registerAt } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { allowPartnerDirectory } from './support/partners';

const { Fin03 } = EAuditModule;
const { View, Create } = EPermissionAction;

describe('FIN-01 NFR 11: a page opened without its cell is refused and logged', () => {
  let app: ITestApp;
  let hoanLong: IWorkingCompany;

  const check = (as: ICompanyActor, body: IScreenCheckInput | object): Promise<IReply> =>
    app.api.post('/access/screen-checks', {
      token: as.accessToken,
      companyId: as.companyId,
      body,
    });

  const rejections = () =>
    app.prisma.auditLog.findMany({
      where: { action: EAuditAction.Rejected },
      select: { actorId: true, companyId: true, module: true, objectType: true, after: true },
      orderBy: { seq: 'asc' },
    });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    await allowPartnerDirectory(app);
    hoanLong = await createCompany(app, { code: 'HL', name: 'Công ty Hoàn Long' });
  });

  afterAll(() => app.close());

  it('refuses a page the user may not open, with one rejected line', async () => {
    const cashier = await registerAt(app, hoanLong, [CompanyRole.CASHIER]);

    const reply = await check(cashier, { module: Fin03, action: View, path: '/partners' });

    expect([reply.status, reply.code]).toEqual([403, EApiErrorCode.PermissionDenied]);
    expect(await rejections()).toEqual([
      {
        actorId: cashier.user.id,
        companyId: hoanLong.id,
        module: Fin03,
        objectType: EAuditObjectType.Screen,
        after: {
          path: '/partners',
          attempted: 'FIN-03.view',
          reason: EAuditRejectionReason.MissingPermission,
        },
      },
    ]);
  });

  it('passes a page the user may open, and logs nothing', async () => {
    const accountant = await registerAt(app, hoanLong, [CompanyRole.ACCOUNTANT]);

    const reply = await check(accountant, { module: Fin03, action: Create, path: '/partners/new' });

    expect(reply.status).toBe(204);
    expect(await rejections()).toEqual([]);
  });

  it("refuses an administrator the directory's write pages, not its reading ones (FIN-03 §1)", async () => {
    const mindra = await createCompany(app, { code: 'MDR', name: 'Công ty Mindra' });
    const both = await registerAt(app, hoanLong, [CompanyRole.ACCOUNTANT]);
    await grantRole(app, both.user.id, mindra.id, CompanyRole.COMPANY_ADMIN);

    const write = await check(both, { module: Fin03, action: Create, path: '/partners/new' });
    const read = await check(both, { module: Fin03, action: View, path: '/partners' });

    expect([write.status, read.status]).toEqual([403, 204]);
    expect(await rejections()).toMatchObject([
      {
        after: {
          path: '/partners/new',
          attempted: 'FIN-03.create',
          reason: EAuditRejectionReason.AdministratorRole,
        },
      },
    ]);
  });

  it('refuses a cell the module does not have and an address with a query, logging nothing', async () => {
    const accountant = await registerAt(app, hoanLong, [CompanyRole.ACCOUNTANT]);

    const replies = await Promise.all([
      check(accountant, { module: Fin03, action: EPermissionAction.Post, path: '/partners' }),
      check(accountant, { module: Fin03, action: View, path: '/partners?q=An' }),
      check(accountant, { module: Fin03, action: View, path: 'partners' }),
      check(accountant, { module: 'FIN-99', action: View, path: '/partners' }),
    ]);

    expect(replies.map(({ status }) => status)).toEqual([400, 400, 400, 400]);
    expect(await rejections()).toEqual([]);
  });
});
