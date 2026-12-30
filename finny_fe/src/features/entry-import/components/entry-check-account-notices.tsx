import { useTranslation } from 'react-i18next';

import { Callout } from '@mindra-ui';

import { countOf } from '../format';

import type { IAccountLine } from '../account-lines';

interface IEntryCheckAccountNoticesProps {
  /** The old accounts still without a Finny one, and those of the file that take no line. */
  open: readonly IAccountLine[];
  /** The rows with one account on both sides (2h). */
  same: readonly IAccountLine[];
  /** Of the accounts chosen here that take no line any more; '' when there is none. */
  refusedCodes: string;
  /** Whoever may only post reads what waits, and is not told to choose. */
  canChoose: boolean;
}

/**
 * Over "Tài khoản trong tệp" (design 4.17 bước 3): what is still to be chosen, and by which marks its
 * lines are found. A row with one account on both sides has accounts: one of the two is another.
 */
export const EntryCheckAccountNotices = ({
  open,
  same,
  refusedCodes,
  canChoose,
}: IEntryCheckAccountNoticesProps) => {
  const { t, i18n } = useTranslation('entryImport');

  const nameMarks = (lines: readonly IAccountLine[]): string => {
    const marks = lines.flatMap(({ ask }) => (ask ? [t(`accounts.status.${ask}`)] : []));
    return new Intl.ListFormat(i18n.language, { type: 'disjunction' }).format(new Set(marks));
  };

  return (
    <>
      {refusedCodes ? (
        <Callout title={t('check.refusedAccounts', { accounts: refusedCodes })} tone="warning" />
      ) : null}
      {open.length > 0 ? (
        <Callout title={t('check.openAccounts', countOf(open.length))} tone="warning">
          {canChoose ? t('check.openAccountsHint', { marks: nameMarks(open) }) : null}
        </Callout>
      ) : null}
      {same.length > 0 ? (
        <Callout title={t('check.sameAccounts', countOf(same.length))} tone="warning">
          {canChoose ? t('check.sameAccountsHint', { marks: nameMarks(same) }) : null}
        </Callout>
      ) : null}
    </>
  );
};
