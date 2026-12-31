import {
  EAuditAction,
  EAuditObjectType,
  ERecordHistoryChange,
  ERecordHistoryField,
} from '@finny/shared';
import {
  composeFieldDrafts,
  composeHistoryDraft,
  IHistoryField,
  IHistoryLine,
  IRawHistoryRow,
  THistoryRowDraft,
  toHistoryRows,
  valuesOf,
} from './record-history.rules';

/** The fields of a role, in the order of its form (FIN-01 Bảng 4.11e). */
export const ROLE_HISTORY_FIELDS: readonly IHistoryField[] = [
  { field: ERecordHistoryField.Name, key: 'displayName' },
  { field: ERecordHistoryField.Description, key: 'description' },
];

const isOn = (value: unknown): boolean => valuesOf(value).isOn === true;

/** A line about one cell of the matrix has the key `role:cell`. */
const composeCellDraft = ({ objectId, before, after }: IHistoryLine): THistoryRowDraft =>
  composeHistoryDraft(ERecordHistoryChange.PermissionChanged, {
    permissionCode: objectId?.slice(objectId.indexOf(':') + 1) ?? null,
    before: isOn(before),
    after: isOn(after),
  });

/**
 * The rows one audit line gives in the history of a role (FIN-01 UC 4.11 step 7): one per field
 * changed, one per cell switched. Only edits count: the cells the setup switched on, whose lines are
 * creations, are how a role starts and no change of it.
 */
export const explodeRoleLine = (line: IHistoryLine): IRawHistoryRow[] => {
  if (line.action !== EAuditAction.Update) {
    return [];
  }
  return toHistoryRows(
    line,
    line.objectType === EAuditObjectType.RolePermission
      ? [composeCellDraft(line)]
      : composeFieldDrafts(valuesOf(line.before), valuesOf(line.after), ROLE_HISTORY_FIELDS),
  );
};
