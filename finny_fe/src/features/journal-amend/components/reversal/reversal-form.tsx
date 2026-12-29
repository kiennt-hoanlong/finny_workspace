import { EJournalEntryAction, EJournalEntryRelation } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate } from 'react-router';

import { journalEntryPath } from '@/features/journal';
import { BookPageHeader } from '@/features/journal-book';
import { Badge, Button, buttonVariants, Callout } from '@mindra-ui';

import { CorrectionBlockedDialog } from '../correction-blocked-dialog';
import { showOnScreen } from '../show-on-screen';
import { ReversalFieldsCard } from './reversal-fields-card';
import { ReversalLinesCard } from './reversal-lines-card';
import styles from './reversal.module.css';
import { useReversalForm } from './use-reversal-form';

import type { IJournalAmendCheck, IJournalEntryDetail } from '@finny/shared';

interface IReversalFormProps {
  /** The original, as the page read it. */
  entry: IJournalEntryDetail;
  /** Route 3.1, read with the page: whether it may be reversed, and into which days. */
  check: IJournalAmendCheck;
}

/** "Bút toán BT-… đã có bút toán đảo BT-…", with the way to it. */
const ExistingReversal = ({
  entry,
  reversalId,
}: {
  entry: IJournalEntryDetail;
  reversalId: string;
}) => {
  const { t } = useTranslation('journalAmend');
  const reversal = entry.related.find(
    ({ relation, id }) => relation === EJournalEntryRelation.Reversal && id === reversalId,
  );
  const numbers = { entryNumber: entry.entryNumber ?? '', reversalNumber: reversal?.entryNumber };
  return (
    <Callout ref={showOnScreen} title={t('reverse.failed')} tone="destructive">
      {numbers.reversalNumber ? t('reverse.exists', numbers) : t('reverse.existsDraft', numbers)}{' '}
      <Link to={journalEntryPath(reversalId)}>{t('blocked.openReversal')}</Link>
    </Callout>
  );
};

/**
 * The page "Đảo bút toán BT-…" (Figma 738:43414): the reversal as it will be written, the boxes
 * the user fills, and "Ghi sổ bút toán đảo". Opened for an entry that may not be reversed (an old
 * link, a period locked meanwhile), it says why in the lock box, then goes back to the entry.
 */
export const ReversalForm = ({ entry, check }: IReversalFormProps) => {
  const { t } = useTranslation('journalAmend');
  const navigate = useNavigate();
  const reversal = useReversalForm(entry, check);
  const { refusal } = reversal;
  const entryNumber = entry.entryNumber ?? '';
  const backTo = journalEntryPath(entry.id);
  const leave = (): void => {
    void navigate(backTo, { replace: true });
  };

  // Once sent, the page stays to say what came of it, though the entry read again may no longer
  // be reversible.
  if (!reversal.isSent) {
    if (!entry.allowedActions.includes(EJournalEntryAction.Reverse))
      return <Navigate replace to={backTo} />;
    if (!check.reverse.allowed) {
      return (
        <CorrectionBlockedDialog
          entryNumber={entryNumber}
          onClose={leave}
          refusal={{ correction: 'reverse', blockers: check.reverse.blockers, error: null }}
        />
      );
    }
  }

  return (
    <form noValidate className={styles.form} onSubmit={reversal.submit}>
      <BookPageHeader
        badges={<Badge variant="info">{t('reverse.badge')}</Badge>}
        section={t('reverse.crumb', { entryNumber })}
        subtitle={entry.description}
        title={t('reverse.title', { entryNumber })}
      />
      <Callout title={t('reverse.previewTitle')} tone="info">
        {t('reverse.previewBody', { entryNumber })}
      </Callout>
      {refusal.problem ? (
        <Callout ref={showOnScreen} title={t('reverse.failed')} tone="destructive">
          {refusal.problem}
        </Callout>
      ) : null}
      {refusal.existingReversalId ? (
        <ExistingReversal entry={entry} reversalId={refusal.existingReversalId} />
      ) : null}
      <ReversalFieldsCard check={check} entry={entry} reversal={reversal} />
      <ReversalLinesCard currencyCode={entry.currencyCode} lines={entry.lines} />
      <div className={styles.actions}>
        <Link className={buttonVariants({ variant: 'outline' })} to={backTo}>
          {t('reverse.back')}
        </Link>
        <Button disabled={reversal.isPending || reversal.uploads.isUploading} type="submit">
          {reversal.isPending ? t('reverse.pending') : t('reverse.submit')}
        </Button>
      </div>
      {refusal.blockers ? (
        <CorrectionBlockedDialog
          entryNumber={entryNumber}
          onClose={leave}
          refusal={{ correction: 'reverse', blockers: refusal.blockers, error: null }}
        />
      ) : null}
    </form>
  );
};
