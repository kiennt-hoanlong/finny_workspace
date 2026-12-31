import {
  EAuditAction,
  EAuditObjectType,
  EAuditSource,
  EEmployeeStatus,
  EPayrollRequestStatus,
  maskPersonalNumber,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { PiiCipherService } from '../../common/crypto/pii-cipher.service';
import { composeSystemAuditContext } from '../../common/decorators/audit-context.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { PrismaService } from '../../database/prisma.service';
import { FileStorageService } from '../../storage/file-storage.service';
import { NEVER_ATTACHED_FILE_WHERE } from '../../storage/unattached-file';
import { AuditLogService } from '../audit-log/audit-log.service';
import { LoginAttemptsService } from '../auth/login-attempts.service';
import { SessionsService } from '../sessions/sessions.service';
import { computeRetentionCutoffs } from './retention.rules';

const DAY_MS = 24 * 60 * 60 * 1000;
/** An uploaded bank document no request took within a day is left over from an abandoned form. */
const UNATTACHED_FILE_MS = DAY_MS;
/** FIN-21 UC-04: how long the file of an audit log export waits for whoever asked for it. */
const AUDIT_EXPORT_MS = DAY_MS;

const day = (date: string): Date => new Date(`${date}T00:00:00.000Z`);

/**
 * The 02:00 job (FIN-01 QT-49, QT-49a, QT-49b, QT-21b, sequence diagram 21): what is past its
 * retention period goes, and each removal leaves one audit line naming the table, how many rows
 * and the span they covered. Employee records and accounts never go (QT-49a c): their personal
 * numbers are erased instead. Each part runs on its own; a failure stops only that part.
 */
@Injectable()
export class RetentionJobService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: PiiCipherService,
    private readonly storage: FileStorageService,
    private readonly auditLog: AuditLogService,
    private readonly loginAttempts: LoginAttemptsService,
    private readonly sessions: SessionsService,
  ) {}

  async run(now: Date = new Date()): Promise<void> {
    const cutoffs = computeRetentionCutoffs(now);
    const audit = composeSystemAuditContext(EAuditSource.Schedule);
    const failures: unknown[] = [];
    const parts: (() => Promise<void>)[] = [
      () => this.purgeLoginAttempts(cutoffs.loginAttemptsBefore, audit),
      () => this.purgeSessions(cutoffs.sessionsEndedBefore, audit),
      () => this.purgeFailureCounters(cutoffs.loginAttemptsBefore, audit),
      () => this.purgePayrollRequests(cutoffs.tenYearsBefore, audit),
      () => this.erasePersonalData(cutoffs.tenYearsBefore, audit),
      () => this.purgeUnattachedFiles(new Date(now.getTime() - UNATTACHED_FILE_MS)),
      () => this.purgeAuditExports(new Date(now.getTime() - AUDIT_EXPORT_MS)),
      // Last: the lines the parts above wrote are new, so they stay.
      () => this.purgeAuditLog(day(cutoffs.tenYearsBefore), audit),
    ];
    for (const part of parts) {
      try {
        await part();
      } catch (error) {
        failures.push(error);
      }
    }
    if (failures.length > 0) {
      throw new AggregateError(failures, `${failures.length} part(s) of the 02:00 job failed`);
    }
  }

  /** QT-49a e: one line per removal, naming the table, the count and the span. */
  private async logPurge(
    audit: IAuditContext,
    objectType: EAuditObjectType,
    table: string,
    removed: { count: number; from?: Date | null; to?: Date | null },
  ): Promise<void> {
    if (removed.count === 0) {
      return;
    }
    await this.prisma.$transaction((tx) =>
      this.auditLog.record(tx, audit, {
        action: EAuditAction.RetentionPurge,
        objectType,
        companyId: null,
        after: {
          table,
          count: removed.count,
          from: removed.from?.toISOString() ?? null,
          to: removed.to?.toISOString() ?? null,
        },
      }),
    );
  }

  private async purgeLoginAttempts(before: Date, audit: IAuditContext): Promise<void> {
    const removed = await this.loginAttempts.removeAttemptsBefore(before);
    await this.logPurge(audit, EAuditObjectType.LoginAttempt, 'login_attempts', removed);
  }

  private async purgeSessions(before: Date, audit: IAuditContext): Promise<void> {
    const removed = await this.sessions.removeEndedBefore(before);
    await this.logPurge(audit, EAuditObjectType.Session, 'sessions', removed);
  }

  private async purgeFailureCounters(before: Date, audit: IAuditContext): Promise<void> {
    const count = await this.loginAttempts.removeStale(before);
    await this.logPurge(audit, EAuditObjectType.LoginAttempt, 'login_failure_counters', { count });
  }

  /** QT-49 c: a request is dated by its decision or withdrawal; one still waiting stays. */
  private async purgePayrollRequests(tenYearsBefore: string, audit: IAuditContext): Promise<void> {
    const cutoff = day(tenYearsBefore);
    const where = {
      status: { not: EPayrollRequestStatus.Pending },
      OR: [{ decidedAt: { lt: cutoff } }, { withdrawnAt: { lt: cutoff } }],
    };
    const requests = await this.prisma.payrollAccountRequest.findMany({
      where,
      select: { id: true, submittedAt: true, document: { select: { id: true, storageKey: true } } },
    });
    if (requests.length === 0) {
      return;
    }
    const documents = requests.flatMap(({ document }) => (document ? [document] : []));
    await this.prisma.$transaction(async (tx) => {
      await tx.payrollAccountRequest.deleteMany({
        where: { id: { in: requests.map(({ id }) => id) } },
      });
      await tx.storedFile.deleteMany({ where: { id: { in: documents.map(({ id }) => id) } } });
    });
    for (const { storageKey } of documents) {
      await this.storage.remove(storageKey);
    }
    const starts = requests.map(({ submittedAt }) => submittedAt.getTime());
    await this.logPurge(audit, EAuditObjectType.PayrollAccountRequest, 'payroll_account_requests', {
      count: requests.length,
      from: new Date(Math.min(...starts)),
      to: new Date(Math.max(...starts)),
    });
  }

  /**
   * QT-21b: the four numbers of a record resigned for good, past the end of the year of its
   * resignation plus 10 years, are erased; the code and the name stay. The numbers in its requests
   * keep their last four digits, their documents go. A record with a return date is kept as is.
   */
  private async erasePersonalData(tenYearsBefore: string, audit: IAuditContext): Promise<void> {
    const due = await this.prisma.employee.findMany({
      where: {
        status: EEmployeeStatus.Resigned,
        resignationDate: { lt: day(tenYearsBefore) },
        rehireDate: null,
        personalDataErasedAt: null,
      },
      select: { id: true, companyId: true },
    });
    for (const record of due) {
      const removedFiles = await this.prisma.$transaction(async (tx) => {
        const requests = await tx.payrollAccountRequest.findMany({
          where: { employeeId: record.id },
          select: {
            id: true,
            oldAccountNo: true,
            newAccountNo: true,
            document: { select: { id: true, storageKey: true } },
          },
        });
        const masked = (stored: string | null): string | null =>
          stored === null
            ? null
            : this.cipher.encrypt(maskPersonalNumber(this.cipher.decrypt(stored)));
        for (const request of requests) {
          await tx.payrollAccountRequest.update({
            where: { id: request.id },
            data: {
              oldAccountNo: masked(request.oldAccountNo),
              newAccountNo: masked(request.newAccountNo),
              newAccountNoHash: null,
              documentId: null,
            },
          });
        }
        const files = requests.flatMap(({ document }) => (document ? [document] : []));
        await tx.storedFile.deleteMany({ where: { id: { in: files.map(({ id }) => id) } } });
        await tx.employee.update({
          where: { id: record.id },
          data: {
            citizenId: null,
            citizenIdHash: null,
            personalTaxCode: null,
            personalTaxCodeHash: null,
            socialInsuranceNo: null,
            socialInsuranceNoHash: null,
            bankId: null,
            bankAccountNo: null,
            bankAccountNoHash: null,
            bankAccountHolder: null,
            personalDataErasedAt: new Date(),
          },
        });
        await this.auditLog.record(tx, audit, {
          action: EAuditAction.RetentionPurge,
          objectType: EAuditObjectType.Employee,
          // FIN-21, table 4.1 row 5: a removal past the retention time names no module.
          module: null,
          objectId: record.id,
          companyId: record.companyId,
          after: {
            table: 'employees',
            erased: ['citizenId', 'personalTaxCode', 'socialInsuranceNo', 'bankAccount'],
            requests: requests.length,
          },
        });
        return files;
      });
      for (const { storageKey } of removedFiles) {
        await this.storage.remove(storageKey);
      }
    }
  }

  /** Files uploaded for a form that was never sent: no record ever took them. */
  private async purgeUnattachedFiles(before: Date): Promise<void> {
    const files = await this.prisma.storedFile.findMany({
      where: { uploadedAt: { lt: before }, ...NEVER_ATTACHED_FILE_WHERE },
      select: { id: true, storageKey: true },
    });
    for (const file of files) {
      const { count } = await this.prisma.storedFile.deleteMany({
        where: { id: file.id, ...NEVER_ATTACHED_FILE_WHERE },
      });
      if (count > 0) {
        await this.storage.remove(file.storageKey);
      }
    }
  }

  /**
   * The exports of the audit log asked for more than a day ago, taken or not. The file goes first:
   * a row whose file could not be removed stays for the next run, so no file is left without the
   * row that names it. Nothing of the business is removed, so no line is written.
   */
  private async purgeAuditExports(before: Date): Promise<void> {
    const exports = await this.prisma.auditExport.findMany({
      where: { createdAt: { lt: before } },
      select: { id: true, storageKey: true },
    });
    const failures: unknown[] = [];
    for (const { id, storageKey } of exports) {
      try {
        if (storageKey) {
          await this.storage.remove(storageKey);
        }
        await this.prisma.auditExport.deleteMany({ where: { id } });
      } catch (error) {
        failures.push(error);
      }
    }
    if (failures.length > 0) {
      throw new AggregateError(failures, `${failures.length} export file(s) could not be removed`);
    }
  }

  private async purgeAuditLog(before: Date, audit: IAuditContext): Promise<void> {
    await this.prisma.$transaction((tx) => this.auditLog.purgeBefore(tx, audit, before));
  }
}
