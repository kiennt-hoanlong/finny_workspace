import { EApiErrorCode } from '@finny/shared';

import { formatRecordChange, hasErrorCode } from '@/lib';

import type { TFunction } from 'i18next';

/**
 * The indicator of a cash line was changed since the box read it (UC 4.14, 4c): by someone else
 * (MSG-CHUNG-02), or by the user in another browser tab (MSG-CHUNG-03). `null` for any other
 * failure; an entry amended meanwhile is told by `formatEntryChange`.
 */
export const formatLineChange = (
  t: TFunction<'cashFlow'>,
  tCommon: TFunction<'common'>,
  error: unknown,
): string | null => {
  const isOwn = hasErrorCode(error, EApiErrorCode.CashFlowLineChangedByYou);
  if (!isOwn && !hasErrorCode(error, EApiErrorCode.CashFlowLineStale)) return null;
  const [entry = '', ...change] = error.mentions;
  return formatRecordChange(
    tCommon,
    isOwn ? 'changedByYou' : 'changed',
    t('edit.record', { entry }),
    change,
  );
};
