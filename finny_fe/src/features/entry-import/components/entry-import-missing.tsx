import { Link } from 'react-router';

import { ENTRY_IMPORTS_PATH } from '@/features/journal';
import { buttonVariants, cn } from '@mindra-ui';

import styles from './entry-import-missing.module.css';

interface IEntryImportMissingProps {
  title: string;
  /** Of the way back to the list of imports. */
  back: string;
}

/** In the page's place when there is no such import, or no such check: the way back to the list. */
export const EntryImportMissing = ({ title, back }: IEntryImportMissingProps) => (
  <div className={styles.state}>
    <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{title}</h1>
    <Link className={buttonVariants({ variant: 'outline' })} to={ENTRY_IMPORTS_PATH}>
      {back}
    </Link>
  </div>
);
