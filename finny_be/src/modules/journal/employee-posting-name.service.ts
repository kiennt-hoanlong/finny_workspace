import { EAuditAction, EAuditObjectType } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { INameChange, nameAtPosting } from './employee-posting-name.rules';
import { uniqueIds } from './unique-ids';

/** A line as far as the name of its employee goes. */
export interface INamedLine {
  employeeNameLogSeq: number | null;
  employee: { id: string; fullName: string } | null;
}

const NAME_CHANGE = Prisma.sql`
  "objectType" = ${EAuditObjectType.Employee}
  AND "action" = ${EAuditAction.Update}
  AND "before" ? 'fullName'`;

/**
 * The names a posted entry shows (TASK-1419): those its employees had when it was posted, whatever
 * they are called since. A line keeps the change of name in force then (`employeeNameLogSeq`); the
 * names themselves stay in the audit log.
 */
@Injectable()
export class EmployeePostingNameService {
  /** The last change of name of each employee: what a line posted now keeps. None: no key. */
  async findLastChanges(
    db: Prisma.TransactionClient,
    employeeIds: readonly (string | null)[],
  ): Promise<Map<string, number>> {
    const ids = uniqueIds(employeeIds);
    if (ids.length === 0) {
      return new Map();
    }
    const rows = await db.$queryRaw<{ employeeId: string; seq: number }[]>`
      SELECT "objectId" AS "employeeId", max("seq") AS "seq"
      FROM "audit_logs"
      WHERE "objectId" = ANY(${ids}) AND ${NAME_CHANGE}
      GROUP BY "objectId"`;
    return new Map(rows.map(({ employeeId, seq }) => [employeeId, seq]));
  }

  /** The lines, each employee under the name it was posted with. One query whatever their number. */
  async asPosted<T extends INamedLine>(
    db: Prisma.TransactionClient,
    lines: readonly T[],
  ): Promise<T[]> {
    const ids = uniqueIds(lines.map(({ employee }) => employee?.id ?? null));
    if (ids.length === 0) {
      return [...lines];
    }
    const rows = await db.$queryRaw<(INameChange & { employeeId: string })[]>`
      SELECT "objectId" AS "employeeId", "seq", "before" ->> 'fullName' AS "before"
      FROM "audit_logs"
      WHERE "objectId" = ANY(${ids}) AND ${NAME_CHANGE}`;
    const changes = new Map<string, INameChange[]>();
    rows.forEach(({ employeeId, ...change }) => {
      changes.set(employeeId, [...(changes.get(employeeId) ?? []), change]);
    });
    return lines.map((line) => {
      const { employee, employeeNameLogSeq } = line;
      const changed = employee && changes.get(employee.id);
      return changed
        ? {
            ...line,
            employee: {
              ...employee,
              fullName: nameAtPosting(changed, employeeNameLogSeq, employee.fullName),
            },
          }
        : line;
    });
  }
}
