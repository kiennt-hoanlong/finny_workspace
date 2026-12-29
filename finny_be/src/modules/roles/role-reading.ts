import { EAuditAction, EAuditObjectType, ECompanyRole } from '@finny/shared';
import { IVersionedRecord } from '../access-control/record-versions.service';
import { composeAssignmentKeys } from '../audit-log/user-history.rules';

/** The key of an assignment in the log: a save covers one person at one company. */
export const composeAssignmentKey = (userId: string, companyId: string): string =>
  `${userId}:${companyId}`;

export interface IHeldRole {
  role: ECompanyRole;
  assignedAt: Date;
}

/** Whether the page was opened on the roles the person holds there now, in any order. */
export const isSameReading = (
  held: readonly IHeldRole[],
  expected: readonly ECompanyRole[],
): boolean =>
  held.length === new Set(expected).size && held.every(({ role }) => expected.includes(role));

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
