import { EAuditObjectType, ECompanyRole } from '@finny/shared';

/** The record a history is read of, by kind and id. */
export interface IHistoryTarget {
  objectType: EAuditObjectType;
  objectId: string;
}

const ROLES: ReadonlySet<string> = new Set(Object.values(ECompanyRole));
const KINDS: ReadonlySet<string> = new Set(Object.values(EAuditObjectType));

const isKind = (value: string): value is EAuditObjectType => KINDS.has(value);

/**
 * The record whose history a line opens (FIN-21 UC-02 step 6). A line about a part of a record has
 * no page of its own and shows in the history of the record it belongs to (UC-03 step 1): a role
 * assigned to a user opens that user, a cell of a role that role, a linked file the record it is
 * linked to. `null` when the key of the line names no record.
 */
export const resolveHistoryTarget = ({
  objectType,
  objectId,
}: IHistoryTarget): IHistoryTarget | null => {
  const [first = '', second = ''] = objectId.split(':');
  switch (objectType) {
    case EAuditObjectType.UserCompanyRole:
      return first ? { objectType: EAuditObjectType.User, objectId: first } : null;
    case EAuditObjectType.RolePermission:
      return ROLES.has(first) ? { objectType: EAuditObjectType.Role, objectId: first } : null;
    case EAuditObjectType.Role:
      return ROLES.has(objectId) ? { objectType, objectId } : null;
    case EAuditObjectType.FileLink:
      return isKind(first) && second ? { objectType: first, objectId: second } : null;
    default:
      return { objectType, objectId };
  }
};
