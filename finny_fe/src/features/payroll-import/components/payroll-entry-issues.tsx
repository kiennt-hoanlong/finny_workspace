import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { journalEntryPath } from '@/features/journal';

import styles from './payroll-entry-issues.module.css';

import type { IJournalIssue, TJournalIssueParam } from '@finny/shared';

interface IFaultyEntry {
  entryId: string;
  /** The employee of a draft, which has no number yet (posting); the number of an entry (cancelling). */
  employeeCode: string | null;
  entryNumber: string | null;
}

const readText = (value: TJournalIssueParam | undefined): string | null =>
  typeof value === 'string' ? value : null;

/** One line per entry at fault, in the order the backend lists them, however many issues it has. */
const listFaultyEntries = (issues: IJournalIssue[]): IFaultyEntry[] => {
  const byEntry = issues.reduce((entries, { entryId, params }) => {
    if (entryId !== undefined && !entries.has(entryId)) {
      entries.set(entryId, {
        entryId,
        employeeCode: readText(params?.employeeCode),
        entryNumber: readText(params?.entryNumber),
      });
    }
    return entries;
  }, new Map<string, IFaultyEntry>());
  return [...byEntry.values()];
};

/**
 * The entries that kept a whole import from being posted (UC 4.16 5a) or cancelled (7a), each a
 * way to its page, where it is put right. What is wrong with each is told there for now: the
 * sentence of each issue comes with the entry form of UF-1. Long lists scroll inside the dialog.
 */
export const PayrollEntryIssues = ({ issues }: { issues: IJournalIssue[] }) => {
  const { t } = useTranslation('payrollImport');
  const nameOf = ({ employeeCode, entryNumber }: IFaultyEntry): string => {
    if (entryNumber) return t('action.issue.entry', { number: entryNumber });
    if (employeeCode) return t('action.issue.employee', { code: employeeCode });
    return t('action.issue.unnamed');
  };

  return (
    <ul className={styles.list}>
      {listFaultyEntries(issues).map((entry) => (
        <li key={entry.entryId}>
          <Link className={styles.link} to={journalEntryPath(entry.entryId)}>
            {nameOf(entry)}
          </Link>
        </li>
      ))}
    </ul>
  );
};
