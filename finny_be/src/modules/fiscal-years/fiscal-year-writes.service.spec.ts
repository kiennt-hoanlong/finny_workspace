import {
  EApiErrorCode,
  EApprovalBlockedAction,
  EApprovalRequestKind,
  EApprovalTargetType,
  EAuditAction,
  EAuditObjectType,
  ELockStatus,
} from '@finny/shared';
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { UploadedFilesService } from '../../storage/uploaded-files.service';
import { PermissionsService } from '../access-control/permissions.service';
import { ApprovalsService } from '../approvals/approvals.service';
import { AuditLogService, IAuditEntry } from '../audit-log/audit-log.service';
import { WorkingCompanyService } from '../auth/working-company.service';
import { CatalogueUsageService } from '../journal/catalogue-usage.service';
import { UsersService } from '../users/users.service';
import { FiscalYearNoticesService } from './fiscal-year-notices.service';
import { FiscalYearReadsService } from './fiscal-year-reads.service';
import { FiscalYearWritesService } from './fiscal-year-writes.service';

const HL = 'hl';
const user = { id: 'ktt-1', activeCompanyId: HL } as IAuthUser;
const context = {} as IAuditContext;
const UPDATED_AT = '2026-12-01T03:00:00.000Z';

const day = (date: string): Date => new Date(`${date}T00:00:00Z`);

interface IPeriod {
  fiscalYearId: string;
  number: number;
  startDate: Date;
  status: ELockStatus;
  isPreLocked: boolean;
  lockEvents: number;
}

interface IYear {
  id: string;
  companyId: string;
  year: number;
  startDate: Date;
  endDate: Date;
  status: ELockStatus;
  taxNoticeNo: string | null;
  taxNoticeDate: Date | null;
  taxNoticeFileId: string | null;
  fsIssuedOn: Date | null;
  fsFileId: string | null;
  updatedAt: Date;
  policyChoices: number;
}

/** The few tables the service touches, kept in memory behind the calls it makes. */
class FakeDatabase {
  years: IYear[] = [];

  periods: IPeriod[] = [];

  firstPeriodStart: Date | null = null;

  private serial = 0;

  readonly fiscalYear = {
    findMany: ({ where }: { where: { companyId: string } }) =>
      Promise.resolve(
        this.years
          .filter((year) => year.companyId === where.companyId)
          .sort((a, b) => a.startDate.getTime() - b.startDate.getTime()),
      ),
    findUnique: ({ where }: { where: { id: string } }) => {
      const year = this.years.find((row) => row.id === where.id);
      return Promise.resolve(
        year
          ? {
              ...year,
              taxNoticeFile: null,
              fsFile: null,
              _count: { policyChoices: year.policyChoices },
              periods: this.periods
                .filter((period) => period.fiscalYearId === year.id)
                .map(({ status, lockEvents }) => ({ status, _count: { lockEvents } })),
            }
          : null,
      );
    },
    create: ({ data }: { data: Omit<IYear, 'id' | 'status' | 'updatedAt' | 'policyChoices'> }) => {
      this.serial += 1;
      const year: IYear = {
        ...data,
        id: `fy-${this.serial}`,
        status: ELockStatus.Open,
        updatedAt: new Date(),
        policyChoices: 0,
      };
      this.years.push(year);
      return Promise.resolve({ id: year.id });
    },
    update: ({ where, data }: { where: { id: string }; data: Partial<IYear> }) => {
      Object.assign(this.yearOf(where.id), data);
      return Promise.resolve();
    },
    delete: ({ where }: { where: { id: string } }) => {
      this.years = this.years.filter((year) => year.id !== where.id);
      return Promise.resolve();
    },
  };

  readonly accountingPeriod = {
    createMany: ({ data }: { data: Omit<IPeriod, 'lockEvents'>[] }) => {
      this.periods.push(...data.map((period) => ({ ...period, lockEvents: 0 })));
      return Promise.resolve();
    },
    updateMany: ({
      where,
      data,
    }: {
      where: { fiscalYearId: string; isPreLocked: boolean };
      data: Partial<IPeriod>;
    }) => {
      const found = this.periods.filter(
        (period) =>
          period.fiscalYearId === where.fiscalYearId && period.isPreLocked === where.isPreLocked,
      );
      found.forEach((period) => Object.assign(period, data));
      return Promise.resolve({ count: found.length });
    },
    deleteMany: ({ where }: { where: { fiscalYearId: string } }) => {
      this.periods = this.periods.filter((period) => period.fiscalYearId !== where.fiscalYearId);
      return Promise.resolve();
    },
  };

  readonly company = {
    findUnique: () => Promise.resolve({ firstPeriodStart: this.firstPeriodStart }),
    updateMany: ({ data }: { data: { firstPeriodStart: Date | null } }) => {
      this.firstPeriodStart = data.firstPeriodStart;
      return Promise.resolve({ count: 1 });
    },
  };

  yearOf(id: string): IYear {
    const year = this.years.find((row) => row.id === id);
    if (!year) {
      throw new Error(`No year ${id}`);
    }
    return year;
  }

  periodsOf(id: string): IPeriod[] {
    return this.periods.filter((period) => period.fiscalYearId === id);
  }

  /** A calendar year of twelve open periods, as a year saved earlier. */
  seed(year: number, rest: Partial<IYear> = {}): IYear {
    const row: IYear = {
      id: `fy-${year}`,
      companyId: HL,
      year,
      startDate: day(`${year}-01-01`),
      endDate: day(`${year}-12-31`),
      status: ELockStatus.Open,
      taxNoticeNo: null,
      taxNoticeDate: null,
      taxNoticeFileId: null,
      fsIssuedOn: null,
      fsFileId: null,
      updatedAt: new Date(UPDATED_AT),
      policyChoices: 0,
      ...rest,
    };
    this.years.push(row);
    for (let month = 1; month <= 12; month += 1) {
      this.periods.push({
        fiscalYearId: row.id,
        number: month,
        startDate: day(`${year}-${String(month).padStart(2, '0')}-01`),
        status: ELockStatus.Open,
        isPreLocked: false,
        lockEvents: 0,
      });
    }
    return row;
  }
}

describe('FiscalYearWritesService', () => {
  let db: FakeDatabase;
  const permissions = { holdsRole: jest.fn(), findRoleOfChange: jest.fn() };
  const auditLog = { record: jest.fn(), findLastChange: jest.fn() };
  const notices = { recordIssueDateFilled: jest.fn(), dispatch: jest.fn() };
  const files = { attach: jest.fn(), findRefs: jest.fn() };
  const approvals = { submit: jest.fn(), findPending: jest.fn() };
  const fileOwner = { uploadedById: 'ktt-1', companyId: HL, purpose: 'FISCAL_YEAR_DOCUMENT' };
  const reads = { findOne: jest.fn() };
  const usage = {
    yearHasEntry: jest.fn(),
    clearReconciliationOfYear: jest.fn(),
    deleteReconciliationOfYear: jest.fn(() =>
      Promise.resolve({ discrepancyCount: 0, reconciliationCount: 0 }),
    ),
  };
  /** What breaks the transactions to come, one each, once their work is done: nothing is kept. */
  let failures: Error[];
  let service: FiscalYearWritesService;

  const codeOf = async (promise: Promise<unknown>): Promise<string | undefined> => {
    try {
      await promise;
      return undefined;
    } catch (error) {
      if (error instanceof AppException) {
        return error.code;
      }
      throw error;
    }
  };
  /** Every field a refused save names, with its code. */
  const fieldsOf = async (promise: Promise<unknown>): Promise<string[]> => {
    try {
      await promise;
      return [];
    } catch (error) {
      if (error instanceof AppException) {
        return (error.fieldErrors ?? []).map(({ field, code }) => `${field}: ${code}`);
      }
      throw error;
    }
  };
  const entries = (): IAuditEntry[] =>
    (auditLog.record.mock.calls as [unknown, unknown, IAuditEntry | IAuditEntry[]][]).flatMap(
      ([, , entry]) => entry,
    );
  /** The company has a line of its own when its first period moves (FIN-01 mục 6 dòng 7). */
  const firstPeriodMove = (from: string | null, to: string): unknown =>
    expect.objectContaining({
      action: EAuditAction.Update,
      objectType: 'COMPANY',
      objectId: HL,
      before: { firstPeriodStart: from },
      after: { firstPeriodStart: to },
    });
  const create = (body: object) =>
    service.create(
      { year: 2025, startDate: '2025-01-01', endDate: '2025-12-31', ...body },
      user,
      context,
    );
  const update = (id: string, body: object) =>
    service.update(id, { expectedUpdatedAt: UPDATED_AT, ...body }, user, context);
  const remove = (id: string) => service.remove(id, UPDATED_AT, user, context);

  beforeEach(() => {
    jest.resetAllMocks();
    jest.useFakeTimers({ now: new Date('2026-12-17T03:00:00Z') });
    db = new FakeDatabase();
    permissions.holdsRole.mockResolvedValue(true);
    notices.recordIssueDateFilled.mockResolvedValue(['notice-1']);
    files.attach.mockResolvedValue(true);
    files.findRefs.mockResolvedValue([]);
    approvals.findPending.mockResolvedValue([]);
    approvals.submit.mockResolvedValue(['request-notice']);
    usage.yearHasEntry.mockResolvedValue(false);
    usage.clearReconciliationOfYear.mockResolvedValue(0);
    failures = [];
    service = new FiscalYearWritesService(
      {
        serializable: async <T>(work: (tx: FakeDatabase) => Promise<T>) => {
          const failure = failures.shift();
          const before = { years: db.years.map((row) => ({ ...row })), periods: [...db.periods] };
          const result = await work(db);
          if (failure) {
            Object.assign(db, before);
            throw failure;
          }
          return result;
        },
      } as unknown as PrismaService,
      reads as unknown as FiscalYearReadsService,
      files as unknown as UploadedFilesService,
      permissions as unknown as PermissionsService,
      {
        findById: () => Promise.resolve({ name: 'Hoàn Long' }),
      } as unknown as WorkingCompanyService,
      auditLog as unknown as AuditLogService,
      notices as unknown as FiscalYearNoticesService,
      { findOne: () => Promise.resolve({ name: 'Kế toán' }) } as unknown as UsersService,
      approvals as unknown as ApprovalsService,
      usage as unknown as CatalogueUsageService,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('opening a year', () => {
    it('H02: saves the first year, its periods and the first period of the company', async () => {
      await create({ firstPeriodStart: '2025-07-01' });

      const [year] = db.years;
      expect(year).toMatchObject({ year: 2025, companyId: HL, status: ELockStatus.Open });
      expect(db.periods.map(({ status, isPreLocked }) => [status, isPreLocked])).toEqual([
        ...Array.from({ length: 6 }, () => [ELockStatus.Locked, true]),
        ...Array.from({ length: 6 }, () => [ELockStatus.Open, false]),
      ]);
      expect(db.firstPeriodStart).toEqual(day('2025-07-01'));
      expect(entries()).toEqual([
        expect.objectContaining({
          action: EAuditAction.Create,
          before: null,
          after: expect.objectContaining({
            year: 2025,
            firstPeriodStart: '2025-07-01',
            periodCount: 12,
          }) as unknown,
        }),
        firstPeriodMove(null, '2025-07-01'),
      ]);
    });

    it('H03: a later year has twelve open periods and leaves the first period alone', async () => {
      db.seed(2025);
      db.firstPeriodStart = day('2025-07-01');

      await create({ year: 2026, startDate: '2026-01-01', endDate: '2026-12-31' });

      const added = db.years.find(({ year }) => year === 2026);
      expect(db.periodsOf(added?.id ?? '').map(({ status }) => status)).toEqual(
        Array.from({ length: 12 }, () => ELockStatus.Open),
      );
      expect(db.firstPeriodStart).toEqual(day('2025-07-01'));
    });

    it('H13: without the role the first period is the first of the year', async () => {
      permissions.holdsRole.mockResolvedValue(false);

      await create({});

      expect(db.firstPeriodStart).toEqual(day('2025-01-01'));
      expect(db.periods.every(({ isPreLocked }) => !isPreLocked)).toBe(true);
    });

    it('R29: without the role another first period is refused, nothing saved', async () => {
      permissions.holdsRole.mockResolvedValue(false);

      await expect(codeOf(create({ firstPeriodStart: '2025-07-01' }))).resolves.toBe(
        EApiErrorCode.FirstPeriodChiefAccountantOnly,
      );
      expect(db.years).toHaveLength(0);
      expect(auditLog.record).not.toHaveBeenCalled();
    });

    it('E10, H06: an unusual first year is saved only once it is confirmed', async () => {
      const unusual = { year: 2027, startDate: '2026-10-15', endDate: '2027-12-31' };

      await expect(codeOf(create(unusual))).resolves.toBe(
        EApiErrorCode.FirstFiscalYearConfirmationRequired,
      );
      expect(db.years).toHaveLength(0);

      await create({ ...unusual, isUnusualFirstYearConfirmed: true });

      expect(db.periods.map(({ number }) => number)).toEqual(
        Array.from({ length: 15 }, (_, index) => index + 1),
      );
    });

    it('M11: a wrong issue date is told before the question on an unusual first year', async () => {
      await expect(
        codeOf(
          create({
            year: 2025,
            startDate: '2025-01-01',
            endDate: '2025-09-30',
            fsIssuedOn: '2025-09-30',
          }),
        ),
      ).resolves.toBe(EApiErrorCode.FsIssuedOnInvalid);
    });

    it('US-02 E43: the dates, the first period and the issue date are told at once', async () => {
      const body = {
        year: 2026,
        endDate: '2025-08-31',
        firstPeriodStart: '2025-07-15',
        fsIssuedOn: '2030-01-01',
      };

      await expect(fieldsOf(create(body))).resolves.toEqual([
        `year: ${EApiErrorCode.FiscalYearEndMismatch}`,
        `endDate: ${EApiErrorCode.FirstFiscalYearEndNotQuarter}`,
        `firstPeriodStart: ${EApiErrorCode.FirstPeriodOutsideYear}`,
        `fsIssuedOn: ${EApiErrorCode.FsIssuedOnInvalid}`,
      ]);
      expect(db.years).toHaveLength(0);
      expect(db.periods).toHaveLength(0);
      expect(auditLog.record).not.toHaveBeenCalled();
    });

    it('US-02 E43: an end before the start is not told again as a wrong first period', async () => {
      await expect(fieldsOf(create({ endDate: '2024-12-31' }))).resolves.toEqual([
        `year: ${EApiErrorCode.FiscalYearEndMismatch}`,
        `endDate: ${EApiErrorCode.FiscalYearEndNotAfterStart}`,
      ]);
    });

    it('R07: a refused first year is refused before the question is asked', async () => {
      await expect(
        codeOf(create({ year: 2028, startDate: '2027-01-01', endDate: '2028-06-30' })),
      ).resolves.toBe(EApiErrorCode.FirstFiscalYearTooLong);
    });

    it('R01: a year the company has is refused, with nothing logged', async () => {
      db.seed(2025);

      await expect(codeOf(create({}))).resolves.toBe(EApiErrorCode.FiscalYearTaken);
      expect(auditLog.record).not.toHaveBeenCalled();
    });

    it('E03: the unique index answers 5a for the request that lost', async () => {
      const taken = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
        meta: { target: ['companyId', 'year'] },
      });
      jest.spyOn(db.fiscalYear, 'create').mockRejectedValue(taken);

      const error = await create({}).catch((caught: unknown) => caught);

      expect(error).toMatchObject({
        code: EApiErrorCode.FiscalYearTaken,
        mentions: ['Hoàn Long', '2025'],
      });
    });

    it('M5: another unique index is no 5a: its error goes on as it is', async () => {
      const other = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
        meta: { target: ['companyId', 'startDate'] },
      });
      jest.spyOn(db.accountingPeriod, 'createMany').mockRejectedValue(other);

      await expect(create({})).rejects.toBe(other);
    });

    it('H05: a file is attached only if the caller uploaded it and nothing holds it', async () => {
      await create({ taxNoticeNo: '12/TB-HL', taxNoticeFileId: 'file-1' });

      expect(files.attach).toHaveBeenCalledWith(db, ['file-1'], fileOwner);
      expect(db.years[0]).toMatchObject({ taxNoticeNo: '12/TB-HL', taxNoticeFileId: 'file-1' });
    });

    it('one file cannot be both the notice and the statements', async () => {
      await expect(
        codeOf(create({ taxNoticeFileId: 'file-1', fsIssuedOn: '2026-03-20', fsFileId: 'file-1' })),
      ).resolves.toBe(EApiErrorCode.FiscalYearFileNotAttachable);
    });
  });

  describe('editing a year', () => {
    it('H07: a new first period makes every period of the first year anew', async () => {
      const year = db.seed(2025);
      db.firstPeriodStart = day('2025-07-01');

      await update(year.id, { firstPeriodStart: '2025-04-01', taxNoticeNo: '12/TB-HL' });

      expect(db.periodsOf(year.id).map(({ isPreLocked }) => isPreLocked)).toEqual([
        ...Array.from({ length: 3 }, () => true),
        ...Array.from({ length: 9 }, () => false),
      ]);
      expect(db.firstPeriodStart).toEqual(day('2025-04-01'));
      expect(entries()).toEqual([
        expect.objectContaining({
          action: EAuditAction.Update,
          before: { taxNoticeNo: null, firstPeriodStart: '2025-07-01' },
          after: { taxNoticeNo: '12/TB-HL', firstPeriodStart: '2025-04-01' },
        }),
        firstPeriodMove('2025-07-01', '2025-04-01'),
      ]);
    });

    it('H08: a new year moves the periods, the first period back to the first of the year', async () => {
      const year = db.seed(2027);
      db.firstPeriodStart = day('2027-07-01');

      await update(year.id, { year: 2028, startDate: '2028-01-01', endDate: '2028-12-31' });

      const periods = db.periodsOf(year.id);
      expect(periods).toHaveLength(12);
      expect(periods[0]).toMatchObject({ startDate: day('2028-01-01'), isPreLocked: false });
      expect(db.firstPeriodStart).toEqual(day('2028-01-01'));
    });

    it('R14, R15: a year that no longer meets its neighbours is refused', async () => {
      const first = db.seed(2025);
      const second = db.seed(2026);

      await expect(codeOf(update(first.id, { endDate: '2025-09-30' }))).resolves.toBe(
        EApiErrorCode.FiscalYearGapWithNext,
      );
      await expect(codeOf(update(second.id, { startDate: '2026-04-01' }))).resolves.toBe(
        EApiErrorCode.FiscalYearGapWithPrevious,
      );
      expect(db.periods).toHaveLength(24);
    });

    it('H15, R30: a period locked once locks the dates and the first period, not the notice', async () => {
      const year = db.seed(2025);
      db.firstPeriodStart = day('2025-01-01');
      const [period] = db.periodsOf(year.id);
      if (period) {
        period.lockEvents = 1;
      }

      await expect(codeOf(update(year.id, { endDate: '2026-03-31', year: 2026 }))).resolves.toBe(
        EApiErrorCode.FiscalYearFieldLocked,
      );
      await expect(codeOf(update(year.id, { firstPeriodStart: '2025-07-01' }))).resolves.toBe(
        EApiErrorCode.FiscalYearFieldLocked,
      );
      await update(year.id, { taxNoticeNo: '12/TB-HL', endDate: '2025-12-31' });

      expect(db.yearOf(year.id).taxNoticeNo).toBe('12/TB-HL');
      expect(db.periodsOf(year.id)[0]?.lockEvents).toBe(1);
    });

    it('M11: on an edit too, a wrong issue date is told before the question', async () => {
      const year = db.seed(2025);

      await expect(
        codeOf(update(year.id, { endDate: '2025-09-30', fsIssuedOn: '2025-09-30' })),
      ).resolves.toBe(EApiErrorCode.FsIssuedOnInvalid);
    });

    it('US-02 H37, E41: wrong dates and a wrong issue date are told at once', async () => {
      db.seed(2025);
      const year = db.seed(2026);

      await expect(
        fieldsOf(update(year.id, { startDate: '2026-02-01', fsIssuedOn: '2030-01-01' })),
      ).resolves.toEqual([
        `startDate: ${EApiErrorCode.FiscalYearGapWithPrevious}`,
        `endDate: ${EApiErrorCode.FiscalYearNotTwelveMonths}`,
        `fsIssuedOn: ${EApiErrorCode.FsIssuedOnInvalid}`,
      ]);
    });

    it('US-02 R59: a wrong end and an issue date taken off are told at once', async () => {
      const year = db.seed(2025, { fsIssuedOn: day('2026-02-01') });

      await expect(
        fieldsOf(update(year.id, { endDate: '2025-08-31', fsIssuedOn: null })),
      ).resolves.toEqual([
        `endDate: ${EApiErrorCode.FirstFiscalYearEndNotQuarter}`,
        `fsIssuedOn: ${EApiErrorCode.FsIssuedOnCannotClear}`,
      ]);
      expect(auditLog.record).not.toHaveBeenCalled();
      // Refused before anything goes: the lines of a reconciliation stay with the periods.
      expect(usage.clearReconciliationOfYear).not.toHaveBeenCalled();
      expect(db.periodsOf(year.id)).toHaveLength(12);
    });

    it('M13: a file the year holds as its notice is not its statements too, nor the reverse', async () => {
      const withNotice = db.seed(2025, { taxNoticeFileId: 'file-1' });
      const withStatements = db.seed(2026, { fsIssuedOn: day('2026-12-01'), fsFileId: 'file-2' });
      db.yearOf(withStatements.id).endDate = day('2026-11-30');

      await expect(
        codeOf(update(withNotice.id, { fsIssuedOn: '2026-03-20', fsFileId: 'file-1' })),
      ).resolves.toBe(EApiErrorCode.FiscalYearFileNotAttachable);
      await expect(codeOf(update(withStatements.id, { taxNoticeFileId: 'file-2' }))).resolves.toBe(
        EApiErrorCode.FiscalYearFileNotAttachable,
      );
      expect(db.yearOf(withNotice.id).fsFileId).toBeNull();
      expect(db.yearOf(withStatements.id).taxNoticeFileId).toBeNull();
      expect(files.attach).not.toHaveBeenCalled();
    });

    it('an edit that leaves the dates alone keeps the periods as they are', async () => {
      const year = db.seed(2025);
      const deleteMany = jest.spyOn(db.accountingPeriod, 'deleteMany');

      await update(year.id, { taxNoticeDate: '2025-07-15' });

      expect(deleteMany).not.toHaveBeenCalled();
    });

    it('E13: a year saved since the form read it names who changed it, their role and when', async () => {
      const year = db.seed(2025);
      auditLog.findLastChange.mockResolvedValue({
        occurredAt: new Date('2026-12-01T03:00:00.000Z'),
        actorId: 'ktt-2',
        actorName: 'Trần Thị B',
        before: { taxNoticeNo: null },
      });
      permissions.findRoleOfChange.mockResolvedValue('CHIEF_ACCOUNTANT');

      const changed = await service
        .update(year.id, { expectedUpdatedAt: '2026-11-30T00:00:00.000Z' }, user, context)
        .catch((caught: unknown) => caught);

      expect(changed).toMatchObject({
        code: EApiErrorCode.FiscalYearChanged,
        mentions: ['2025', 'Trần Thị B', 'CHIEF_ACCOUNTANT', '2026-12-01T03:00:00.000Z'],
      });
      expect(auditLog.findLastChange).toHaveBeenCalledWith(db, {
        objectType: 'FISCAL_YEAR',
        objectId: year.id,
        companyId: HL,
        actions: [EAuditAction.Update, EAuditAction.Create],
      });
      expect(permissions.findRoleOfChange).toHaveBeenCalledWith(
        db,
        expect.objectContaining({ actorId: 'ktt-2' }),
      );
    });

    it('E13: a year deleted since names its year from the log, who deleted it and when', async () => {
      auditLog.findLastChange.mockResolvedValue({
        occurredAt: new Date('2026-12-02T04:00:00.000Z'),
        actorId: 'ktt-2',
        actorName: 'Trần Thị B',
        before: { year: 2025 },
      });
      permissions.findRoleOfChange.mockResolvedValue(null);

      const removed = await update('fy-gone', { taxNoticeNo: 'x' }).catch(
        (caught: unknown) => caught,
      );

      expect(removed).toMatchObject({
        code: EApiErrorCode.FiscalYearRemoved,
        mentions: ['2025', 'Trần Thị B', '', '2026-12-02T04:00:00.000Z'],
      });
      expect(auditLog.findLastChange).toHaveBeenCalledWith(
        db,
        expect.objectContaining({ objectId: 'fy-gone', actions: [EAuditAction.Delete] }),
      );
    });

    it('an id the log of the company never saw deleted is not found', async () => {
      auditLog.findLastChange.mockResolvedValue(null);

      await expect(update('fy-unknown', { taxNoticeNo: 'x' })).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('a save that changes nothing writes nothing, so nobody is told the year changed', async () => {
      const year = db.seed(2025);
      const write = jest.spyOn(db.fiscalYear, 'update');

      await update(year.id, { taxNoticeNo: null });

      expect(write).not.toHaveBeenCalled();
      expect(auditLog.record).not.toHaveBeenCalled();
    });

    it('C3: without the role the saved first period is not moved back to the first one', async () => {
      permissions.holdsRole.mockResolvedValue(false);
      const year = db.seed(2025);
      db.firstPeriodStart = day('2025-07-01');

      await expect(codeOf(update(year.id, { firstPeriodStart: '2025-01-01' }))).resolves.toBe(
        EApiErrorCode.FirstPeriodChiefAccountantOnly,
      );
      expect(db.firstPeriodStart).toEqual(day('2025-07-01'));
    });

    it('R31: a year of another company is not found', async () => {
      const year = db.seed(2027, { companyId: 'md' });

      await expect(update(year.id, { taxNoticeNo: 'x' })).rejects.toBeInstanceOf(NotFoundException);
      await expect(remove(year.id)).rejects.toBeInstanceOf(NotFoundException);
      expect(db.years).toHaveLength(1);
    });
  });

  describe('while a change of the issue date waits for the CEO (QT-93 f)', () => {
    beforeEach(() => {
      approvals.findPending.mockResolvedValue([{ id: 'request-1' }]);
    });

    it('R33: no field of the year is saved', async () => {
      const year = db.seed(2025);

      await expect(codeOf(update(year.id, { taxNoticeNo: '12/TB-HL' }))).resolves.toBe(
        EApiErrorCode.ApprovalTargetLocked,
      );
      expect(auditLog.record).not.toHaveBeenCalled();
    });

    it('R34: the year is not deleted', async () => {
      const year = db.seed(2025);

      await expect(codeOf(remove(year.id))).resolves.toBe(EApiErrorCode.ApprovalTargetLocked);
      expect(auditLog.record).not.toHaveBeenCalled();
    });
  });

  describe('the issue date of the statements', () => {
    it('H09: a first date is saved with its file, and the CEO is told once it is', async () => {
      const year = db.seed(2025);

      await update(year.id, { fsIssuedOn: '2026-03-20', fsFileId: 'file-1' });

      expect(db.yearOf(year.id)).toMatchObject({
        fsIssuedOn: day('2026-03-20'),
        fsFileId: 'file-1',
      });
      expect(notices.recordIssueDateFilled).toHaveBeenCalledWith(
        db,
        expect.objectContaining({
          companyId: HL,
          companyName: 'Hoàn Long',
          actorId: 'ktt-1',
          actorName: 'Kế toán',
          year: 2025,
        }),
      );
      expect(notices.dispatch).toHaveBeenCalledWith(['notice-1']);
      expect(entries()[0]).toMatchObject({
        action: EAuditAction.Update,
        before: { fsIssuedOn: null, fsFileId: null },
        after: { fsIssuedOn: '2026-03-20', fsFileId: 'file-1' },
      });
    });

    it('H10 (3e): without a file the date is saved all the same', async () => {
      const year = db.seed(2025);

      await update(year.id, { fsIssuedOn: '2026-03-20' });

      expect(db.yearOf(year.id)).toMatchObject({ fsIssuedOn: day('2026-03-20'), fsFileId: null });
      expect(notices.recordIssueDateFilled).toHaveBeenCalledTimes(1);
    });

    it('E07: today is the day in Viet Nam, 00:30 there being 17:30 UTC the day before', async () => {
      jest.setSystemTime(new Date('2026-12-16T17:30:00Z'));
      const year = db.seed(2025);

      await update(year.id, { fsIssuedOn: '2026-12-17' });

      expect(db.yearOf(year.id).fsIssuedOn).toEqual(day('2026-12-17'));
    });

    it('R16, R17 (3a): a date not after the year, or in the future, saves and sends nothing', async () => {
      const year = db.seed(2025);

      await expect(codeOf(update(year.id, { fsIssuedOn: '2025-12-31' }))).resolves.toBe(
        EApiErrorCode.FsIssuedOnInvalid,
      );
      await expect(codeOf(update(year.id, { fsIssuedOn: '2026-12-18' }))).resolves.toBe(
        EApiErrorCode.FsIssuedOnInvalid,
      );
      expect(db.yearOf(year.id).fsIssuedOn).toBeNull();
      expect(notices.recordIssueDateFilled).not.toHaveBeenCalled();
    });

    it('R19, 3c: a date once filled is never cleared; a change asks for the send dialog first', async () => {
      const year = db.seed(2025, { fsIssuedOn: day('2026-03-20'), fsFileId: 'file-1' });

      await expect(codeOf(update(year.id, { fsIssuedOn: null }))).resolves.toBe(
        EApiErrorCode.FsIssuedOnCannotClear,
      );
      await expect(codeOf(update(year.id, { fsIssuedOn: '2026-03-21' }))).resolves.toBe(
        EApiErrorCode.FsIssueChangeNeedsApproval,
      );
      await expect(codeOf(update(year.id, { fsFileId: 'file-2' }))).resolves.toBe(
        EApiErrorCode.FsIssueChangeNeedsApproval,
      );
      expect(approvals.submit).not.toHaveBeenCalled();
      await update(year.id, { fsIssuedOn: '2026-03-20', fsFileId: 'file-1' });

      expect(db.yearOf(year.id).fsIssuedOn).toEqual(day('2026-03-20'));
      expect(notices.recordIssueDateFilled).not.toHaveBeenCalled();
      expect(files.attach).not.toHaveBeenCalled();
    });

    it('while a change waits, another one is refused for that, before its reason is asked for', async () => {
      const year = db.seed(2025, { fsIssuedOn: day('2026-03-20') });
      approvals.findPending.mockResolvedValue([{ id: 'request-1' }]);

      await expect(codeOf(update(year.id, { fsIssuedOn: '2026-03-21' }))).resolves.toBe(
        EApiErrorCode.ApprovalAlreadyPending,
      );
      expect(approvals.submit).not.toHaveBeenCalled();
    });
  });

  describe('the file of a year filled without it (issue #13)', () => {
    it('H16: the first file is saved at once and logged, with no second notice', async () => {
      const year = db.seed(2025, { fsIssuedOn: day('2026-03-20') });

      await update(year.id, { fsFileId: 'file-1' });

      expect(db.yearOf(year.id)).toMatchObject({
        fsIssuedOn: day('2026-03-20'),
        fsFileId: 'file-1',
      });
      expect(files.attach).toHaveBeenCalledWith(db, ['file-1'], fileOwner);
      expect(notices.recordIssueDateFilled).not.toHaveBeenCalled();
      expect(entries()).toEqual([
        expect.objectContaining({
          action: EAuditAction.Update,
          before: { fsFileId: null },
          after: { fsFileId: 'file-1' },
        }),
      ]);
    });

    it('E21: a first file sent with another date waits for the CEO, date and file as they were', async () => {
      const year = db.seed(2025, { fsIssuedOn: day('2026-03-20') });

      await update(year.id, {
        fsIssuedOn: '2026-03-21',
        fsFileId: 'file-1',
        approvalReason: 'Nộp lại báo cáo',
      });

      expect(db.yearOf(year.id)).toMatchObject({ fsIssuedOn: day('2026-03-20'), fsFileId: null });
      expect(approvals.submit).toHaveBeenCalledWith(
        db,
        expect.objectContaining({
          data: { fsIssuedOn: '2026-03-21', fsFileId: 'file-1' },
        }),
        context,
      );
      expect(files.attach).toHaveBeenCalledWith(db, ['file-1'], fileOwner);
    });

    it('R32: while a change waits, a first file alone is not taken either', async () => {
      const year = db.seed(2025, { fsIssuedOn: day('2026-03-20') });
      approvals.findPending.mockResolvedValue([{ id: 'r-1', targetKey: year.id }]);

      const failure: unknown = await update(year.id, { fsFileId: 'file-1' }).catch(
        (error: unknown) => error,
      );

      expect(failure).toMatchObject({
        code: EApiErrorCode.ApprovalTargetLocked,
        mentions: [EApprovalTargetType.FiscalYear, '2025', EApprovalBlockedAction.Update],
      });
      expect(db.yearOf(year.id).fsFileId).toBeNull();
    });
  });

  describe('a filled issue date or its file changed (3c, QT-87 c)', () => {
    it('H27, H28: sent with the reason, the change waits; the year keeps its date and file', async () => {
      const year = db.seed(2025, { fsIssuedOn: day('2026-03-30'), fsFileId: 'file-1' });
      files.findRefs.mockResolvedValue([
        { id: 'file-1', fileName: 'bctc-2025.pdf', sizeBytes: 1 },
        { id: 'file-2', fileName: 'bctc-2025-v2.pdf', sizeBytes: 1 },
      ]);

      await update(year.id, {
        fsIssuedOn: '2026-04-05',
        fsFileId: 'file-2',
        approvalReason: 'Nộp lại báo cáo',
        evidenceFileIds: ['ev-1'],
      });

      expect(approvals.submit).toHaveBeenCalledWith(
        db,
        {
          kind: EApprovalRequestKind.FsIssueDateChange,
          companyId: HL,
          targetType: EApprovalTargetType.FiscalYear,
          targetKey: year.id,
          targetLabel: '2025',
          changes: [
            { field: 'fsIssuedOn', before: '2026-03-30', after: '2026-04-05' },
            { field: 'fsFile', before: 'bctc-2025.pdf', after: 'bctc-2025-v2.pdf' },
          ],
          data: { fsIssuedOn: '2026-04-05', fsFileId: 'file-2' },
          reason: 'Nộp lại báo cáo',
          evidenceFileIds: ['ev-1'],
          requesterId: 'ktt-1',
        },
        context,
      );
      expect(db.yearOf(year.id)).toMatchObject({
        fsIssuedOn: day('2026-03-30'),
        fsFileId: 'file-1',
      });
      expect(notices.dispatch).toHaveBeenCalledWith(['request-notice']);
    });

    it('R29: a new date not after the end of the year is told before the send dialog', async () => {
      const year = db.seed(2025, { fsIssuedOn: day('2026-03-30'), fsFileId: 'file-1' });

      await expect(codeOf(update(year.id, { fsIssuedOn: '2025-12-31' }))).resolves.toBe(
        EApiErrorCode.FsIssuedOnInvalid,
      );
    });
  });

  describe('data that holds a period or the year (US-02)', () => {
    const heldBy = (constraint: string): Error =>
      new Prisma.PrismaClientKnownRequestError('Foreign key constraint violated', {
        code: 'P2003',
        clientVersion: 'test',
        meta: { constraint },
      });
    const move = (id: string) =>
      update(id, { year: 2028, startDate: '2028-01-01', endDate: '2028-12-31' });

    it('R35, R36: an entry of the year refuses before anything is written', async () => {
      const year = db.seed(2027);
      db.firstPeriodStart = day('2027-01-01');
      usage.yearHasEntry.mockResolvedValue(true);

      await expect(codeOf(remove(year.id))).resolves.toBe(EApiErrorCode.FiscalYearHasData);
      await expect(codeOf(move(year.id))).resolves.toBe(EApiErrorCode.FiscalYearFieldLocked);
      await expect(codeOf(update(year.id, { firstPeriodStart: '2027-07-01' }))).resolves.toBe(
        EApiErrorCode.FiscalYearFieldLocked,
      );

      expect(usage.yearHasEntry).toHaveBeenCalledWith(db, HL, year.id);
      expect(usage.clearReconciliationOfYear).not.toHaveBeenCalled();
      expect(usage.deleteReconciliationOfYear).not.toHaveBeenCalled();
      expect(db.periodsOf(year.id)).toHaveLength(12);
    });

    it.each([
      'account_balances_periodId_fkey',
      'document_number_sequences_closedByPeriodId_fkey',
      'journal_entry_revisions_previousPeriodId_fkey',
      'journal_number_counters_fiscalYearId_fkey',
      'accounting_periods_companyId_fiscalYearId_fkey',
    ])('R39: %s is 4a on a delete, QT-93 h on an edit', async (constraint) => {
      const year = db.seed(2027);
      failures = [heldBy(constraint), heldBy(constraint)];

      const removed = await remove(year.id).catch((caught: unknown) => caught);

      expect(removed).toMatchObject({ code: EApiErrorCode.FiscalYearHasData, mentions: ['2027'] });
      await expect(codeOf(move(year.id))).resolves.toBe(EApiErrorCode.FiscalYearFieldLocked);
    });

    it('R40: another foreign key goes on as it is', async () => {
      const year = db.seed(2027);
      const failure = heldBy('fiscal_years_taxNoticeFileId_fkey');
      failures = [failure, failure];

      await expect(remove(year.id)).rejects.toBe(failure);
      await expect(move(year.id)).rejects.toBe(failure);
    });

    it('H20: an edit lets the reconciliations go and deletes none', async () => {
      const year = db.seed(2027);

      await move(year.id);

      expect(usage.clearReconciliationOfYear).toHaveBeenCalledWith(db, HL, year.id);
      expect(usage.deleteReconciliationOfYear).not.toHaveBeenCalled();
    });

    it.each(['balance_reconciliation_runs_periodId_fkey', 'balance_discrepancies_periodId_fkey'])(
      'E21: %s of a reconciliation meanwhile is no data: the delete is made again',
      async (key) => {
        jest.useRealTimers();
        const year = db.seed(2027);
        failures = [heldBy(key)];

        await remove(year.id);

        expect(db.years).toEqual([]);
        expect(usage.deleteReconciliationOfYear).toHaveBeenCalledTimes(2);
      },
    );

    it.each(['balance_reconciliation_runs_periodId_fkey', 'balance_discrepancies_periodId_fkey'])(
      'E46: %s of a reconciliation meanwhile is no data: the edit is made again',
      async (key) => {
        jest.useRealTimers();
        const year = db.seed(2027);
        failures = [heldBy(key)];

        await move(year.id);

        expect(db.years.map((row) => row.year)).toEqual([2028]);
        expect(usage.clearReconciliationOfYear).toHaveBeenCalledTimes(2);
      },
    );

    it('E21: after five times it says the books are busy, never that the year has data', async () => {
      jest.useRealTimers();
      const year = db.seed(2027);
      failures = Array.from({ length: 5 }, () =>
        heldBy('balance_reconciliation_runs_periodId_fkey'),
      );

      await expect(codeOf(remove(year.id))).resolves.toBe(EApiErrorCode.LedgerBusy);
      expect(failures).toEqual([]);
      expect(db.years).toHaveLength(1);
    });
  });

  describe('deleting a year', () => {
    it('H11: the last year goes with its periods; the first period of the company stays', async () => {
      db.seed(2025);
      const last = db.seed(2026);
      db.firstPeriodStart = day('2025-07-01');

      await remove(last.id);

      expect(db.years.map(({ year }) => year)).toEqual([2025]);
      expect(db.periods).toHaveLength(12);
      expect(db.firstPeriodStart).toEqual(day('2025-07-01'));
      expect(entries()).toEqual([
        expect.objectContaining({
          action: EAuditAction.Delete,
          before: expect.objectContaining({ year: 2026, periodCount: 12 }) as unknown,
          after: null,
        }),
      ]);
    });

    it('H12: deleting the only year clears the first period of the company', async () => {
      const only = db.seed(2025);
      db.firstPeriodStart = day('2025-07-01');

      await remove(only.id);

      expect(db.years).toHaveLength(0);
      expect(db.periods).toHaveLength(0);
      expect(db.firstPeriodStart).toBeNull();
    });

    it('H17 (issue #15): the first year deleted, the next one is the first and starts the company', async () => {
      const first = db.seed(2025);
      const next = db.seed(2026, { status: ELockStatus.Locked });
      db.firstPeriodStart = day('2025-07-01');
      db.periodsOf(next.id)
        .slice(0, 2)
        .forEach((period) =>
          Object.assign(period, { status: ELockStatus.Locked, isPreLocked: true }),
        );

      await remove(first.id);

      expect(db.firstPeriodStart).toEqual(day('2026-01-01'));
      expect(db.periodsOf(next.id).map(({ status, isPreLocked }) => [status, isPreLocked])).toEqual(
        Array.from({ length: 12 }, () => [ELockStatus.Open, false]),
      );
      expect(db.yearOf(next.id).status).toBe(ELockStatus.Open);
      expect(entries()).toEqual([
        expect.objectContaining({
          action: EAuditAction.Delete,
          before: expect.objectContaining({
            year: 2025,
            firstPeriodStart: '2025-07-01',
          }) as unknown,
          after: null,
        }),
        expect.objectContaining({
          action: EAuditAction.Update,
          objectType: EAuditObjectType.Company,
          before: { firstPeriodStart: '2025-07-01' },
          after: { firstPeriodStart: '2026-01-01' },
        }),
      ]);
    });

    it('H17: the new first year takes a first period chosen again by an edit', async () => {
      const first = db.seed(2025);
      const next = db.seed(2026);
      db.firstPeriodStart = day('2025-07-01');
      await remove(first.id);

      await update(next.id, { firstPeriodStart: '2026-07-01' });

      expect(db.firstPeriodStart).toEqual(day('2026-07-01'));
      expect(db.periodsOf(next.id).map(({ isPreLocked }) => isPreLocked)).toEqual([
        ...Array.from({ length: 6 }, () => true),
        ...Array.from({ length: 6 }, () => false),
      ]);
    });

    it('R21, R22 (4a): a policy choice or a lock history keeps the year', async () => {
      const chosen = db.seed(2025, { policyChoices: 1 });
      const locked = db.seed(2026);
      const [period] = db.periodsOf(locked.id);
      if (period) {
        period.lockEvents = 1;
      }

      const withChoice = await remove(chosen.id).catch((caught: unknown) => caught);

      expect(withChoice).toMatchObject({
        code: EApiErrorCode.FiscalYearHasData,
        mentions: ['2025'],
      });
      await expect(codeOf(remove(locked.id))).resolves.toBe(EApiErrorCode.FiscalYearHasData);
      expect(db.years).toHaveLength(2);
    });

    it('R23 (4b): a year between two others stays', async () => {
      db.seed(2025);
      const middle = db.seed(2026);
      db.seed(2027);

      await expect(codeOf(remove(middle.id))).resolves.toBe(EApiErrorCode.FiscalYearBetweenYears);
      expect(db.years).toHaveLength(3);
    });
  });
});
