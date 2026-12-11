import { cn } from '@mindra-ui';

import { formatCodeChangeStepSummary } from '../code-change-format';
import { PartnerCodeChangeStepResult } from './partner-code-change-step-result';
import styles from './partner-code-change-steps-card.module.css';

import type { IPartnerCodeChangeStepRow } from '../code-change-format';

interface IPartnerCodeChangeStepItemsProps {
  rows: IPartnerCodeChangeStepRow[];
}

/**
 * The steps of design 4.10 on a phone (Figma 383:23986): an item per step instead of a grid
 * row. Under the step's name come who decided it and when, then the note.
 */
export const PartnerCodeChangeStepItems = ({ rows }: IPartnerCodeChangeStepItemsProps) => (
  <ul className={styles.list}>
    {rows.map((row) => {
      const summary = formatCodeChangeStepSummary(row);
      return (
        <li key={row.role} className={styles.item}>
          <div className={styles.text}>
            <p className={cn(styles.name, 'mindra-text-sm-medium')}>{row.name}</p>
            {summary ? (
              <p className={cn(styles.summary, 'mindra-text-xs-regular')}>{summary}</p>
            ) : null}
            {row.note ? (
              <p className={cn(styles.summary, 'mindra-text-xs-regular')}>{row.note}</p>
            ) : null}
          </div>
          <PartnerCodeChangeStepResult status={row.status} />
        </li>
      );
    })}
  </ul>
);
