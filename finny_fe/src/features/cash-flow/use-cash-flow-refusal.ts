import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatEntryChange, formatMonth, readLockedPeriod } from '@/features/journal';
import { getErrorTextWithCode, getWriteErrorText, hasErrorCode, isUndoneWrite } from '@/lib';

import { readSplitMismatch } from './issues';
import { formatLineChange } from './line-change-text';

import type { ApiError } from '@/lib';

/** The refusals of routes 6.2 to 6.5 the screen has one sentence for. */
const OWN_CODES = [
  EApiErrorCode.CashFlowLineNotFound,
  EApiErrorCode.CashFlowEntryNotPosted,
  EApiErrorCode.CashFlowEntryIsReversal,
  // Of a backend before v0.4.0, which does not name the total line.
  EApiErrorCode.CashFlowIndicatorIsTotal,
] as const;

/** A write refused because the user no longer holds the cell: the box "Không có quyền" (K7). */
export const isForbidden = (error: unknown): boolean =>
  hasErrorCode(error, EApiErrorCode.Forbidden, EApiErrorCode.PermissionDenied);

/** A choice of a total line of B03 (UC 4.14, 4b): under the select when there is one select. */
export const isTotalIndicator = (error: unknown): error is ApiError =>
  hasErrorCode(error, EApiErrorCode.CashFlowIndicatorIsTotal);

/**
 * A refusal the box "Sửa chỉ tiêu" does not tell above its fields: "Không có quyền" is a box of its
 * own, 4a is under the parts, and 4b under the select of one indicator (Figma 1683:265584).
 */
export const isToldElsewhere = (error: unknown, isSplitting: boolean): boolean =>
  isForbidden(error) ||
  readSplitMismatch(error) !== null ||
  (!isSplitting && isTotalIndicator(error));

/** What failed: reading the line, "Lưu" of "Sửa chỉ tiêu", or "Lưu" of "Gán chỉ tiêu". */
export type TCashFlowWork = 'read' | 'edit' | 'bulk';

/**
 * What to tell the user of a failure: the sentence of UC 4.14 for the rules of the flow (3a, 4b,
 * 4c), the common one for the rest (MSG-CHUNG-34 for a lost "Lưu", MSG-CHUNG-36 for one undone
 * half-way).
 */
export const useCashFlowRefusal = (work: TCashFlowWork) => {
  const { t } = useTranslation('cashFlow');
  const { t: tCommon } = useTranslation('common');
  const { t: tJournal } = useTranslation('journal');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';

  return (error: unknown): string => {
    const lockedPeriod = readLockedPeriod(error);
    if (lockedPeriod) return t('errors.PERIOD_LOCKED', { period: formatMonth(lockedPeriod) });
    if (hasErrorCode(error, EApiErrorCode.CompanyInactive)) {
      return tCommon('company.inactiveNotice', { company });
    }
    const change =
      formatLineChange(t, tCommon, error) ?? formatEntryChange(tJournal, tCommon, error);
    if (change) return change;
    const total = isTotalIndicator(error) ? error.mentions[0] : undefined;
    if (total) return t('edit.totalChosen', { code: total });
    const code = OWN_CODES.find((own) => hasErrorCode(error, own));
    if (code) return t(`errors.${code}`);
    if (work === 'read') {
      const text = getErrorTextWithCode(error);
      return tCommon(text.key, { code: text.code });
    }
    return isUndoneWrite(error) ? t(`errors.undone.${work}`) : getWriteErrorText(error, tCommon);
  };
};
