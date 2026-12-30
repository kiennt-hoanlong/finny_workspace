import { useTranslation } from 'react-i18next';

import { formatRunDay } from '../format';

import type { IDiscrepancySubject, IReconciliationRunRef, IUserRef } from '@finny/shared';

/** How the tables and the cards of the screen name a party, a run and who did something. */
export const useLineLabels = () => {
  const { t } = useTranslation('reconciliation');

  return {
    /** The code of the party; empty for a balance of the account itself. A13: pay hidden from the reader. */
    getParty: ({ party, payrollMasked }: Pick<IDiscrepancySubject, 'party' | 'payrollMasked'>) => {
      if (party) return party.code;
      return payrollMasked ? t('lines.maskedParty') : '';
    },
    /** "Số bị lệch": "Phát sinh Có, Số dư cuối kỳ". */
    getMismatchedFields: ({
      mismatchedFields,
    }: Pick<IDiscrepancySubject, 'mismatchedFields'>): string =>
      mismatchedFields.map((field) => t(`lines.field.${field}`)).join(', '),
    /** "Hằng đêm 28/01/2027". */
    getRunName: (run: IReconciliationRunRef): string =>
      t('open.run', { kind: t(`kind.${run.kind}`), day: formatRunDay(run) }),
    /** A run nobody started is the system's. */
    getActor: (user: IUserRef | null): string => user?.name ?? t('system'),
  };
};
