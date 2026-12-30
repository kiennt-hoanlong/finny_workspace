import { IAccountLedgerPrintFilters } from '@finny/shared';
import { PrismaService } from '../../database/prisma.service';
import { ILedgerBook } from './account-ledger.service';
import { CODED_REF_SELECT } from './account-ledger.view';

/**
 * What a ledger is narrowed by, as the head of its file and of its print name it (UC 4.7 bước 7 and
 * 13): of the company only, and only the filters that applied.
 */
export const readLedgerFilterNames = async (
  prisma: PrismaService,
  companyId: string,
  { ledger, filter }: Pick<ILedgerBook, 'ledger' | 'filter'>,
): Promise<IAccountLedgerPrintFilters> => {
  const { partnerId, employeeId, departmentId, projectId, expenseItemId } = filter;
  const [employee, department, project, expenseItem] = await Promise.all([
    employeeId === undefined
      ? null
      : prisma.employee.findFirst({
          where: { id: employeeId, companyId },
          select: { id: true, code: true, fullName: true },
        }),
    departmentId === undefined
      ? null
      : prisma.department.findFirst({
          where: { id: departmentId, companyId },
          select: CODED_REF_SELECT,
        }),
    projectId === undefined
      ? null
      : prisma.project.findFirst({
          where: { id: projectId, companyId },
          select: CODED_REF_SELECT,
        }),
    expenseItemId === undefined
      ? null
      : prisma.expenseItem.findUnique({ where: { id: expenseItemId }, select: CODED_REF_SELECT }),
  ]);
  const { party } = ledger;
  return {
    // The partner the ledger is of, which may be the one kept after a merge (QT-37).
    partner:
      partnerId === undefined || party === null
        ? null
        : { id: party.id, code: party.code, name: party.name },
    employee: employee && { id: employee.id, code: employee.code, name: employee.fullName },
    department,
    project,
    expenseItem,
    fundSource: ledger.fundSource,
  };
};
