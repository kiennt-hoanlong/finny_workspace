import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { journalEntryPath, useJournalIssueText } from '@/features/journal';

import styles from './payroll-entry-issues.module.css';

import type { IJournalIssue, TJournalIssueParam } from '@finny/shared';

interface IFaultyEntry {
  entryId: string;
  /** The employee of a draft, which has no number yet (posting); the number of an entry (cancelling). */
  employeeCode: string | null;
  entryNumber: string | null;
  issues: IJournalIssue[];
}

const readText = (value: TJournalIssueParam | undefined): string | null =>
  typeof value === 'string' ? value : null;

/** One line per entry at fault, in the order the backend lists them, with all its issues. */
const listFaultyEntries = (issues: IJournalIssue[]): IFaultyEntry[] => {
  const byEntry = issues.reduce((entries, issue) => {
    const { entryId, params } = issue;
    if (entryId === undefined) return entries;
    const known = entries.get(entryId);
    return entries.set(
      entryId,
      known
        ? { ...known, issues: [...known.issues, issue] }
        : {
            entryId,
            employeeCode: readText(params?.employeeCode),
            entryNumber: readText(params?.entryNumber),
            issues: [issue],
          },
    );
  }, new Map<string, IFaultyEntry>());
  return [...byEntry.values()];
};

/**
 * The entries that kept a whole import from being posted (UC 4.16 5a) or cancelled (7a), each a
 * way to its page, where it is put right, over the sentence of each issue the journal words. An
 * issue it has no sentence for yet is left to the sentence of the dialog. Long lists scroll inside
 * the dialog.
 */
export const PayrollEntryIssues = ({ issues }: { issues: IJournalIssue[] }) => {
  const { t } = useTranslation('payrollImport');
  const describe = useJournalIssueText();
  const nameOf = ({ employeeCode, entryNumber }: IFaultyEntry): string => {
    if (entryNumber) return t('action.issue.entry', { number: entryNumber });
    if (employeeCode) return t('action.issue.employee', { code: employeeCode });
    return t('action.issue.unnamed');
  };
  const sentencesOf = (entry: IFaultyEntry): string[] => [
    ...new Set(entry.issues.flatMap((issue) => describe(issue) ?? [])),
  ];

  return (
    <ul className={styles.list}>
      {listFaultyEntries(issues).map((entry) => {
        const sentences = sentencesOf(entry);
        return (
          <li key={entry.entryId}>
            <Link className={styles.link} to={journalEntryPath(entry.entryId)}>
              {nameOf(entry)}
            </Link>
            {sentences.length > 0 && (
              <ul className={styles.sentences}>
                {sentences.map((sentence) => (
                  <li key={sentence}>{sentence}</li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
};
