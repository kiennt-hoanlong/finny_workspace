import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatVnMomentText } from '@/lib';
import { cn } from '@mindra-ui';

import { composeReviewNotes, formatReviewDate, formatReviewRole, joinReviewNotes } from '../format';
import styles from './access-review-printout.module.css';

import type { IAccessReviewPrintout, IAccessReviewRow } from '@finny/shared';

/** Whom a row is about, as `AccessReviewUser` shows it on screen. */
const getSubject = (row: IAccessReviewRow): string | null =>
  row.userId === null ? (row.employeeLabel ?? row.cashSourceLabel) : row.userName;

interface IAccessReviewPrintoutProps {
  printout: IAccessReviewPrintout;
  /** Said in the place of the rows when there is none. */
  emptyText: string;
}

/**
 * What "In" prints (UC 4.12, step 5): the time and the person, then the table with every row and
 * every column, whatever the width of the window. It stands beside the app, not in it: the frame of
 * the app is as high as the window and would cut the table after one page.
 */
export const AccessReviewPrintout = ({ printout, emptyText }: IAccessReviewPrintoutProps) => {
  const { t } = useTranslation('accessReview');
  const { t: tCommon } = useTranslation('common');
  const printedBy = useSessionQuery().data?.name;

  return createPortal(
    <section
      aria-label={t('review.printout.label')}
      className={styles.printout}
      // Paper is white, whatever the theme of the screen.
      data-theme="light"
    >
      <header className={styles.header}>
        <h1 className="mindra-text-xl-semibold">{t('review.title')}</h1>
        <p>{t('review.printout.printedAt', { time: formatVnMomentText(printout.printedAt) })}</p>
        <p>{t('review.printout.printedBy', { name: printedBy })}</p>
      </header>
      <table className={cn(styles.table, 'mindra-text-xs-regular')}>
        <thead>
          <tr>
            <th scope="col">{t('review.column.user')}</th>
            <th scope="col">{t('review.column.accountStatus')}</th>
            <th scope="col">{t('review.column.company')}</th>
            <th scope="col">{t('review.column.role')}</th>
            <th scope="col">{t('review.column.notes')}</th>
            <th scope="col">{t('review.column.assignedBy')}</th>
            <th scope="col">{t('review.column.assignedAt')}</th>
          </tr>
        </thead>
        <tbody>
          {printout.rows.map((row) => (
            <tr key={row.key}>
              <td>{getSubject(row)}</td>
              <td>{row.accountStatus ? t(`review.accountStatus.${row.accountStatus}`) : null}</td>
              <td>{row.companyName}</td>
              <td>{formatReviewRole(row, tCommon)}</td>
              <td>{joinReviewNotes(composeReviewNotes(row, t))}</td>
              <td>{row.assignedByName}</td>
              <td className={styles.date}>{formatReviewDate(row.assignedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {printout.rows.length === 0 ? <p>{emptyText}</p> : null}
    </section>,
    document.body,
  );
};
