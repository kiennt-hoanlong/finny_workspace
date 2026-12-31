import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditSource,
} from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PiiCipherService } from '../../common/crypto/pii-cipher.service';
import { composeSystemAuditContext } from '../../common/decorators/audit-context.decorator';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService, IAuditEntry } from './audit-log.service';

const CONTEXT: IAuditContext = composeSystemAuditContext(EAuditSource.Setup, 'Kỹ sư trực');
const ENTRY: IAuditEntry = {
  action: EAuditAction.Update,
  module: EAuditModule.Fin01,
  objectType: EAuditObjectType.User,
  objectId: 'user-1',
  companyId: null,
  before: { phone: '0901' },
  after: { phone: '0902' },
};

/** A transaction whose write of the head row fails with `error`. */
const failingTx = (error: Error): Prisma.TransactionClient =>
  ({
    auditLogHead: { update: () => Promise.reject(error) },
  }) as unknown as Prisma.TransactionClient;

describe('AuditLogService.record (FIN-21 UC 4.1 step 6a)', () => {
  const service = new AuditLogService(
    {} as PrismaService,
    { encrypt: (value: string) => value } as unknown as PiiCipherService,
  );

  it('answers AUDIT_LOG_WRITE_FAILED when the line cannot be written', async () => {
    const failure = service.record(failingTx(new Error('connection lost')), CONTEXT, ENTRY);

    await expect(failure).rejects.toBeInstanceOf(AppException);
    await expect(failure).rejects.toMatchObject({
      code: EApiErrorCode.AuditLogWriteFailed,
      status: HttpStatus.INTERNAL_SERVER_ERROR,
    });
  });

  it('lets a serialization failure through, so the transaction can run again', async () => {
    const collision = new Prisma.PrismaClientKnownRequestError('write conflict', {
      code: 'P2034',
      clientVersion: 'test',
    });

    await expect(service.record(failingTx(collision), CONTEXT, ENTRY)).rejects.toBe(collision);
  });
});

describe('AuditLogService.record: a login and a logout (FIN-21, rows 12 and 24)', () => {
  const service = new AuditLogService(
    {} as PrismaService,
    { encrypt: (value: string) => value } as unknown as PiiCipherService,
  );
  const recordedBy = async (entry: IAuditEntry): Promise<Record<string, unknown>> => {
    const createMany = jest.fn().mockResolvedValue({ count: 1 });
    const tx = {
      auditLogHead: { update: () => Promise.resolve({ lastSeq: 8, lastHash: 'h7' }) },
      auditLog: { createMany },
    } as unknown as Prisma.TransactionClient;
    await service.record(tx, { ...CONTEXT, source: EAuditSource.User, actorId: 'user-1' }, entry);
    const [{ data }] = createMany.mock.calls[0] as [{ data: Record<string, unknown>[] }];
    return data[0] ?? {};
  };

  it.each([EAuditAction.Login, EAuditAction.Logout])(
    '%s is shared, about no record and no module, whatever the caller passed',
    async (action) => {
      const line = await recordedBy({
        ...ENTRY,
        action,
        companyId: 'company-1',
        relatedCompanyIds: ['company-1'],
      });

      expect(line).toMatchObject({
        action,
        objectType: EAuditObjectType.User,
        actorId: 'user-1',
        companyId: null,
        relatedCompanyIds: [],
        module: null,
        objectId: null,
        seq: 8,
      });
      expect(line.before).toBe(Prisma.DbNull);
      expect(line.after).toBe(Prisma.DbNull);
    },
  );
});

describe('AuditLogService.findLastChange', () => {
  const service = new AuditLogService({} as PrismaService, {} as PiiCipherService);
  const query = {
    objectType: EAuditObjectType.FiscalYear,
    objectId: 'fy-1',
    companyId: 'hl',
    actions: [EAuditAction.Update, EAuditAction.Create],
  };

  it('reads the newest line of those actions about the record, at that company only', async () => {
    const findFirst = jest.fn().mockResolvedValue({
      occurredAt: new Date('2026-12-01T03:00:00.000Z'),
      actorId: 'u-1',
      before: { year: 2025 },
      actor: { name: 'Trần Thị B' },
    });
    const tx = { auditLog: { findFirst } } as unknown as Prisma.TransactionClient;

    await expect(service.findLastChange(tx, query)).resolves.toEqual({
      occurredAt: new Date('2026-12-01T03:00:00.000Z'),
      actorId: 'u-1',
      actorName: 'Trần Thị B',
      before: { year: 2025 },
    });
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          objectType: EAuditObjectType.FiscalYear,
          objectId: 'fy-1',
          companyId: 'hl',
          action: { in: [EAuditAction.Update, EAuditAction.Create] },
        },
        orderBy: { seq: 'desc' },
      }),
    );
  });

  it('FIN-02 US-04 E71 narrows the lines by what the record asks for', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const tx = { auditLog: { findFirst } } as unknown as Prisma.TransactionClient;
    const match = { after: { path: ['key'], equals: 'K' } };

    await service.findLastChange(tx, { ...query, match });

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ ...match, objectId: 'fy-1', companyId: 'hl' }) as unknown,
      }),
    );
  });

  it('answers nothing when the log has no such line', async () => {
    const tx = {
      auditLog: { findFirst: () => Promise.resolve(null) },
    } as unknown as Prisma.TransactionClient;

    await expect(service.findLastChange(tx, query)).resolves.toBeNull();
  });
});
