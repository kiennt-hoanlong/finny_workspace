import { Link } from 'react-router';

import { getUserPath } from '@/features/user';

import styles from './access-review.module.css';

import type { IAccessReviewRow } from '@finny/shared';

/**
 * Who a row is about: the user, which opens the user page to change the roles (UC 4.12, step
 * 4), or the employee record or the cash source of a row of its own. A row about a company names
 * nobody.
 */
export const AccessReviewUser = ({
  row,
  className = styles.nameLink,
}: {
  row: IAccessReviewRow;
  className?: string;
}) => {
  if (row.userId === null) return row.employeeLabel ?? row.cashSourceLabel;
  return (
    <Link className={className} to={getUserPath(row.userId)}>
      {row.userName}
    </Link>
  );
};
