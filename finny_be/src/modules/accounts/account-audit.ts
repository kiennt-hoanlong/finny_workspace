import { EAuditAction, EAuditModule, EAuditObjectType, EManualControlLevel } from '@finny/shared';
import { IAuditEntry } from '../audit-log/audit-log.service';

interface IAuditedAccount {
  id: string;
  companyId: string | null;
  manualControlLevel: EManualControlLevel;
}

/** A line of the audit log about one account; a shared account belongs to no company. */
export const composeAccountEntry = (
  action: EAuditAction,
  account: Pick<IAuditedAccount, 'id' | 'companyId'>,
  before: object | null,
  after: object | null,
): IAuditEntry => ({
  action,
  module: EAuditModule.Fin02,
  objectType: EAuditObjectType.Account,
  objectId: account.id,
  companyId: account.companyId,
  before: before && { ...before },
  after: after && { ...after },
});

/** The fields of `after` whose value differs in `before`, on both sides. */
export const diffFields = (
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): { before: Record<string, unknown>; after: Record<string, unknown> } => {
  const keys = Object.keys(after).filter((key) => before[key] !== after[key]);
  return {
    before: Object.fromEntries(keys.map((key) => [key, before[key]])),
    after: Object.fromEntries(keys.map((key) => [key, after[key]])),
  };
};

/**
 * Issue #5: a child raised with its parent (QT-81 c) has its own Đổi chính sách line, naming the
 * parent it followed so its history reads "nâng theo 6417".
 */
export const composeRaisedEntry = (
  child: IAuditedAccount,
  level: EManualControlLevel,
  followedCode: string,
): IAuditEntry =>
  composeAccountEntry(
    EAuditAction.ChangePolicy,
    child,
    { manualControlLevel: child.manualControlLevel },
    { manualControlLevel: level, followedCode },
  );

/** QT-62: one line of the fields changed; a new control level is a line of its own (QT-84). */
export const composeUpdateEntries = (
  account: IAuditedAccount & Record<string, unknown>,
  fields: Record<string, unknown>,
  level: EManualControlLevel,
): IAuditEntry[] => {
  const diff = diffFields(account, fields);
  const entries =
    Object.keys(diff.after).length > 0
      ? [composeAccountEntry(EAuditAction.Update, account, diff.before, diff.after)]
      : [];
  if (level !== account.manualControlLevel) {
    entries.push(
      composeAccountEntry(
        EAuditAction.ChangePolicy,
        account,
        { manualControlLevel: account.manualControlLevel },
        { manualControlLevel: level },
      ),
    );
  }
  return entries;
};
