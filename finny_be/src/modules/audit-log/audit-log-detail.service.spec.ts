import {
  composePermissionCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditRecordAccess,
  EAuditSource,
  EPermissionAction,
  EUserRole,
} from '@finny/shared';
import { NotFoundException } from '@nestjs/common';
import { PiiCipherService } from '../../common/crypto/pii-cipher.service';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogReadService } from './audit-log-read.service';

const HL = 'company-hl';
const MD = 'company-md';
const USER: IAuthUser = {
  id: 'viewer',
  email: 'viewer@example.com',
  role: EUserRole.User,
  mustChangePassword: false,
  activeCompanyId: HL,
  hasResigned: false,
  sessionId: 'session-1',
};
const view = (module: EAuditModule): string =>
  composePermissionCode(module, EPermissionAction.View);

const LINE = {
  seq: 10245,
  occurredAt: new Date('2027-01-06T01:05:12.000Z'),
  companyId: null as string | null,
  relatedCompanyIds: [] as string[],
  actorId: 'user-1',
  runBy: null,
  action: EAuditAction.Update as string,
  module: EAuditModule.Fin03 as string | null,
  objectType: EAuditObjectType.Partner as string,
  objectId: 'partner-1' as string | null,
  objectLabel: 'DT00125 Công ty Minh An' as string | null,
  before: { paymentTermDays: 30 } as Record<string, unknown> | null,
  after: { paymentTermDays: 45 } as Record<string, unknown> | null,
  ip: '113.190.25.14',
  userAgent: 'Chrome trên Windows',
  traceId: '2b6e0d94',
  source: EAuditSource.User,
  actor: { name: 'Kế toán trưởng' },
  company: null as { name: string; shortName: string | null } | null,
};

interface IWorld {
  line?: typeof LINE | null;
  /** The cells the viewer holds, by company. */
  cells?: Record<string, string[]>;
  partnerExists?: boolean;
}

const serviceOver = ({ line = LINE, cells = {}, partnerExists = true }: IWorld = {}) => {
  const asked: (string | null)[] = [];
  const prisma = {
    auditLog: {
      // As the database: `seq` is a 32-bit integer, and any other number is an error.
      findUnique: ({ where: { seq } }: { where: { seq: number } }) =>
        Number.isInteger(seq) && seq <= 2_147_483_647
          ? Promise.resolve(line)
          : Promise.reject(new Error('Value out of range for the type integer')),
    },
    company: {
      findMany: ({ where }: { where: { id: { in: string[] } } }) =>
        Promise.resolve(
          where.id.in.includes(HL) ? [{ name: 'Hoàn Long JSC', shortName: 'Hoàn Long' }] : [],
        ),
    },
    user: { findUnique: () => Promise.resolve({ name: 'Kế toán trưởng' }) },
    partner: {
      findUnique: () =>
        Promise.resolve(partnerExists ? { code: 'DT00125', name: 'Minh An' } : null),
    },
  } as unknown as PrismaService;
  const permissions = {
    findCompaniesWithCell: () => Promise.resolve(new Map([[USER.id, new Set([HL])]])),
    findHeld: (_userId: string, companyId: string | null) => {
      asked.push(companyId);
      return Promise.resolve(cells[companyId ?? ''] ?? []);
    },
  } as unknown as PermissionsService;
  const cipher = {
    decrypt: () => {
      throw new Error('This is not an encrypted value');
    },
  } as unknown as PiiCipherService;
  return { service: new AuditLogReadService(prisma, permissions, cipher), asked };
};

describe('AuditLogReadService.findOne (FIN-21 UC-02 step 5)', () => {
  it('answers every field of the line but its hash, with the comparison table', async () => {
    const { service } = serviceOver({ cells: { [HL]: [view(EAuditModule.Fin03)] } });

    const detail = await service.findOne(USER, 10245);

    expect(detail).toEqual({
      seq: 10245,
      occurredAt: '2027-01-06T01:05:12.000Z',
      companyId: null,
      companyName: null,
      relatedCompanyNames: [],
      actorId: 'user-1',
      actorName: 'Kế toán trưởng',
      action: 'UPDATE',
      module: 'FIN-03',
      objectType: 'PARTNER',
      objectId: 'partner-1',
      objectLabel: 'DT00125 Công ty Minh An',
      ip: '113.190.25.14',
      userAgent: 'Chrome trên Windows',
      traceId: '2b6e0d94',
      source: 'USER',
      values: [{ key: 'paymentTermDays', before: 30, after: 45, isChanged: true }],
      areValuesHidden: false,
      recordAccess: EAuditRecordAccess.Open,
    });
    expect(detail).not.toHaveProperty('hash');
  });

  it('hides the values from a viewer without the View cell of the module of the line (E5)', async () => {
    const { service } = serviceOver({ cells: { [HL]: [view(EAuditModule.Fin21)] } });

    const detail = await service.findOne(USER, 10245);

    expect(detail).toMatchObject({
      values: null,
      areValuesHidden: true,
      actorName: 'Kế toán trưởng',
      objectLabel: 'DT00125 Công ty Minh An',
      recordAccess: EAuditRecordAccess.Forbidden,
    });
  });

  it('judges a shared line at the working company, a line of a company at that company (QT-11 a)', async () => {
    const shared = serviceOver({ cells: { [HL]: [view(EAuditModule.Fin03)] } });
    await shared.service.findOne(USER, 10245);
    expect(shared.asked).toEqual([HL]);

    const owned = serviceOver({
      line: { ...LINE, companyId: HL, company: { name: 'Hoàn Long JSC', shortName: 'Hoàn Long' } },
      cells: { [MD]: [view(EAuditModule.Fin03)] },
    });
    const detail = await owned.service.findOne({ ...USER, activeCompanyId: MD }, 10245);
    expect(owned.asked).toEqual([HL]);
    expect(detail.areValuesHidden).toBe(true);
  });

  it('shows the values of a line that names no module to whoever reads the log (issue #135, choice A)', async () => {
    const { service } = serviceOver({
      line: {
        ...LINE,
        module: null,
        action: EAuditAction.RetentionPurge,
        objectType: EAuditObjectType.Screen,
        objectId: null,
        objectLabel: null,
        before: null,
        after: { table: 'audit_logs', count: 3 },
      },
    });

    const detail = await service.findOne(USER, 10245);

    expect(detail.areValuesHidden).toBe(false);
    expect(detail.values).toHaveLength(2);
    expect(detail.recordAccess).toBe(EAuditRecordAccess.None);
  });

  it('has no table for a login (A2)', async () => {
    const { service } = serviceOver({
      line: {
        ...LINE,
        action: EAuditAction.Login,
        module: null,
        objectType: EAuditObjectType.User,
        objectId: null,
        objectLabel: null,
        before: null,
        after: null,
      },
    });

    const detail = await service.findOne(USER, 10245);

    expect(detail).toMatchObject({ values: null, areValuesHidden: false });
  });

  it('says the record was deleted for a line "Xóa", and for a record that is gone (A4)', async () => {
    const cells = { [HL]: [view(EAuditModule.Fin03)] };
    const deletion = serviceOver({
      line: { ...LINE, action: EAuditAction.Delete, after: null },
      cells,
    });
    const gone = serviceOver({ cells, partnerExists: false });

    expect((await deletion.service.findOne(USER, 10245)).recordAccess).toBe(
      EAuditRecordAccess.Deleted,
    );
    expect((await gone.service.findOne(USER, 10245)).recordAccess).toBe(EAuditRecordAccess.Deleted);
  });

  it('names the companies a user account held a role at (row 2a)', async () => {
    const { service } = serviceOver({
      line: { ...LINE, objectType: EAuditObjectType.User, relatedCompanyIds: [HL] },
    });

    expect((await service.findOne(USER, 10245)).relatedCompanyNames).toEqual(['Hoàn Long']);
  });

  it('answers a line of a company the viewer may not see as a line that does not exist (A1)', async () => {
    const hidden = serviceOver({
      line: { ...LINE, companyId: MD, company: { name: 'Mindra', shortName: null } },
    });
    const missing = serviceOver({ line: null });

    await expect(hidden.service.findOne(USER, 10245)).rejects.toBeInstanceOf(NotFoundException);
    await expect(missing.service.findOne(USER, 10245)).rejects.toBeInstanceOf(NotFoundException);
  });

  it.each([0, -1, 2_147_483_648, 1.5])('answers %s as the number of no line', async (seq) => {
    const { service } = serviceOver({
      line: null,
      cells: {},
    });
    const reading = service.findOne(USER, seq);

    await expect(reading).rejects.toBeInstanceOf(NotFoundException);
  });
});
