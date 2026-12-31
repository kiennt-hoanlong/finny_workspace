import { EApiErrorCode } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { uniqueViolationFields } from '../../database/prisma-errors';

const conflict = (code: EApiErrorCode, message: string, mentions?: string[]): AppException =>
  new AppException(HttpStatus.CONFLICT, code, message, mentions ? { mentions } : {});

/** The refusals of FIN-01 UC 4.6 that are not about one field of the form. */
export const companyRefusal = {
  /** MSG-CHUNG-04: someone else stopped it, or put it back to work, first. */
  statusChanged: () =>
    conflict(EApiErrorCode.CompanyStatusChanged, 'Someone else has done this already'),
  inactive: () =>
    new AppException(
      HttpStatus.FORBIDDEN,
      EApiErrorCode.CompanyInactive,
      'This company is inactive: it can only be reactivated',
    ),
  isRoot: () => conflict(EApiErrorCode.CompanyIsRoot, 'The root company is never deactivated'),
  isWorkingCompany: () =>
    conflict(
      EApiErrorCode.CompanyIsWorkingCompany,
      'Switch to another company before deactivating this one',
    ),
  hasActiveSubsidiaries: (names: string[]) =>
    conflict(
      EApiErrorCode.CompanyHasActiveSubsidiaries,
      'The company is the parent of an active company',
      names,
    ),
  parentInactive: (parentCode: string) =>
    conflict(EApiErrorCode.CompanyParentInactive, 'The parent company is inactive', [parentCode]),
  noActiveAdministrator: () =>
    conflict(
      EApiErrorCode.CompanyHasNoActiveAdministrator,
      'No active user holds the administrator role at this company',
    ),
} as const;

// What Prisma names for the unique indexes of `companies`: the column, or the index itself.
const UNIQUE_TARGETS = {
  code: new Set(['code', 'companies_code_key']),
  taxCode: new Set(['taxCode', 'companies_taxCode_key']),
} as const;

/** The field whose unique index refused a write of a company; `null` for any other error. */
export const findTakenCompanyField = (error: unknown): 'code' | 'taxCode' | null => {
  const fields = uniqueViolationFields(error);
  if (fields.some((field) => UNIQUE_TARGETS.code.has(field))) {
    return 'code';
  }
  return fields.some((field) => UNIQUE_TARGETS.taxCode.has(field)) ? 'taxCode' : null;
};
