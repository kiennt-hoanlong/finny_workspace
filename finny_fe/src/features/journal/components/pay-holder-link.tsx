import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { buttonVariants } from '@mindra-ui';

import { journalEntryPath } from '../config';
import { readPayHolder } from '../pay-holder';

import type { IJournalIssue } from '@finny/shared';

import type { TButtonSize } from '@mindra-ui';

interface IPayHolderLinkProps {
  /** What the server refused; nothing is shown unless the pay of a month is among it. */
  issues: readonly IJournalIssue[];
  size?: TButtonSize;
}

/**
 * Beside the sentence that somebody is paid the month already (UC 4.16, 2i): one click to the entry
 * that pays it, which is to be deleted, amended or cancelled there.
 */
export const PayHolderLink = ({ issues, size }: IPayHolderLinkProps) => {
  const { t } = useTranslation('journal');
  const holder = readPayHolder(issues);
  if (holder === null) return null;
  return (
    <Link className={buttonVariants({ variant: 'outline', size })} to={journalEntryPath(holder.id)}>
      {holder.number ? t('payHolder.open', { number: holder.number }) : t('payHolder.openDraft')}
    </Link>
  );
};
