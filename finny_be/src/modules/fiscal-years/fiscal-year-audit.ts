import { EAuditAction, EAuditModule, EAuditObjectType } from '@finny/shared';
import { diffFields } from '../../common/rules/diff-fields';
import { IAuditEntry } from '../audit-log/audit-log.service';

interface IAuditedYear {
  id: string;
  companyId: string;
}

/** A line of the audit log about one fiscal year, its periods counted in `periodCount`. */
export const composeFiscalYearEntry = (
  action: EAuditAction,
  year: IAuditedYear,
  before: Record<string, unknown> | null,
  after: Record<string, unknown> | null,
): IAuditEntry => ({
  action,
  module: EAuditModule.Fin02,
  objectType: EAuditObjectType.FiscalYear,
  objectId: year.id,
  companyId: year.companyId,
  before: before && { ...before },
  after: after && { ...after },
});

/**
 * "Kỳ đầu tiên dùng Finny" belongs to the company (FIN-02 QT-14.1): the first year opened, edited
 * or deleted moves it, which is a line "Sửa" of the company itself. Without it, whoever edits the
 * company meanwhile would be told of an older change.
 */
export const composeFirstPeriodMoveEntry = (
  companyId: string,
  from: string | null,
  to: string | null,
): IAuditEntry => ({
  action: EAuditAction.Update,
  module: EAuditModule.Fin02,
  objectType: EAuditObjectType.Company,
  objectId: companyId,
  companyId,
  before: { firstPeriodStart: from },
  after: { firstPeriodStart: to },
});

/** QT-62: one line of the fields changed; `null` when the save changed nothing. */
export const composeFiscalYearUpdateEntry = (
  year: IAuditedYear,
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): IAuditEntry | null => {
  const diff = diffFields(before, after);
  return Object.keys(diff.after).length > 0
    ? composeFiscalYearEntry(EAuditAction.Update, year, diff.before, diff.after)
    : null;
};
