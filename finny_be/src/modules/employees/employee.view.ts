import {
  EEmployeeStatus,
  EPayrollRequestKind,
  EPayrollRequestStatus,
  IEmployeeDetail,
  IEmployeeListRow,
  IEmployeeRef,
  IPayrollRequestSummary,
  IProfilePersonalData,
  maskPersonalNumber,
} from '@finny/shared';
import { Prisma, UserStatus } from '@prisma/client';
import { displayCompanyName } from '../../common/rules/company-name';

export const EMPLOYEE_SELECT = {
  id: true,
  companyId: true,
  company: { select: { code: true, name: true, shortName: true } },
  code: true,
  fullName: true,
  user: { select: { id: true, email: true, name: true, phone: true, status: true } },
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
): Omit<IEmployeeDetail, 'actions' | 'payrollRequestHint'> => {
  const masked = (stored: string | null): string | null =>
    stored === null ? null : maskPersonalNumber(decrypt(stored));
  const hasAccount = row.bank !== null && row.bankAccountNo !== null;
  return {
    id: row.id,
    companyId: row.companyId,
    companyName: displayCompanyName(row.company),
    code: row.code,
    fullName: row.fullName,
    user: row.user && {
      id: row.user.id,
      email: row.user.email,
      phone: row.user.phone,
      isLocked: row.user.status === UserStatus.LOCKED,
    },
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

/** The requests of a record as its owner's profile reads them. */
export interface IOwnRecordRequests {
  callerId: string;
  /** The company of the record is active (QT-16.2 a). */
  isCompanyActive: boolean;
  /** The request that waits, if one does. */
  pending: {
    id: string;
    kind: EPayrollRequestKind;
    submittedAt: Date;
    submittedById: string;
  } | null;
  /** The request sent last, in any state. */
  latest: { status: EPayrollRequestStatus; submittedAt: Date; rejectReason: string | null } | null;
}

/**
 * The owner's own view of a record on "Hồ sơ của tôi" (QT-21 j, UC 4.2 H1a, H1b): the numbers
 * masked, the request that waits, the rejection of the latest one, and whether a new request may
 * be sent now (an active company, nothing waiting).
 */
export const toProfilePersonalData = (
  row: TEmployeeRow,
  decrypt: (stored: string) => string,
  { callerId, isCompanyActive, pending, latest }: IOwnRecordRequests,
): IProfilePersonalData => {
  const detail = toEmployeeDetail(row, decrypt, null);
  return {
    employeeId: detail.id,
    employeeCode: detail.code,
    companyId: detail.companyId,
    companyName: detail.companyName,
    isCompanyActive,
    payrollAccount: detail.payrollAccount,
    citizenId: detail.citizenId,
    personalTaxCode: detail.personalTaxCode,
    socialInsuranceNo: detail.socialInsuranceNo,
    pendingRequest: pending && {
      id: pending.id,
      kind: pending.kind,
      submittedAt: pending.submittedAt.toISOString(),
      canWithdraw: pending.submittedById === callerId,
    },
    lastRejectedRequest:
      latest?.status === EPayrollRequestStatus.Rejected
        ? { submittedAt: latest.submittedAt.toISOString(), reason: latest.rejectReason ?? '' }
        : null,
    canSubmitPayrollRequest: isCompanyActive && pending === null,
  };
};
