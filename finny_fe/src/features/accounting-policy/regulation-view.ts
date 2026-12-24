import { describeUnlockedAccounts } from './policy-error-text';

import type { IAccountingRegulation } from '@finny/shared';
import type { TFunction } from 'i18next';

/**
 * QT-93 b: the row selected once one is deleted, the one above, or below for the first; none
 * when the list is left empty.
 */
export const findNeighbourId = (
  rows: readonly IAccountingRegulation[],
  id: string,
): string | null => {
  const index = rows.findIndex((row) => row.id === id);
  return rows[index - 1]?.id ?? rows[index + 1]?.id ?? null;
};

/** 3b: why a referenced regulation is not deleted, or `null` when it may be. */
export const findRegulationDeleteRefusal = (
  regulation: IAccountingRegulation,
  t: TFunction<'accountingPolicy'>,
): string | null => {
  if (regulation.isReferencedByPolicy) {
    return t('error.REGULATION_REFERENCED_BY_POLICY');
  }
  // The backend sends the codes in the order of the chart.
  const [account, ...others] = regulation.unlockedAccountCodes;
  return account === undefined
    ? null
    : describeUnlockedAccounts(
        { documentNo: regulation.documentNo, account, others: others.length },
        t,
      );
};
