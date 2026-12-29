import { EJournalEntryAction, EJournalEntryCopyKind } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { copyJournalEntryPath } from '@/features/journal';
import { Button, buttonVariants } from '@mindra-ui';

import { AmendReversalDialog } from './amend/amend-reversal-dialog';
import { CancelEntryDialog } from './cancel-entry-dialog';
import { CorrectionBlockedDialog } from './correction-blocked-dialog';
import styles from './correction.module.css';
import { ReverseEntryDialog } from './reversal/reverse-entry-dialog';
import { useCorrectionGate } from './use-correction-gate';

import type { IJournalEntryDetail } from '@finny/shared';

import type { TButtonVariant } from '@mindra-ui';

import type { TCorrection } from './correction-blocker-text';

/** The buttons in the order of Figma 743:119195, "Sửa" last as the main one. */
const CORRECTIONS = [
  { correction: 'reverse', action: EJournalEntryAction.Reverse, variant: 'outline' },
  { correction: 'cancel', action: EJournalEntryAction.Cancel, variant: 'outline' },
  { correction: 'amend', action: EJournalEntryAction.Amend, variant: 'default' },
] as const satisfies readonly {
  correction: TCorrection;
  action: EJournalEntryAction;
  variant: TButtonVariant;
}[];

/**
 * The title row of a posted entry (UC 4.5): "Ghi đảo (quy định bắt buộc)", "Hủy bút toán", "Sửa",
 * each one the server allows; of a reversed or cancelled one, "Lập lại bút toán đúng" (Figma
 * 738:44145), which opens the form filled from it.
 */
export const EntryCorrectionActions = ({ entry }: { entry: IJournalEntryDetail }) => {
  const { t } = useTranslation('journalAmend');
  const gate = useCorrectionGate(entry);
  const { opened } = gate;
  const shown = CORRECTIONS.filter(({ action }) => entry.allowedActions.includes(action));

  return (
    <>
      {shown.map(({ correction, variant }) => (
        <Button
          key={correction}
          aria-busy={gate.pressed === correction}
          aria-disabled={gate.pressed !== null || undefined}
          className={styles.correction}
          onClick={() => gate.press(correction)}
          variant={variant}
        >
          {t(`actions.${correction}`)}
        </Button>
      ))}
      {entry.allowedActions.includes(EJournalEntryAction.Redo) ? (
        <Link
          className={buttonVariants()}
          to={copyJournalEntryPath(entry.id, EJournalEntryCopyKind.Redo)}
        >
          {t('actions.redo')}
        </Link>
      ) : null}
      {opened?.correction === 'amend' ? (
        <AmendReversalDialog
          entry={opened.entry}
          onClose={gate.close}
          onConfirm={gate.amendReversal}
        />
      ) : null}
      {opened?.correction === 'cancel' ? (
        <CancelEntryDialog entry={opened.entry} onClose={gate.close} />
      ) : null}
      {opened?.correction === 'reverse' ? (
        <ReverseEntryDialog
          entry={opened.entry}
          onClose={gate.close}
          postingDateRange={opened.postingDateRange}
        />
      ) : null}
      {gate.refusal ? (
        <CorrectionBlockedDialog
          entryNumber={entry.entryNumber ?? ''}
          onClose={gate.closeRefusal}
          refusal={gate.refusal}
        />
      ) : null}
    </>
  );
};
