import { EApiErrorCode } from '@finny/shared';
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
  hasActiveChildren: () =>
    conflict(EApiErrorCode.DepartmentHasActiveChildren, 'The department has active children'),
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
 * Whether a foreign key refused a write because a department it names went, or is still named:
 * a parent deleted while a child was added under it, or a department deleted while a record or a
 * child was added to it (E09).
 */
export const isDepartmentReferenceBroken = (error: unknown): boolean =>
  isForeignKeyViolation(error, 'parentId') || isForeignKeyViolation(error, 'departmentId');
