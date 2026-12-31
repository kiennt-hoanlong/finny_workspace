import {
  EAuditAction,
  EAuditObjectType,
  ECompanyRole,
  ERecordHistoryChange,
  ERecordHistoryField,
} from '@finny/shared';
import { UserStatus } from '@prisma/client';
import {
  composeCodedName,
  composeFieldDrafts,
  composeHistoryDraft,
  IHistoryField,
  IHistoryLine,
  IRawHistoryRow,
  THistoryRowDraft,
  toHistoryRows,
  valuesOf,
} from './record-history.rules';

/** The fields of a user account, in the order of its form (FIN-01 Bảng 4.4). */
export const USER_HISTORY_FIELDS: readonly IHistoryField[] = [
  { field: ERecordHistoryField.Name, key: 'name' },
  { field: ERecordHistoryField.Email, key: 'email' },
  { field: ERecordHistoryField.Phone, key: 'phone' },
  {
    field: ERecordHistoryField.DefaultCompany,
    key: 'defaultCompanyId',
    reference: 'COMPANY_DISPLAY',
  },
];

const STATUS_CHANGES: Readonly<Record<string, ERecordHistoryChange>> = {
  [`${UserStatus.ACTIVE}>${UserStatus.LOCKED}`]: ERecordHistoryChange.Locked,
  [`${UserStatus.LOCKED}>${UserStatus.ACTIVE}`]: ERecordHistoryChange.Unlocked,
};

/**
 * Every key a line about the roles of the user at one of the companies may have: `user:company`
 * for an assignment or a removal, `user:company:role` for one written by the setup or by a new
 * company.
 */
export const composeAssignmentKeys = (userId: string, companyIds: readonly string[]): string[] =>
  companyIds.flatMap((companyId) => [
    `${userId}:${companyId}`,
    ...Object.values(ECompanyRole).map((role) => `${userId}:${companyId}:${role}`),
  ]);

const textsOf = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [];

/**
 * One row per role the line gave or took. `roles`, every role held then, is not enough to tell:
 * the log keeps no value before a creation nor after a deletion, so the line names the roles it is
 * about (`assignedRoles`, `removedRoles`), or the one role the setup and a new company write.
 */
const composeRoleDrafts = ({ before, after }: IHistoryLine): THistoryRowDraft[] => {
  const [from, to] = [valuesOf(before), valuesOf(after)];
  const companyId = to.companyId ?? from.companyId;
  const at = {
    reference: 'ROLE',
    companyId: typeof companyId === 'string' ? companyId : null,
  } as const;
  const assigned = typeof to.role === 'string' ? [to.role] : textsOf(to.assignedRoles);
  return [
    ...assigned.map((role) =>
      composeHistoryDraft(ERecordHistoryChange.RoleAssigned, { ...at, after: role }),
    ),
    ...textsOf(from.removedRoles).map((role) =>
      composeHistoryDraft(ERecordHistoryChange.RoleRemoved, { ...at, before: role }),
    ),
  ];
};

/**
 * What an update that changes no field shown did to the way in. The row never has a value: these
 * lines hold the end of a temporary password and IP addresses, which the history does not show
 * (FIN-21 UC-03).
 */
const findAccessChange = (
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): ERecordHistoryChange | null => {
  if (after.passwordChanged === true) {
    return ERecordHistoryChange.PasswordChanged;
  }
  if ('temporaryLocks' in before) {
    return ERecordHistoryChange.TemporaryLockRemoved;
  }
  return typeof after.tempPasswordUntil === 'string'
    ? ERecordHistoryChange.TemporaryPasswordIssued
    : null;
};

const composeAccountDrafts = (line: IHistoryLine): THistoryRowDraft[] => {
  const [before, after] = [valuesOf(line.before), valuesOf(line.after)];
  if (line.action === EAuditAction.Create) {
    const { name, email } = after;
    return [
      composeHistoryDraft(ERecordHistoryChange.Created, {
        after:
          typeof name === 'string' && typeof email === 'string'
            ? composeCodedName(name, email)
            : null,
      }),
    ];
  }
  if (line.action === EAuditAction.EmergencyLock) {
    return [composeHistoryDraft(ERecordHistoryChange.EmergencyLocked)];
  }
  if (line.action !== EAuditAction.Update) {
    return [];
  }
  const statusChange = STATUS_CHANGES[`${String(before.status)}>${String(after.status)}`];
  const drafts = [
    ...(statusChange ? [composeHistoryDraft(statusChange)] : []),
    ...composeFieldDrafts(before, after, USER_HISTORY_FIELDS),
  ];
  // An unlock and a new email may come with a temporary password: they are told as one change.
  const accessChange = drafts.length === 0 ? findAccessChange(before, after) : null;
  return accessChange ? [composeHistoryDraft(accessChange)] : drafts;
};

/**
 * The rows one audit line gives in the history of a user account (FIN-01 UC 4.5 step 7): what was
 * done to the account, and each role assigned or removed (FIN-21 UC-03 step 1).
 */
export const explodeUserLine = (line: IHistoryLine): IRawHistoryRow[] =>
  toHistoryRows(
    line,
    line.objectType === EAuditObjectType.UserCompanyRole
      ? composeRoleDrafts(line)
      : composeAccountDrafts(line),
  );
