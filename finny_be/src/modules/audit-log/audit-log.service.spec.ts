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
    user: { findUnique: () => Promise.resolve({ name: 'Ada' }) },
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
      // The label of the record is looked up before the line is shaped.
      user: { findUnique: () => Promise.resolve(null) },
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

describe('AuditLogService.record: the label of the record (FIN-21 US-02, D3)', () => {
  interface IWrittenLine {
    objectId: string | null;
    objectLabel: string | null;
    hash: string;
  }

  /** A transaction that numbers the lines from 1 and keeps what was written. */
  const recordingTx = (
    partner: { code: string; name: string } | null,
  ): { tx: Prisma.TransactionClient; written: IWrittenLine[]; steps: string[] } => {
    const written: IWrittenLine[] = [];
    const steps: string[] = [];
    const tx = {
      partner: {
        findUnique: () => {
          steps.push('label');
          return Promise.resolve(partner);
        },
      },
      auditLogHead: {
        update: ({ data }: { data: { lastSeq?: { increment: number } } }) => {
          steps.push('head');
          return Promise.resolve({ lastSeq: data.lastSeq?.increment ?? 0, lastHash: '' });
        },
      },
      auditLog: {
        createMany: ({ data }: { data: IWrittenLine[] }) => {
          written.push(...data);
          return Promise.resolve({ count: data.length });
        },
      },
    } as unknown as Prisma.TransactionClient;
    return { tx, written, steps };
  };

  const service = new AuditLogService(
    {} as PrismaService,
    { encrypt: (value: string) => value } as unknown as PiiCipherService,
  );
  const PARTNER_LINE: IAuditEntry = {
    action: EAuditAction.Update,
    module: EAuditModule.Fin03,
    objectType: EAuditObjectType.Partner,
    objectId: 'partner-1',
    companyId: null,
    before: { paymentTermDays: 30 },
    after: { paymentTermDays: 45 },
  };

  it('keeps the code and the name the record has when the line is written', async () => {
    const { tx, written } = recordingTx({ code: 'DT00125', name: 'Công ty Minh An' });

    await service.record(tx, CONTEXT, PARTNER_LINE);

    expect(written).toHaveLength(1);
    expect(written[0]?.objectLabel).toBe('DT00125 Công ty Minh An');
  });

  it('reads the label before it takes the lock of the head row', async () => {
    const { tx, steps } = recordingTx({ code: 'DT00125', name: 'Công ty Minh An' });

    await service.record(tx, CONTEXT, PARTNER_LINE);

    expect(steps.slice(0, 2)).toEqual(['label', 'head']);
  });

  it('names a deleted record by the values it had', async () => {
    const { tx, written } = recordingTx(null);

    await service.record(tx, CONTEXT, {
      ...PARTNER_LINE,
      action: EAuditAction.Delete,
      before: { code: 'DT00125', name: 'Công ty Minh An' },
      after: null,
    });

    expect(written[0]?.objectLabel).toBe('DT00125 Công ty Minh An');
  });

  it('leaves the label empty for a line about no record', async () => {
    const { tx, written } = recordingTx(null);

    await service.record(tx, CONTEXT, {
      action: EAuditAction.Login,
      objectType: EAuditObjectType.User,
      companyId: null,
    });

    expect(written[0]?.objectLabel).toBeNull();
  });

  it('leaves the hash of the line as it is without the label', async () => {
    const named = recordingTx({ code: 'DT00125', name: 'Công ty Minh An' });
    const unnamed = recordingTx(null);
    jest.useFakeTimers().setSystemTime(new Date('2027-01-06T01:05:12.000Z'));

    await service.record(named.tx, CONTEXT, PARTNER_LINE);
    await service.record(unnamed.tx, CONTEXT, PARTNER_LINE);
    jest.useRealTimers();

    expect(named.written[0]?.hash).toBe(unnamed.written[0]?.hash);
  });
});
