import { EAuditAction, EAuditObjectType, ECompanyRole } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { IVersionedRecord } from '../access-control/record-versions.service';
import { composeAssignmentKeys } from '../audit-log/user-history.rules';

/** The key of an assignment in the log: a save covers one person at one company. */
export const composeAssignmentKey = (userId: string, companyId: string): string =>
  `${userId}:${companyId}`;

export interface IHeldRole {
  role: ECompanyRole;
  assignedAt: Date;
}

/**
 * Whether the page was opened on the roles the person holds there now, in any order. A page loaded
 * before it sent them (`expected` left out) is taken at its word.
 */
export const isSameReading = (
  held: readonly IHeldRole[],
  expected: readonly ECompanyRole[] | undefined,
): boolean =>
  expected === undefined ||
  (held.length === new Set(expected).size && held.every(({ role }) => expected.includes(role)));

/** The lines that gave the role: in a save, or alone by the setup or a new company. */
export const matchRoleGiven = (role: ECompanyRole): Prisma.AuditLogWhereInput => ({
  action: EAuditAction.Create,
  OR: [
    { after: { path: ['assignedRoles'], array_contains: [role] } },
    { after: { path: ['role'], equals: role } },
  ],
});

/** The lines that took the role away. */
export const matchRoleTaken = (role: ECompanyRole): Prisma.AuditLogWhereInput => ({
  action: EAuditAction.Delete,
  before: { path: ['removedRoles'], array_contains: [role] },
});

/**
 * "Các vai trò của một người tại một pháp nhân", one record of FIN-01 mục 6 dòng 7. The setup and
 * the creation of a company log one role under a key of its own.
 */
export const composeAssignmentRecord = (
  subject: { id: string; name: string },
  company: { id: string; name: string },
  held: readonly IHeldRole[],
): IVersionedRecord => {
  const lastAssigned = Math.max(...held.map(({ assignedAt }) => assignedAt.getTime()));
  return {
    objectType: EAuditObjectType.UserCompanyRole,
    objectId: composeAssignmentKeys(subject.id, [company.id]),
    companyId: company.id,
    actions: [EAuditAction.Create, EAuditAction.Delete],
    names: [subject.name, company.name],
    // Only used when the log knows of no change: no moment is told of roles nobody holds.
    updatedAt: Number.isFinite(lastAssigned) ? new Date(lastAssigned) : new Date(),
  };
};
