import { BanknoteIcon, TrendingDownIcon, TrendingUpIcon } from '../../icons';
import { cn } from '../../utils';
import styles from './kpi-tile.module.css';

import type { ComponentProps, ReactNode } from 'react';

import type { TIconProps } from '../../icons';

/** Tones of the Figma "KPI Tile" component set. */
export const KPI_TONES = ['income', 'expense', 'balance'] as const;
export type TKpiTone = (typeof KPI_TONES)[number];

const TONE_ICONS: Record<TKpiTone, (props: TIconProps) => ReactNode> = {
  income: TrendingUpIcon,
  expense: TrendingDownIcon,
  balance: BanknoteIcon,
};

type TKpiTileProps = Omit<ComponentProps<'div'>, 'children'> & {
  tone: TKpiTone;
  /** e.g. "Tổng thu đầu năm đến hiện tại". */
  label: string;
  /** Already formatted, e.g. "125.000.000". */
  value: ReactNode;
};

/** Figma "KPI Tile": figure at the top of a list (total income, total expense, cash balance). */
export const KpiTile = ({ tone, label, value, className, ...props }: TKpiTileProps) => {
  const ToneIcon = TONE_ICONS[tone];
  return (
    <div
      aria-label={label}
      className={cn(styles.tile, styles[tone], className)}
      role="group"
      {...props}
    >
      <span aria-hidden="true" className={styles.iconCircle}>
        <ToneIcon />
      </span>
      <div className={styles.text}>
        <span className={styles.label}>{label}</span>
        <span className={styles.value}>{value}</span>
      </div>
    </div>
  );
};
