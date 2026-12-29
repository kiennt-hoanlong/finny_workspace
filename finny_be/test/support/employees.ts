import { EAuditAction, EAuditSource } from '@finny/shared';
import { composeSystemAuditContext } from '../../src/common/decorators/audit-context.decorator';
import { AuditLogService } from '../../src/modules/audit-log/audit-log.service';
import { composeEmployeeEntry } from '../../src/modules/employees/employee-store';
import { ITestApp } from './app';

/** Gives an employee record another name, with the line of the audit log its old name is read from. */
export const renameEmployee = (app: ITestApp, id: string, fullName: string): Promise<void> =>
  app.prisma.$transaction(async (tx) => {
    const record = await tx.employee.findUniqueOrThrow({ where: { id } });
    await tx.employee.update({ where: { id }, data: { fullName } });
    await app.get(AuditLogService).record(
      tx,
      composeSystemAuditContext(EAuditSource.Setup),
      composeEmployeeEntry(EAuditAction.Update, id, record.companyId, {
        before: { fullName: record.fullName },
        after: { fullName },
      }),
    );
  });
