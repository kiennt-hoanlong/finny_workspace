import { EApiErrorCode, TDepartmentStaffIssue } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { isForeignKeyViolation, uniqueViolationFields } from '../../database/prisma-errors';

const conflict = (code: EApiErrorCode, message: string, mentions?: string[]): AppException =>
  new AppException(HttpStatus.CONFLICT, code, message, mentions ? { mentions } : {});

/** The refusals of FIN-01 UC 4.7 that are not about one field of the form. */
export const departmentRefusal = {
  changed: () =>
    conflict(
      EApiErrorCode.DepartmentChanged,
      'Someone else changed this department. Reload the page.',
    ),
  /** MSG-CHUNG-10. */
  removed: (mentions: string[]) =>
    conflict(EApiErrorCode.DepartmentRemoved, 'The department was deleted', mentions),
  hasActiveChildren: () =>
    conflict(EApiErrorCode.DepartmentHasActiveChildren, 'The department has active children'),
  hasStaff: (name: string, details: TDepartmentStaffIssue[]) =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.DepartmentHasStaff,
      'Someone works in the department, or it has a head',
      { mentions: [name], details },
    ),
  parentInactive: (parentCode: string) =>
    conflict(EApiErrorCode.DepartmentParentInactive, 'The parent department is inactive', [
      parentCode,
    ]),
  inUse: () =>
    conflict(
      EApiErrorCode.DepartmentInUse,
      'An employee record or a child department names this department',
    ),
} as const;

// What Prisma names for the unique index of a code within a company.
const CODE_TARGETS: ReadonlySet<string> = new Set(['code', 'departments_companyId_code_key']);

/** Whether the unique index of the code in the company refused a write (QT-17 b, E07). */
export const isDepartmentCodeTaken = (error: unknown): boolean =>
  uniqueViolationFields(error).some((field) => CODE_TARGETS.has(field));

/**
 * Whether the partial unique index of one marked department a company refused a write (QT-17 h,
 * 3f, E38): two saves marked two departments at the same moment.
 */
export const isHrFlagTaken = (error: unknown): boolean => {
  const fields = uniqueViolationFields(error);
  // The index is written in SQL: Prisma names it, or its one column.
  return (
    fields.includes('departments_one_hr_per_company_key') ||
    (fields.length === 1 && fields[0] === 'companyId')
  );
};

/**
 * Whether a foreign key refused a write because a department it names went, or is still named:
 * a parent deleted while a child was added under it, or a department deleted while a record or a
 * child was added to it (E09).
 */
export const isDepartmentReferenceBroken = (error: unknown): boolean =>
  isForeignKeyViolation(error, 'parentId') || isForeignKeyViolation(error, 'departmentId');
