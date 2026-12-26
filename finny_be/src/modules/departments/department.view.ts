import { IDepartment } from '@finny/shared';
import { Prisma } from '@prisma/client';

export const DEPARTMENT_SELECT = {
  id: true,
  code: true,
  name: true,
  parentId: true,
  status: true,
  isHrDepartment: true,
  updatedAt: true,
  head: { select: { id: true, fullName: true } },
} as const satisfies Prisma.DepartmentSelect;

export type TDepartmentRow = Prisma.DepartmentGetPayload<{ select: typeof DEPARTMENT_SELECT }>;

/**
 * The head is stored by account; it is shown by the employee record of that account here. Fields
 * are picked one by one: a row read with more columns must not answer them.
 */
export const toDepartment = ({
  id,
  code,
  name,
  parentId,
  status,
  isHrDepartment,
  head,
  updatedAt,
}: TDepartmentRow): IDepartment => ({
  id,
  code,
  name,
  parentId,
  head: head && { employeeId: head.id, name: head.fullName },
  status,
  isHrDepartment,
  updatedAt: updatedAt.toISOString(),
});
