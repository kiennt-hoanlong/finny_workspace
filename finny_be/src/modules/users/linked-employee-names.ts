import { EAuditAction } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { composeEmployeeEntry } from '../employees/employee-store';

/**
 * Gives the new name of an account to every employee record linked to it, at whatever company and
 * whatever its state (FIN-01 QT-21 l, Bảng 4.4 row 2), and answers the lines of the audit log to
 * write with it. An entry posted before finds the old name in those lines (`employeeNameLogSeq`).
 * Called after the account is written in the same transaction: whoever links the account meanwhile
 * waits for it, then reads the new name.
 */
export const renameLinkedEmployees = async (
  tx: Prisma.TransactionClient,
  userId: string,
  name: string,
): Promise<IAuditEntry[]> => {
  const records = await tx.$queryRaw<{ id: string; companyId: string; fullName: string }[]>`
    SELECT "id", "companyId", "fullName" FROM "employees"
    WHERE "userId" = ${userId} AND "fullName" <> ${name}
    ORDER BY "id"
    FOR UPDATE`;
  if (records.length === 0) {
    return [];
  }
  await tx.employee.updateMany({
    where: { id: { in: records.map(({ id }) => id) } },
    data: { fullName: name },
  });
  return records.map(({ id, companyId, fullName }) =>
    composeEmployeeEntry(EAuditAction.Update, id, companyId, {
      before: { fullName },
      after: { fullName: name },
    }),
  );
};
