import { EAuditAction, EAuditObjectType, EUserRole, IAuditLogQuery } from '@finny/shared';
import { PiiCipherService } from '../../common/crypto/pii-cipher.service';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogReadService, IAuditLogDbRow } from './audit-log-read.service';

const USER: IAuthUser = {
  id: 'viewer',
  email: 'viewer@example.com',
  role: EUserRole.User,
  mustChangePassword: false,
  activeCompanyId: 'company-hl',
  hasResigned: false,
  sessionId: 'session-1',
};
const QUERY: IAuditLogQuery & { page: number; limit: number } = {
  page: 1,
  limit: 50,
  from: '2027-01-06',
  to: '2027-01-12',
};
const ROW: IAuditLogDbRow = {
  seq: 10245,
  occurredAt: new Date('2027-01-06T01:05:12.000Z'),
  companyId: 'company-hl',
  companyName: 'Công ty cổ phần Hoàn Long',
  companyShortName: 'Hoàn Long',
  actorId: 'user-1',
  actorName: 'Nguyễn Văn A',
  runBy: null,
  action: EAuditAction.Update,
  module: 'FIN-03',
  objectType: EAuditObjectType.Partner,
  objectId: 'partner-1',
  objectLabel: 'DT00125 Công ty Minh An',
};

const serviceOver = (
  rows: IAuditLogDbRow[],
  partner: { code: string; name: string } | null = null,
): AuditLogReadService => {
  const answers: unknown[] = [rows, [{ total: BigInt(rows.length) }]];
  const prisma = {
    $queryRaw: () => Promise.resolve(answers.shift()),
    partner: { findUnique: () => Promise.resolve(partner) },
  } as unknown as PrismaService;
  const permissions = {
    findCompaniesWithCell: () => Promise.resolve(new Map([[USER.id, new Set(['company-hl'])]])),
  } as unknown as PermissionsService;
  return new AuditLogReadService(prisma, permissions, {} as PiiCipherService);
};

describe('AuditLogReadService.findPage (FIN-21 UC-02 step 2)', () => {
  it('answers a line with the short name of its company, who acted and the label of its record', async () => {
    const page = await serviceOver([ROW]).findPage(USER, QUERY);

    expect(page.meta).toMatchObject({ page: 1, limit: 50, total: 1 });
    expect(page.items).toEqual([
      {
        seq: 10245,
        occurredAt: '2027-01-06T01:05:12.000Z',
        companyId: 'company-hl',
        companyName: 'Hoàn Long',
        actorId: 'user-1',
        actorName: 'Nguyễn Văn A',
        action: 'UPDATE',
        module: 'FIN-03',
        objectType: 'PARTNER',
        objectId: 'partner-1',
        objectLabel: 'DT00125 Công ty Minh An',
      },
    ]);
  });

  it('leaves the company and the actor empty for a shared line the system wrote', async () => {
    const line = { ...ROW, companyId: null, companyName: null, companyShortName: null };
    const page = await serviceOver([{ ...line, actorId: null, actorName: null }]).findPage(
      USER,
      QUERY,
    );

    expect(page.items[0]).toMatchObject({ companyName: null, actorName: null });
  });

  it('names who ran an administration command in place of the actor', async () => {
    const line = { ...ROW, actorId: null, actorName: null, runBy: 'Trưởng nhóm, văn bản 05/2027' };
    const page = await serviceOver([line]).findPage(USER, QUERY);

    expect(page.items[0]?.actorName).toBe('Trưởng nhóm, văn bản 05/2027');
  });

  it('names the record of a line written before labels by the name it has now', async () => {
    const page = await serviceOver([{ ...ROW, objectLabel: null }], {
      code: 'DT00125',
      name: 'Công ty Minh An Phát',
    }).findPage(USER, QUERY);

    expect(page.items[0]?.objectLabel).toBe('DT00125 Công ty Minh An Phát');
  });

  it('refuses a range that runs backwards before it reads anything', async () => {
    const reading = serviceOver([ROW]).findPage(USER, { ...QUERY, from: '2027-01-13' });

    await expect(reading).rejects.toMatchObject({ code: 'AUDIT_LOG_RANGE_INVALID' });
  });
});
