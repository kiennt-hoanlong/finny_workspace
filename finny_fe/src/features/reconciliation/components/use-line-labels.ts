import { EReconciliationRunKind } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatRunDay } from '../format';

import type {
  IBalanceDiscrepancy,
  IClosingRunRef,
  IDiscrepancySubject,
  IReconciliationRunRef,
  IUserRef,
} from '@finny/shared';

/** How the tables and the cards of the screen name a party, a run and who did something. */
export const useLineLabels = () => {
  const { t } = useTranslation('reconciliation');

  /** "Hằng đêm 28/01/2027". */
  const getRunName = (run: IReconciliationRunRef): string =>
    t('open.run', { kind: t(`kind.${run.kind}`), day: formatRunDay(run) });

  /** The note a run leaves on a line it closes: the cause (bước 11), or its name (Bảng 4.13). */
  const getClosingNote = (run: IClosingRunRef): string =>
    run.kind === EReconciliationRunKind.Recalculation
      ? t('result.recalculated', { note: run.note })
      : t('result.autoClosed', { run: getRunName(run) });

  return {
    getRunName,
    getClosingNote,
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
    /** "Ghi chú xử lý" of a line, whoever or whatever closed it. */
    getNote: ({ note, closedByRun }: Pick<IBalanceDiscrepancy, 'note' | 'closedByRun'>) =>
      closedByRun ? getClosingNote(closedByRun) : note,
    /** A run nobody started is the system's. */
    getActor: (user: IUserRef | null): string => user?.name ?? t('system'),
  };
};
