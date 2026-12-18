import { cn, FileTextIcon } from '@mindra-ui';

import styles from './balances.module.css';

/** Figma "Empty state" of a balance table (745:26615): an icon, a title and what to do next. */
const ICON_SIZE = 32;

interface IBalancesEmptyProps {
  title: string;
  hint: string;
}

export const BalancesEmpty = ({ title, hint }: IBalancesEmptyProps) => (
  <div className={styles.empty}>
    <FileTextIcon size={ICON_SIZE} />
    <p className={cn(styles.emptyTitle, 'mindra-text-sm-semibold')}>{title}</p>
    <p className="mindra-text-sm-regular">{hint}</p>
  </div>
);
