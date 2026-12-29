import { EApiErrorCode, IApiErrorDetail } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { uniqueViolationFields } from '../../database/prisma-errors';

const conflict = (code: EApiErrorCode, message: string, mentions?: string[]): AppException =>
  new AppException(HttpStatus.CONFLICT, code, message, mentions ? { mentions } : {});

/** The refusals of FIN-01 UC 4.8 that are not about one field of the form. */
export const employeeRefusal = {
  permissionDenied: () =>
    new AppException(
      HttpStatus.FORBIDDEN,
      EApiErrorCode.PermissionDenied,
      'You do not have permission to do this',
    ),
  changed: () =>
    conflict(EApiErrorCode.EmployeeChanged, 'Someone else changed this record. Reload the page.'),
  /** MSG-CHUNG-10. */
  removed: (mentions: string[]) =>
    conflict(EApiErrorCode.EmployeeRemoved, 'The record was deleted', mentions),
  stateChanged: () =>
    conflict(EApiErrorCode.EmployeeStateChanged, 'The record is no longer in a state for this'),
  /** A warning to accept first: send again with its code in `acknowledged`. */
  warning: (code: EApiErrorCode, mentions: string[], details?: IApiErrorDetail[]) =>
    new AppException(HttpStatus.CONFLICT, code, 'Confirm the warning and send again', {
      mentions,
      details,
    }),
} as const;

/** Which unique index of the employees table refused a write, as the form names the field. */
const UNIQUE_FIELDS: readonly [string, string][] = [
  ['employees_companyId_code_key', 'code'],
  ['employees_companyId_code_ci_key', 'code'],
  ['employees_companyId_userId_key', 'userId'],
  ['employees_companyId_citizenIdHash_key', 'citizenId'],
  ['employees_companyId_personalTaxCodeHash_key', 'personalTaxCode'],
  ['employees_companyId_socialInsuranceNoHash_key', 'socialInsuranceNo'],
  ['code', 'code'],
  ['userId', 'userId'],
  ['citizenIdHash', 'citizenId'],
  ['personalTaxCodeHash', 'personalTaxCode'],
  ['socialInsuranceNoHash', 'socialInsuranceNo'],
];

/** The form field a unique index of the table refused (5b, 5c, 5d, E03, E04); `null` for none. */
export const takenEmployeeField = (error: unknown): string | null => {
  const fields = uniqueViolationFields(error);
  return UNIQUE_FIELDS.find(([target]) => fields.includes(target))?.[1] ?? null;
};

/** Whether the partial unique index of one waiting request per record refused a write (Đ2e). */
export const isRequestAlreadyPending = (error: unknown): boolean =>
  uniqueViolationFields(error).includes('payroll_account_requests_one_pending_key') ||
  uniqueViolationFields(error).includes('employeeId');
