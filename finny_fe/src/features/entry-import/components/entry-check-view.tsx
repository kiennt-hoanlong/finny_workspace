import { useMemo } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';

import { useSessionQuery } from '@/features/auth';
import { entryImportPath } from '@/features/journal';
import { hasErrorCode, isApiError, useUnsavedChanges } from '@/lib';
import { Button, Callout } from '@mindra-ui';

import { countOf } from '../format';
import { composeMarkSentences, composeReminderSentences, isMergeOffered } from '../sentences';
import { useEntryCheck } from '../use-entry-check';
import { useMakeDrafts } from '../use-make-drafts';
import { EntryCheckAccounts } from './entry-check-accounts';
import { EntryCheckDuplicates } from './entry-check-duplicates';
import { EntryCheckHeader } from './entry-check-header';
import styles from './entry-check-view.module.css';
import { EntryImportMissing } from './entry-import-missing';
import { EntrySentenceCard } from './entry-sentence-card';
import { SkippedDocuments } from './skipped-documents';

import type { IEntryImportReview } from '@finny/shared';

import type { IReadSlots } from '../types';
import type { TEntryCheck } from '../use-entry-check';

const FORBIDDEN = 403;

interface IEntryCheckScreenProps {
  review: IEntryImportReview;
  check: TEntryCheck;
}

/**
 * What the file would make (UC 4.17 bước 3): its accounts, with what is still to be chosen said over
 * them, the numbers a draft has already, then what is only told, what the drafts will lack and the
 * documents left out.
 */
const EntryCheckScreen = ({ review, check }: IEntryCheckScreenProps) => {
  const { t } = useTranslation(['entryImport', 'common']);
  const { t: tImport } = useTranslation('entryImport');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  // Made, the drafts have what was chosen: until then, leaving asks first (FIN-01 mục 6 dòng 19 g).
  const release = useUnsavedChanges(check.hasChoices);
  const drafts = useMakeDrafts(release);
  const { input, isWeighing, accountLines } = check;
  const openAccounts = accountLines.filter(({ isAnswered }) => !isAnswered).length;

  const context = useMemo(() => ({ t: tImport, company }), [tImport, company]);
  const reminders = useMemo(() => composeReminderSentences(review, context), [review, context]);
  const marks = useMemo(() => composeMarkSentences(review.marks, context), [review, context]);

  const handleReload = (): void => {
    drafts.forgetProblem();
    check.retry();
  };

  return (
    <div className={styles.screen}>
      <EntryCheckHeader
        isBusy={isWeighing || drafts.isMaking}
        isMaking={drafts.isMaking}
        onMake={() => drafts.make(input)}
        openAccounts={openAccounts}
        review={review}
      />
      {drafts.problemText ? (
        <Callout title={drafts.problemText} tone="destructive">
          {drafts.isConnectionLost ? (
            <Button onClick={handleReload} size="sm" variant="outline">
              {t('common:error.reload')}
            </Button>
          ) : null}
        </Callout>
      ) : null}
      {openAccounts > 0 ? (
        <Callout title={t('entryImport:check.openAccounts', countOf(openAccounts))} tone="warning">
          {t('entryImport:check.openAccountsHint')}
        </Callout>
      ) : null}
      <EntryCheckAccounts
        accountLines={accountLines}
        chooseAccount={check.chooseAccount}
        isDisabled={drafts.isMaking}
        isLookupSaved={check.isLookupSaved}
        setIsLookupSaved={check.setIsLookupSaved}
        unkept={review.unkeptChoices}
      />
      <EntryCheckDuplicates
        chooseMerge={check.chooseMerge}
        duplicates={review.duplicates.filter(isMergeOffered)}
        merges={check.merges}
      />
      {reminders.length > 0 ? (
        <EntrySentenceCard
          isStale={isWeighing}
          sentences={reminders}
          title={t('entryImport:check.reminders')}
        />
      ) : null}
      {marks.length > 0 ? (
        <EntrySentenceCard
          isStale={isWeighing}
          sentences={marks}
          title={t('entryImport:check.marks')}
        />
      ) : null}
      {review.skipped.length > 0 ? (
        <SkippedDocuments documents={review.skipped} isStale={isWeighing} source={input} />
      ) : null}
    </div>
  );
};

/**
 * "Màn hình kiểm" (UC 4.17 bước 3; design 4.17 "kiểm và chọn tài khoản Finny"). Nothing is made of
 * the file yet. A file that has made its drafts opens the import; one whose check is over, a day
 * after it was chosen or once its import was deleted, is to be taken in again.
 */
export const EntryCheckView = ({
  checkId,
  loading,
  forbidden,
  renderError,
}: IReadSlots & { checkId: string }) => {
  const { t } = useTranslation('entryImport');
  const check = useEntryCheck(checkId);
  const { answer, failure } = check;

  if (failure) {
    // BAD_REQUEST: the id of the address is not one a check can have.
    const isOver = hasErrorCode(
      failure.error,
      EApiErrorCode.EntryImportCheckNotFound,
      EApiErrorCode.NotFound,
      EApiErrorCode.BadRequest,
    );
    if (isOver) return <EntryImportMissing back={t('check.back')} title={t('check.gone')} />;
    if (isApiError(failure.error, FORBIDDEN)) return forbidden;
    return renderError(failure);
  }
  if (!answer) return loading;
  if (answer.entryImportId !== null) {
    return <Navigate replace to={entryImportPath(answer.entryImportId)} />;
  }
  return <EntryCheckScreen check={check} review={answer.review} />;
};
