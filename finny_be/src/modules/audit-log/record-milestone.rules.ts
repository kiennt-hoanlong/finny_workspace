import {
  AUDIT_OBJECT_MODULES,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ERecordHistoryChange,
  IRecordHistoryEntry,
} from '@finny/shared';
import {
  composeHistoryDraft,
  IHistoryField,
  IHistoryLine,
  IRawHistoryRow,
  showHistoryValue,
  THistoryRowDraft,
  valuesOf,
} from './record-history.rules';

/** One audit line about a record, with what decides who may read its values. */
export interface IMilestoneLine extends IHistoryLine {
  module: string | null;
  /** `null` for data shared by every company. */
  companyId: string | null;
}

/** A row of a comparison before the ids of related records are replaced by their names. */
export interface IRawComparisonRow extends IRawHistoryRow {
  isChanged: boolean;
  key: string | null;
}

/** A milestone before the ids of related records are replaced by their names. */
export interface IRawMilestone extends Omit<IRecordHistoryEntry, 'changes' | 'comparison'> {
  module: EAuditModule | null;
  /** The line was written under no module at all, not under one this code does not know. */
  isModuleless: boolean;
  companyId: string | null;
  changes: IRawHistoryRow[];
  comparison: IRawComparisonRow[] | null;
}

/**
 * The actions that change data (FIN-21 UC-03 step 1: rows 1 to 6, 8 to 11, 17, 18 and 23 of the
 * list of logged actions), and the three this code logs that the list no longer names but that
 * change a record all the same. Anything else, a new action included, stays out of a history.
 */
const HISTORY_ACTIONS: ReadonlySet<string> = new Set([
  EAuditAction.Create,
  EAuditAction.Update,
  EAuditAction.Delete,
  EAuditAction.Post,
  EAuditAction.Cancel,
  EAuditAction.LockPeriod,
  EAuditAction.Reopen,
  EAuditAction.ChangePolicy,
  EAuditAction.ConfirmDifference,
  EAuditAction.BackupRestore,
  EAuditAction.EmergencyLock,
  EAuditAction.AmendPosted,
  EAuditAction.Unpost,
  EAuditAction.Reverse,
  EAuditAction.Approve,
]);

export const isHistoryAction = (action: string): boolean => HISTORY_ACTIONS.has(action);

/** Every action a history reads, for the query that finds its lines. */
export const HISTORY_ACTION_LIST: readonly string[] = [...HISTORY_ACTIONS];

const MODULES: ReadonlySet<string> = new Set(Object.values(EAuditModule));

const OBJECT_MODULES: Readonly<Record<string, EAuditModule | undefined>> = AUDIT_OBJECT_MODULES;

/**
 * The module whose View cell opens the values of a line (FIN-21 "Xem giá trị trước, giá trị sau").
 * A line written without one takes the module of its kind of record; `null` when neither tells.
 */
export const moduleOfLine = ({ module, objectType }: IMilestoneLine): EAuditModule | null => {
  if (module !== null && MODULES.has(module)) {
    return module as EAuditModule;
  }
  return OBJECT_MODULES[objectType] ?? null;
};

const LINK_CHANGES: Readonly<Record<string, ERecordHistoryChange | undefined>> = {
  [EAuditAction.Create]: ERecordHistoryChange.FileAttached,
  [EAuditAction.Update]: ERecordHistoryChange.FileEdited,
  [EAuditAction.Delete]: ERecordHistoryChange.FileDetached,
};

const fileNameOf = (values: Record<string, unknown>): string | null =>
  typeof values.fileName === 'string' ? values.fileName : null;

/**
 * What a line about a file link of the record did (FIN-21 UC-03 step 1, "Nhật ký của việc trên
 * tệp"): the file is named on the side the line has.
 */
export const composeLinkDrafts = ({
  action,
  before,
  after,
}: IMilestoneLine): THistoryRowDraft[] => {
  const change = LINK_CHANGES[action];
  if (!change) {
    return [];
  }
  return [
    composeHistoryDraft(
      change,
      change === ERecordHistoryChange.FileDetached
        ? { before: fileNameOf(valuesOf(before)) }
        : { after: fileNameOf(valuesOf(after)) },
    ),
  ];
};

const composeFieldComparison = (
  line: IMilestoneLine,
  fields: readonly IHistoryField[],
  decrypt?: (stored: string) => string,
): IRawComparisonRow[] => {
  const before = valuesOf(line.before);
  const after = valuesOf(line.after);
  return fields
    .filter(({ key }) => key in before || key in after)
    .map((shown, index) => ({
      id: `${line.seq}-c${index}`,
      occurredAt: line.occurredAt.toISOString(),
      actorName: line.actorName,
      ...composeHistoryDraft(ERecordHistoryChange.Updated, {
        field: shown.field,
        before: showHistoryValue(shown, before[shown.key], decrypt),
        after: showHistoryValue(shown, after[shown.key], decrypt),
        reference: shown.reference ?? null,
      }),
      isChanged: before[shown.key] !== after[shown.key],
      key: null,
    }));
};

/**
 * The table that compares the two sides of a line (FIN-21 UC-03 step 3): every field of `fields`
 * the line holds. A line of a record without such a table, or that holds none of its fields,
 * compares the changes it was read as; `null` when those carry no value either.
 */
export const composeComparison = (
  line: IMilestoneLine,
  rows: readonly IRawHistoryRow[],
  fields: readonly IHistoryField[] = [],
  decrypt?: (stored: string) => string,
): IRawComparisonRow[] | null => {
  const byField = composeFieldComparison(line, fields, decrypt);
  if (byField.length > 0) {
    return byField;
  }
  const valued = rows.filter(({ before, after }) => before !== null || after !== null);
  return valued.length === 0
    ? null
    : valued.map((row, index) => ({
        ...row,
        id: `${line.seq}-c${index}`,
        isChanged: true,
        key: null,
      }));
};

/** The milestone of one line; `null` when the line changed nothing a history shows. */
export const composeMilestone = (
  line: IMilestoneLine,
  rows: IRawHistoryRow[],
  comparison: IRawComparisonRow[] | null,
): IRawMilestone | null =>
  rows.length === 0
    ? null
    : {
        id: String(line.seq),
        occurredAt: line.occurredAt.toISOString(),
        actorName: line.actorName,
        action: line.action,
        module: moduleOfLine(line),
        isModuleless: line.module === null,
        companyId: line.companyId,
        changes: rows,
        comparison,
        isValueHidden: false,
      };

/**
 * A milestone for whoever may not read its values (FIN-21 UC-03 E3): the moment, the person and
 * the action stay, no value and no name of a field leaves the server.
 */
export const hideMilestoneValues = (milestone: IRawMilestone): IRawMilestone => ({
  ...milestone,
  changes: [],
  comparison: null,
  isValueHidden: true,
});

/** The kind of record a file link key is about never needs reading: only the prefix is matched. */
export const isFileLinkLine = ({ objectType }: IHistoryLine): boolean =>
  objectType === EAuditObjectType.FileLink;
