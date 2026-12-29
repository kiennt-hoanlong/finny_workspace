import { cn, FileTextIcon, SearchIcon } from '@mindra-ui';

import styles from './book-empty-state.module.css';

import type { ReactNode } from 'react';

const ICONS = { document: FileTextIcon, search: SearchIcon };

/** The icon is drawn at 32px, twice the size an icon has in a button. */
const ICON_SIZE = 32;

interface IBookEmptyStateProps {
  /** `document`: nothing there yet. `search`: the filters keep nothing. */
  icon: keyof typeof ICONS;
  title: string;
  /** What the title leaves unsaid. */
  description?: string;
  /** The ways on: the buttons or links under the text, side by side. */
  action?: ReactNode;
}

/** The body of the card of a book that has no row to show (Figma 1475:261440, 1475:262038). */
export const BookEmptyState = ({ icon, title, description, action }: IBookEmptyStateProps) => {
  const StateIcon = ICONS[icon];
  return (
    <div className={styles.empty}>
      <StateIcon className={styles.icon} size={ICON_SIZE} />
      <p className={cn(styles.title, 'mindra-text-base-semibold')}>{title}</p>
      {description ? (
        <p className={cn(styles.description, 'mindra-text-sm-regular')}>{description}</p>
      ) : null}
      {action ? <div className={styles.actions}>{action}</div> : null}
    </div>
  );
};
