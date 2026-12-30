import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { CanWrite } from '@/features/access';
import { useFocusAfterSend } from '@/lib';
import { Button, cn } from '@mindra-ui';

import { useEntryImportMarkText } from '../../entry-import-text';
import { useDraftIssueText } from '../../import-issue-text';
import styles from './entry-marks.module.css';
import { useDismissImportMark } from './use-dismiss-import-mark';
import { useFocusAfterDismissal } from './use-focus-after-dismissal';

import type { TJournalEntryImportMark } from '@finny/shared';

import type { TEntryGaps } from './entry-marks-context';

/** One sentence, and "Đã kiểm, bỏ dấu" where the draft may be complete as it is. */
const EntryMark = ({ mark }: { mark: TJournalEntryImportMark }) => {
  const { t } = useTranslation('entryImport');
  const tellMark = useEntryImportMarkText();
  const { dismiss, isPending } = useDismissImportMark(mark);
  useFocusAfterSend(isPending);
  const buttonRef = useFocusAfterDismissal(isPending);
  const sentence = tellMark(mark);

  return (
    <li className={styles.mark}>
      <span>{sentence}</span>
      {mark.canBeDismissed ? (
        <CanWrite action={EPermissionAction.Update} module={EAuditModule.Fin13}>
          <Button
            ref={buttonRef}
            data-dismiss-mark
            aria-label={t('entryMarks.dismissOf', { sentence })}
            disabled={isPending}
            onClick={dismiss}
            size="sm"
            variant="outline"
          >
            {t('entryMarks.dismiss')}
          </Button>
        </CanWrite>
      ) : null}
    </li>
  );
};

/**
 * What a draft still lacks of its catch-up file (UC 4.17, 2m to 2r), a sentence each: what the file
 * got wrong, then what it left empty. Nothing without either.
 */
export const EntryMarkList = ({ marks, issues }: TEntryGaps) => {
  const tellIssue = useDraftIssueText();
  if (marks.length + issues.length === 0) return null;

  return (
    <ul className={cn(styles.marks, 'mindra-text-xs-regular')}>
      {marks.map((mark) => (
        <EntryMark key={mark.id} mark={mark} />
      ))}
      {issues.map((issue) => {
        const sentence = tellIssue(issue);
        return (
          <li key={sentence} className={styles.mark}>
            {sentence}
          </li>
        );
      })}
    </ul>
  );
};
