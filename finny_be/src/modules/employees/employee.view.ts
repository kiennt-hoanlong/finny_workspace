import {
  EEmployeeStatus,
  IEmployeeDetail,
  IEmployeeListRow,
  IEmployeeRef,
  IPayrollRequestSummary,
  IProfilePersonalData,
  maskPersonalNumber,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { displayCompanyName } from '../../common/rules/company-name';

export const EMPLOYEE_SELECT = {
  id: true,
  companyId: true,
  company: { select: { code: true, name: true, shortName: true } },
  code: true,
  fullName: true,
  user: { select: { id: true, email: true, name: true } },
  department: { select: { id: true, code: true, name: true } },
  jobTitle: true,
  manager: { select: { id: true, code: true, fullName: true } },
  citizenId: true,
  personalTaxCode: true,
  socialInsuranceNo: true,
  bank: { select: { id: true, code: true, shortName: true, name: true } },
  bankAccountNo: true,
  bankAccountHolder: true,
  payrollAccountChangedAt: true,
  hireDate: true,
  resignationDate: true,
  rehireDate: true,
  status: true,
  personalDataErasedAt: true,
  updatedAt: true,
} as const satisfies Prisma.EmployeeSelect;

export type TEmployeeRow = Omit<
  Prisma.EmployeeGetPayload<{ select: typeof EMPLOYEE_SELECT }>,
  'status'
> & { status: EEmployeeStatus };

/** A calendar day stored as a `DATE` column, `YYYY-MM-DD`. */
export const toCalendarDate = (date: Date | null): string | null =>
  date === null ? null : date.toISOString().slice(0, 10);

const toRef = (
  manager: { id: string; code: string; fullName: string } | null,
): IEmployeeRef | null => manager && { id: manager.id, code: manager.code, name: manager.fullName };

/**
 * A record as `GET /employees/:id` answers it, without its buttons. Personal numbers are decrypted
 * and masked here: nothing of them leaves but the last four digits (QT-21a).
 */
export const toEmployeeDetail = (
  row: TEmployeeRow,
  decrypt: (stored: string) => string,
  pendingRequest: IPayrollRequestSummary | null,
): Omit<IEmployeeDetail, 'actions'> => {
  const masked = (stored: string | null): string | null =>
    stored === null ? null : maskPersonalNumber(decrypt(stored));
  const hasAccount = row.bank !== null && row.bankAccountNo !== null;
  return {
    id: row.id,
    companyId: row.companyId,
    companyName: displayCompanyName(row.company),
    code: row.code,
    fullName: row.fullName,
    user: row.user && { id: row.user.id, email: row.user.email },
    department: row.department,
    jobTitle: row.jobTitle,
    manager: toRef(row.manager),
    citizenId: masked(row.citizenId),
    personalTaxCode: masked(row.personalTaxCode),
    socialInsuranceNo: masked(row.socialInsuranceNo),
    payrollAccount:
      hasAccount && row.bank
        ? {
            bank: { id: row.bank.id, code: row.bank.code, name: row.bank.shortName },
            accountNo: masked(row.bankAccountNo) ?? '',
            holder: row.bankAccountHolder ?? '',
          }
        : null,
    payrollAccountChangedAt: row.payrollAccountChangedAt?.toISOString() ?? null,
    hireDate: toCalendarDate(row.hireDate),
    resignationDate: toCalendarDate(row.resignationDate),
    rehireDate: toCalendarDate(row.rehireDate),
    status: row.status,
    isErased: row.personalDataErasedAt !== null,
    pendingRequest,
    updatedAt: row.updatedAt.toISOString(),
  };
};

/** One row of the list (Bảng 3.8): nothing personal. */
export const toEmployeeListRow = (row: TEmployeeRow): IEmployeeListRow => ({
  id: row.id,
  code: row.code,
  fullName: row.fullName,
  departmentName: row.department.name,
  jobTitle: row.jobTitle,
  manager: toRef(row.manager),
  userEmail: row.user?.email ?? null,
  resignationDate: toCalendarDate(row.resignationDate),
  status: row.status,
});

/** The owner's own view of a record (QT-21 j): the numbers masked, with their waiting request. */
export const toProfilePersonalData = (
  row: TEmployeeRow,
  decrypt: (stored: string) => string,
  pendingRequest: IProfilePersonalData['pendingRequest'],
): IProfilePersonalData => {
  const detail = toEmployeeDetail(row, decrypt, null);
  return {
    companyId: detail.companyId,
    companyName: detail.companyName,
    payrollAccount: detail.payrollAccount,
    citizenId: detail.citizenId,
    personalTaxCode: detail.personalTaxCode,
    socialInsuranceNo: detail.socialInsuranceNo,
    pendingRequest,
  };
};
