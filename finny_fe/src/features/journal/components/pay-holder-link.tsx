import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { buttonVariants, cn } from '@mindra-ui';

import { journalEntryPath } from '../config';
import { readPayHolder } from '../pay-holder';
import styles from './pay-holder-link.module.css';

import type { IJournalIssue } from '@finny/shared';

interface IPayHolderLinkProps {
  /** What the server refused; nothing is shown unless the pay of a month is among it. */
  issues: readonly IJournalIssue[];
  /** Under the sentence of a `Callout`, and not among the buttons of a dialog. */
  isInNotice?: boolean;
}

/**
 * Beside the sentence that somebody is paid the month already (UC 4.16, 2i): one click to the entry
 * that pays it, which is to be deleted, amended or cancelled there.
 */
export const PayHolderLink = ({ issues, isInNotice = false }: IPayHolderLinkProps) => {
  const { t } = useTranslation('journal');
  const holder = readPayHolder(issues);
  if (holder === null) return null;
  return (
    <Link
      to={journalEntryPath(holder.id)}
      className={cn(
        buttonVariants({ variant: 'outline', size: isInNotice ? 'sm' : 'md' }),
        isInNotice && styles.inNotice,
      )}
    >
      {holder.number ? t('payHolder.open', { number: holder.number }) : t('payHolder.openDraft')}
    </Link>
  );
};
