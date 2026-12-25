import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditRejectionReason,
  EPermissionAction,
  IScreenCheckInput,
  IWorkingCompany,
  PERMISSION_CATALOGUE,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { SCREEN_CHECK_LIMIT } from '../src/modules/auth/guards/screen-check-throttler.guard';
import { allow, createCompany, grantRole, ICompanyActor, registerAt } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { allowPartnerDirectory } from './support/partners';
import { answerOf, createEmployed, openSessionOf, resign } from './support/resigned';

const { Fin03 } = EAuditModule;
const { View, Create } = EPermissionAction;
const LIMIT = SCREEN_CHECK_LIMIT;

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

  it('R55 limits each person, not the address they share, and logs nothing past the limit', async () => {
    const [cashier, colleague] = [
      await registerAt(app, hoanLong, [CompanyRole.CASHIER]),
      await registerAt(app, hoanLong, [CompanyRole.CASHIER]),
    ];
    const page = { module: Fin03, action: View, path: '/partners' };
    const replies: IReply[] = [];
    for (let count = 0; count < LIMIT; count += 1) {
      replies.push(await check(cashier, page));
    }

    const pastLimit = await check(cashier, page);
    const fromColleague = await check(colleague, page);

    const denied = [403, EApiErrorCode.PermissionDenied];
    expect(replies.map(answerOf)).toEqual(replies.map(() => denied));
    expect(answerOf(pastLimit)).toEqual([429, EApiErrorCode.RateLimited]);
    expect(answerOf(fromColleague)).toEqual(denied);
    expect(await rejections()).toHaveLength(LIMIT + 1);
  });

  describe('someone who resigned everywhere (QT-43.4 e)', () => {
    const cells = Object.values(EAuditModule).flatMap((module) =>
      PERMISSION_CATALOGUE[module].map((action): [EAuditModule, EPermissionAction] => [
        module,
        action,
      ]),
    );
    const checkCell = (token: string, [module, action]: [EAuditModule, EPermissionAction]) =>
      app.api.post('/access/screen-checks', { token, body: { module, action, path: '/anything' } });

    it('R53 is refused every cell there is, by a new session and by one opened before', async () => {
      await allow(app, CompanyRole.CHIEF_ACCOUNTANT, cells);
      expect(cells.length).toBeGreaterThan(30);
      // Each person asks for ten cells, three times: as many as the limit of a minute.
      for (let from = 0; from < cells.length; from += LIMIT / 3) {
        const some = cells.slice(from, from + LIMIT / 3);
        const person = await createEmployed(app, hoanLong, CompanyRole.CHIEF_ACCOUNTANT);
        const older = await openSessionOf(app, person);
        for (const cell of some) {
          expect((await checkCell(older.token, cell)).status).toBe(204);
        }
        await resign(app, person.id);
        const recent = await openSessionOf(app, person);
        const sessions = () =>
          app.prisma.session.findMany({
            where: { userId: person.id },
            select: { id: true, activeCompanyId: true, endedAt: true },
            orderBy: { createdAt: 'asc' },
          });
        const before = await sessions();
        const lines = await app.prisma.auditLog.count();

        for (const { token } of [older, recent]) {
          for (const cell of some) {
            const reply = await checkCell(token, cell);
            expect(answerOf(reply)).toEqual([403, EApiErrorCode.PermissionDenied]);
            expect(reply.data).toBeUndefined();
          }
        }

        expect(await sessions()).toEqual(before);
        expect(await app.prisma.auditLog.count()).toBe(lines + 2 * some.length);
      }
      const reasons = (await rejections()).map(({ after }) => (after as { reason: string }).reason);
      expect(new Set(reasons)).toEqual(new Set([EAuditRejectionReason.MissingPermission]));
    });

    it('R54 answers 400 to a cell or an address that is not one, and logs nothing', async () => {
      const person = await createEmployed(app, hoanLong, CompanyRole.ACCOUNTANT);
      const { token } = await openSessionOf(app, person);
      await resign(app, person.id);

      const bodies = [
        { module: Fin03, action: EPermissionAction.Post, path: '/partners' },
        { module: Fin03, action: View, path: '/partners?q=An' },
        { module: Fin03, action: View, path: 'partners' },
        { module: Fin03, action: View, path: `/${'a'.repeat(512)}` },
        { module: 'FIN-99', action: View, path: '/partners' },
        {},
      ];
      const replies = [];
      for (const body of bodies) {
        replies.push(await app.api.post('/access/screen-checks', { token, body }));
      }

      expect(replies.map(({ status }) => status)).toEqual(bodies.map(() => 400));
      expect(await rejections()).toEqual([]);
    });
  });
});
