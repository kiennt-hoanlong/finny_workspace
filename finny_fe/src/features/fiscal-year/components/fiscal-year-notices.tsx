import { Callout } from '@mindra-ui';

import styles from './fiscal-year.module.css';

import type { TFiscalYearNotice } from '../schemas';

/** The sentences that stay on the page: a failure, and the reminder of 3e. */
export const FiscalYearNotices = ({ notices }: { notices: readonly TFiscalYearNotice[] }) =>
  notices.length === 0 ? null : (
    <div className={styles.notices}>
      {notices.map(({ text, tone }) => (
        <Callout key={text} title={text} tone={tone} />
      ))}
    </div>
  );
