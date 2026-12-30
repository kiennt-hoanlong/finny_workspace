import { useMemo } from 'react';

import { EApiErrorCode, EAuditModule, EEntryImportAskCode, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';

import { useWritePermission } from '@/features/access';
import { useSessionQuery } from '@/features/auth';
import { entryImportPath } from '@/features/journal';
import { hasErrorCode, isApiError, useFocusAfterSend, useUnsavedChanges } from '@/lib';
import { Button, Callout } from '@mindra-ui';

import { composeMarkSentences, composeReminderSentences, isMergeOffered } from '../sentences';
import { useEntryCheck } from '../use-entry-check';
import { useMakeDrafts } from '../use-make-drafts';
import { EntryCheckAccountNotices } from './entry-check-account-notices';
import { EntryCheckAccounts } from './entry-check-accounts';
import { EntryCheckDuplicates } from './entry-check-duplicates';
import { EntryCheckHeader } from './entry-check-header';
import styles from './entry-check-view.module.css';
import { EntryImportMissing } from './entry-import-missing';
import { EntrySentenceCard } from './entry-sentence-card';
import { SkippedDocuments } from './skipped-documents';

import type { IEntryImportReview } from '@finny/shared';

import type { IAccountLine } from '../account-lines';
import type { IReadSlots } from '../types';
import type { TEntryCheck } from '../use-entry-check';

const FORBIDDEN = 403;

interface IEntryCheckScreenProps {
  review: IEntryImportReview;
  check: TEntryCheck;
  /** What was chosen is in the drafts: nothing asks before it is left any more. */
  release: () => void;
}

/**
 * What the file would make (UC 4.17 bước 3): its accounts, with what is still to be chosen said over
 * them, the numbers a draft has already, then what is only told, what the drafts will lack and the
 * documents left out. Who may not make the drafts reads it, and chooses nothing.
 */
const EntryCheckScreen = ({ review, check, release }: IEntryCheckScreenProps) => {
  const { t } = useTranslation(['entryImport', 'common']);
  const { t: tImport } = useTranslation('entryImport');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const canMake = useWritePermission(EAuditModule.Fin13, EPermissionAction.Create);
  const drafts = useMakeDrafts({ onMade: release, onOutdated: check.readAgain });
  useFocusAfterSend(drafts.isMaking);
  const { input, isWeighing, accountLines } = check;
  const isLocked = !canMake || drafts.isMaking;

  const waiting = accountLines.filter(({ isAnswered }) => !isAnswered);
  const isSame = ({ ask }: IAccountLine): boolean => ask === EEntryImportAskCode.SameAccount;
  const same = waiting.filter(isSame);
  const open = waiting.filter((line) => !isSame(line));

  const context = useMemo(() => ({ t: tImport, company }), [tImport, company]);
  const reminders = useMemo(() => composeReminderSentences(review, context), [review, context]);
  const marks = useMemo(() => composeMarkSentences(review.marks, context), [review, context]);

  const handleReload = (): void => {
    drafts.forgetProblem();
    check.retry();
  };
  // What was refused was made of the choices before.
  const chooseAccount: TEntryCheck['chooseAccount'] = (place, account) => {
    drafts.forgetProblem();
    check.chooseAccount(place, account);
  };
  const chooseMerge: TEntryCheck['chooseMerge'] = (rowNo, journalEntryId) => {
    drafts.forgetProblem();
    check.chooseMerge(rowNo, journalEntryId);
  };

  return (
    <div className={styles.screen}>
      <EntryCheckHeader
        isBusy={isWeighing || drafts.isMaking}
        isMaking={drafts.isMaking}
        onMake={() => drafts.make(input)}
        openAccounts={open.length}
        review={review}
        sameAccounts={same.length}
      />
      {drafts.problemText ? (
        <Callout title={drafts.problemText} tone="destructive">
          {drafts.canReload ? (
            <Button onClick={handleReload} size="sm" variant="outline">
              {t('common:error.reload')}
            </Button>
          ) : null}
        </Callout>
      ) : null}
      <EntryCheckAccountNotices canChoose={canMake} open={open} same={same} />
      <EntryCheckAccounts
        accountLines={accountLines}
        chooseAccount={chooseAccount}
        isDisabled={isLocked}
        isLookupSaved={check.isLookupSaved}
        setIsLookupSaved={check.setIsLookupSaved}
        unkept={review.unkeptChoices}
      />
      <EntryCheckDuplicates
        chooseMerge={chooseMerge}
        duplicates={review.duplicates.filter(isMergeOffered)}
        isDisabled={isLocked}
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
 *
 * Leaving asks first while something was chosen (FIN-01 mục 6 dòng 19 g), also over a check that could
 * not be made again: what was chosen is still there, and is sent with the next try.
 */
export const EntryCheckView = ({
  checkId,
  loading,
  forbidden,
  renderError,
}: IReadSlots & { checkId: string }) => {
  const { t } = useTranslation('entryImport');
  const check = useEntryCheck(checkId);
  const { answer, failure, hasChoices } = check;
  const isRefused = isApiError(failure?.error, FORBIDDEN);
  // BAD_REQUEST: the id of the address is not one a check can have.
  const isOver = hasErrorCode(
    failure?.error,
    EApiErrorCode.EntryImportCheckNotFound,
    EApiErrorCode.NotFound,
    EApiErrorCode.BadRequest,
  );
  const isOpen = !isRefused && !isOver && !answer?.entryImportId;
  const release = useUnsavedChanges(hasChoices && isOpen);

  if (failure) {
    if (isOver) return <EntryImportMissing back={t('check.back')} title={t('check.gone')} />;
    return isRefused ? forbidden : renderError(failure);
  }
  if (!answer) return loading;
  if (answer.entryImportId !== null) {
    return <Navigate replace to={entryImportPath(answer.entryImportId)} />;
  }
  return <EntryCheckScreen check={check} release={release} review={answer.review} />;
};
