import { cn } from '@mindra-ui';

import styles from './entry-field-rows.module.css';

import type { ReactNode } from 'react';

export interface IEntryField {
  /** Unique in its row. */
  label: string;
  value: ReactNode;
  /** Something is wrong with it: said in red, its label too, as it may be blank. */
  isRefused?: boolean;
}

export interface IEntryFieldRow {
  /** Unique in the card. */
  id: string;
  fields: readonly IEntryField[];
}

/**
 * Label and value pairs of the cards of an entry (Figma 1475:262667). Each row keeps the number
 * of columns the design gives it on a desktop; a tablet shows two, a phone one.
 */
export const EntryFieldRows = ({ rows }: { rows: readonly IEntryFieldRow[] }) => (
  <div className={styles.rows}>
    {rows.map(({ id, fields }) => (
      <dl key={id} className={styles.row} data-columns={fields.length}>
        {fields.map(({ label, value, isRefused }) => (
          <div key={label} className={cn(styles.pair, isRefused && styles.refused)}>
            <dt className={cn(styles.label, 'mindra-text-xs-regular')}>{label}</dt>
            <dd className={cn(styles.value, 'mindra-text-sm-regular')}>{value}</dd>
          </div>
        ))}
      </dl>
    ))}
  </div>
);
