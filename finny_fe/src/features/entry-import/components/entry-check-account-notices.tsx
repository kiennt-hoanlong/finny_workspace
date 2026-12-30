import { useTranslation } from 'react-i18next';

import { Callout } from '@mindra-ui';

import { countOf } from '../format';

interface IEntryCheckAccountNoticesProps {
  /** The old accounts still without a Finny one, and those of the file that take no line. */
  openAccounts: number;
  /** The rows with one account on both sides (2h). */
  sameAccounts: number;
  /** Whoever may only post reads what waits, and is not told to choose. */
  canChoose: boolean;
}

/**
 * Over "Tài khoản trong tệp" (design 4.17 bước 3): what is still to be chosen, and by which mark its
 * lines are found. A row with one account on both sides has accounts: one of the two is another.
 */
export const EntryCheckAccountNotices = ({
  openAccounts,
  sameAccounts,
  canChoose,
}: IEntryCheckAccountNoticesProps) => {
  const { t } = useTranslation('entryImport');

  return (
    <>
      {openAccounts > 0 ? (
        <Callout title={t('check.openAccounts', countOf(openAccounts))} tone="warning">
          {canChoose ? t('check.openAccountsHint') : null}
        </Callout>
      ) : null}
      {sameAccounts > 0 ? (
        <Callout title={t('check.sameAccounts', countOf(sameAccounts))} tone="warning">
          {canChoose ? t('check.sameAccountsHint') : null}
        </Callout>
      ) : null}
    </>
  );
};
