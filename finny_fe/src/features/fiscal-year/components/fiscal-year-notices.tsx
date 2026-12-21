import { Callout } from '@mindra-ui';

import styles from './fiscal-year.module.css';

import type { TFiscalYearNotice } from '../schemas';

/** The sentences of what was just done (Bảng 3.2 row 3), and the reminder of 3e. */
export const FiscalYearNotices = ({ notices }: { notices: readonly TFiscalYearNotice[] }) =>
  notices.length === 0 ? null : (
    <div className={styles.notices}>
      {notices.map(({ text, tone }) => (
        <Callout key={text} title={text} tone={tone} />
      ))}
    </div>
  );
