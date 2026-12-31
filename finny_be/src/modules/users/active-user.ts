import { EmployeeStatus, Prisma, UserStatus } from '@prisma/client';

/** FIN-01 QT-43.4: someone with employee records, every one of them ended. */
export const RESIGNED_USER_WHERE = {
  employees: { some: {}, every: { status: EmployeeStatus.RESIGNED } },
} as const satisfies Prisma.UserWhereInput;

/** The same rule for the statuses of the records, already read. */
export const isResignedEverywhere = (employeeStatuses: readonly EmployeeStatus[]): boolean =>
  employeeStatuses.length > 0 &&
  employeeStatuses.every((status) => status === EmployeeStatus.RESIGNED);

/**
 * The same rule for a raw statement, as one value about the row `u` of "users". Someone without any
 * record gives no row to aggregate, hence the `COALESCE` (QT-43.4 c).
 */
export const HAS_RESIGNED_SQL = Prisma.sql`
  SELECT COALESCE(bool_and(e."status" = ${EmployeeStatus.RESIGNED}::"EmployeeStatus"), false)
  FROM "employees" AS e
  WHERE e."userId" = u."id"`;

/**
 * FIN-01 QT-10 b, the one meaning of "active": the account is not locked (a temporary lock does
 * not count) and its owner has not resigned everywhere. The last-holder count, the recipients of
 * control notices and the emergency lock all read it from here.
 */
export const ACTIVE_USER_WHERE = {
  status: UserStatus.ACTIVE,
  NOT: RESIGNED_USER_WHERE,
} as const satisfies Prisma.UserWhereInput;

/**
 * FIN-01 QT-43.7 b: nobody with a last working day on their record at the company is newly chosen as
 * its chief accountant or legal representative. The day stays on a resigned record until the person
 * works again.
 */
export const notLeavingWhere = (companyId: string) =>
  ({
    employees: { none: { companyId, resignationDate: { not: null } } },
  }) satisfies Prisma.UserWhereInput;
