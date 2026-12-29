import { useId } from 'react';

import { EPartnerImportSource } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { BREAKPOINT_QUERIES, Button, Card, cn, useMediaQuery } from '@mindra-ui';

import { formatPartnerImportPendingMeta, formatPartnerImportPendingTitle } from '../import-format';
import { usePartnerImportRowChoice } from '../use-partner-import-row-choice';
import { DuplicatePartnerOptions } from './duplicate-partner-options';
import { PartnerConfirmDialog } from './partner-confirm-dialog';
import styles from './partner-import-pending-card.module.css';
import { PartnerImportPendingFields } from './partner-import-pending-fields';
import { PartnerImportSkipDialog } from './partner-import-row-dialogs';

import type { IPartnerImportPendingRow } from '@finny/shared';

import type { TPartnerImportRowResolver } from '../use-partner-import-pending';

interface IPartnerImportPendingCardProps {
  row: IPartnerImportPendingRow;
  resolve: TPartnerImportRowResolver;
  /** A choice is on its way: one is sent at a time. */
  isResolving: boolean;
  /** Why the last choice for this row was not saved. */
  errorText?: string;
}

/**
 * A row waiting for a choice (design 4.6, step 4): where it comes from, what it holds, the
 * partners it may be, and the three buttons of UC 4.6 step 6. Who may not choose, as while the
 * working company is inactive, reads the partners without the question and the buttons.
 */
export const PartnerImportPendingCard = ({
  row,
  resolve,
  isResolving,
  errorText = '',
}: IPartnerImportPendingCardProps) => {
  const { t } = useTranslation('partner');
  const titleId = useId();
  const choice = usePartnerImportRowChoice(row, resolve);
  const { canChoose, selected, prompt, internal } = choice;
  const meta = formatPartnerImportPendingMeta(row, t);
  const question =
    canChoose && selected
      ? t('duplicate.title', { code: selected.partner.code, name: selected.partner.name })
      : '';
  const blockedText =
    prompt === 'blocked' && selected
      ? t('duplicate.reactivate.blocked', { code: selected.partner.code })
      : '';
  const takenText = choice.takenCode
    ? t('import.pending.error.codeTaken', { code: choice.takenCode })
    : '';
  const lostText = choice.isPickLost ? t('import.pending.error.notFound') : '';
  // While the skip dialog is open, it tells why the row was not skipped.
  const notice = prompt === 'skip' ? '' : blockedText || takenText || errorText || lostText;
  const isBusy = isResolving || choice.isCheckingCode;
  const isWide = useMediaQuery(BREAKPOINT_QUERIES.tablet);
  // Wider screens end the row with "Use this partner"; a phone stacks it on top. The page order
  // follows what is shown, so Tab and a screen reader meet the buttons in the order they are seen.
  const actions = [
    <Button key="skip" disabled={isBusy} onClick={choice.askSkip} variant="outline">
      {t('import.pending.skip')}
    </Button>,
    <Button key="new" disabled={isBusy} onClick={choice.chooseNew} variant="outline">
      {t('duplicate.createNew')}
    </Button>,
    <Button key="use" disabled={isBusy || !selected} onClick={choice.chooseExisting}>
      {t('duplicate.useExisting')}
    </Button>,
  ];
  const shownActions = isWide ? actions : actions.toReversed();
  // QT-22 g and d, asked as the add form asks them: "Hủy" sends nothing.
  const renderQuestion = (kind: 'reactivate' | 'internal', code: string, onConfirm: () => void) => (
    <PartnerConfirmDialog
      cancelLabel={t('form.cancel')}
      confirmLabel={t(`duplicate.${kind}.confirm`)}
      isPending={isResolving}
      onCancel={choice.closePrompt}
      onConfirm={onConfirm}
      pendingLabel={t('form.saving')}
      title={t(`duplicate.${kind}.title`, { code })}
    />
  );

  return (
    <Card aria-labelledby={titleId} className={styles.card} role="region">
      <div className={styles.header}>
        <h2 className={cn(styles.title, 'mindra-text-base-semibold')} id={titleId}>
          {formatPartnerImportPendingTitle(row.rowNumber, row.import, t)}
        </h2>
        {meta ? <p className={cn(styles.meta, 'mindra-text-xs-regular')}>{meta}</p> : null}
      </div>
      <div className={styles.body}>
        <PartnerImportPendingFields cells={row.cells} />
        {row.import.source === EPartnerImportSource.Sync ? (
          <p className={cn(styles.meta, 'mindra-text-xs-regular')}>
            {t('import.pending.syncNote', { name: row.import.externalSystem ?? '' })}
          </p>
        ) : null}
        {question ? (
          <p className={cn(styles.question, 'mindra-text-sm-medium')}>{question}</p>
        ) : null}
        {row.suggestions.length > 0 ? (
          <DuplicatePartnerOptions
            // The choice on its way stays the one shown: QT-22 d and g name the partner sent.
            disabled={isBusy}
            label={t('import.pending.suggestions', { row: row.rowNumber })}
            layout="pendingRow"
            onSelect={canChoose ? choice.select : undefined}
            selectedId={canChoose ? selected?.partner.id : undefined}
            suggestions={row.suggestions}
          />
        ) : null}
        {notice ? (
          <p className={cn(styles.notice, 'mindra-text-sm-regular')} role="alert">
            {notice}
          </p>
        ) : null}
        {canChoose ? <div className={styles.actions}>{shownActions}</div> : null}
      </div>
      {prompt === 'skip' ? (
        <PartnerImportSkipDialog
          errorText={choice.isSkipFailed ? errorText : undefined}
          isSubmitting={isResolving}
          onCancel={choice.closePrompt}
          onSkip={choice.skip}
          rowNumber={row.rowNumber}
        />
      ) : null}
      {prompt === 'reactivate' && selected
        ? renderQuestion('reactivate', selected.partner.code, choice.reactivate)
        : null}
      {prompt === 'internal' && internal
        ? renderQuestion('internal', internal.partner.code, choice.confirmNew)
        : null}
    </Card>
  );
};
