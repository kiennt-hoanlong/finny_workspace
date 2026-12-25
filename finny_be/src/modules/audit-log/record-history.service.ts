import { EAuditAction, EAuditObjectType, IRecordHistoryEntry } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PiiCipherService } from '../../common/crypto/pii-cipher.service';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { PrismaService } from '../../database/prisma.service';
import { RecordHistoryQueryDto } from './dto/record-history-query.dto';
import {
  ACCOUNT_HISTORY_FIELDS,
  collectHistoryReferences,
  COMPANY_HISTORY_FIELDS,
  composeCodedName,
  composeHistoryRange,
  DEPARTMENT_HISTORY_FIELDS,
  EMPLOYEE_HISTORY_FIELDS,
  explodeHistoryLine,
  IHistoryField,
  IRawHistoryRow,
  resolveHistoryRows,
  TReferenceNames,
} from './record-history.rules';

/** The record a history is about. Its caller has checked the record exists and may be seen. */
export type THistorySubject =
  | { objectType: typeof EAuditObjectType.Company; id: string }
  | { objectType: typeof EAuditObjectType.Department; id: string }
  | { objectType: typeof EAuditObjectType.Employee; id: string }
  | { objectType: typeof EAuditObjectType.Account; id: string };

const FIELDS: Record<THistorySubject['objectType'], readonly IHistoryField[]> = {
  [EAuditObjectType.Company]: COMPANY_HISTORY_FIELDS,
  [EAuditObjectType.Department]: DEPARTMENT_HISTORY_FIELDS,
  [EAuditObjectType.Employee]: EMPLOYEE_HISTORY_FIELDS,
  [EAuditObjectType.Account]: ACCOUNT_HISTORY_FIELDS,
};

/** A company's history also shows its evidence files (FIN-01 Bảng 3.8, QT-36c). */
const linesOf = ({ objectType, id }: THistorySubject): Prisma.AuditLogWhereInput =>
  objectType === EAuditObjectType.Company
    ? {
        OR: [
          { objectType, objectId: id },
          { objectType: EAuditObjectType.CompanyDualRoleEvidence, companyId: id },
        ],
      }
    : { objectType, objectId: id };

/**
 * "Lịch sử thay đổi" of a record (FIN-01 QT-34 e, Bảng 3.8): read from the audit log, the only
 * source of what changed, newest first. Refused attempts are not changes and are left out.
 */
@Injectable()
export class RecordHistoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: PiiCipherService,
  ) {}

  /**
   * A record has few lines, and one line can give several rows: every line in the range is read,
   * and the page is cut from the rows.
   */
  async findPage(
    subject: THistorySubject,
    { page, limit, skip, from, to }: RecordHistoryQueryDto,
  ): Promise<PaginatedResult<IRecordHistoryEntry>> {
    const lines = await this.prisma.auditLog.findMany({
      where: {
        ...linesOf(subject),
        action: { not: EAuditAction.Rejected },
        occurredAt: composeHistoryRange(from, to),
      },
      orderBy: { seq: 'desc' },
      select: {
        seq: true,
        occurredAt: true,
        action: true,
        objectType: true,
        before: true,
        after: true,
        actor: { select: { name: true } },
        runBy: true,
      },
    });
    const rows = lines.flatMap(({ actor, runBy, ...line }) =>
      explodeHistoryLine(
        { ...line, actorName: actor?.name ?? runBy },
        FIELDS[subject.objectType],
        (stored) => this.cipher.decrypt(stored),
      ),
    );
    const shown = rows.slice(skip, skip + limit);
    const { names, departmentNames } = await this.findNames(shown);
    return new PaginatedResult(resolveHistoryRows(shown, names, departmentNames), rows.length, {
      page,
      limit,
    });
  }

  private async findNames(
    rows: IRawHistoryRow[],
  ): Promise<{ names: TReferenceNames; departmentNames: Map<string, string> }> {
    const ids = collectHistoryReferences(rows);
    const companies = await this.prisma.company.findMany({
      where: { id: { in: ids.COMPANY } },
      select: { id: true, code: true, name: true },
    });
    const departments = await this.prisma.department.findMany({
      where: { id: { in: ids.DEPARTMENT } },
      select: { id: true, code: true, name: true },
    });
    const users = await this.prisma.user.findMany({
      where: { id: { in: ids.USER } },
      select: { id: true, name: true },
    });
    const employees = await this.prisma.employee.findMany({
      where: { id: { in: ids.EMPLOYEE } },
      select: { id: true, code: true, fullName: true },
    });
    const banks = await this.prisma.bank.findMany({
      where: { id: { in: ids.BANK } },
      select: { id: true, shortName: true },
    });
    const coded = (records: { id: string; code: string; name: string }[]) =>
      new Map(records.map(({ id, code, name }) => [id, composeCodedName(code, name)]));
    return {
      names: {
        COMPANY: coded(companies),
        DEPARTMENT: coded(departments),
        USER: new Map(users.map(({ id, name }) => [id, name])),
        EMPLOYEE: coded(employees.map(({ id, code, fullName }) => ({ id, code, name: fullName }))),
        BANK: new Map(banks.map(({ id, shortName }) => [id, shortName])),
      },
      departmentNames: new Map(departments.map(({ id, name }) => [id, name])),
    };
  }
}
