import { useTranslation } from 'react-i18next';

import { AccountPicker, POSTING_ACCOUNT_FILTER } from '@/features/journal';

import type { ICodedRef } from '@finny/shared';

interface IEntryAccountPickerProps {
  /** Which line or row it is of, for a screen reader. */
  label: string;
  account: ICodedRef | null;
  isDisabled: boolean;
  onChoose: (account: ICodedRef) => void;
}

/**
 * "Chọn tài khoản Finny" in a cell of "Tài khoản trong tệp": the lowest accounts in use that take a
 * line. A choice is changed, never taken away.
 */
export const EntryAccountPicker = ({
  label,
  account,
  isDisabled,
  onChoose,
}: IEntryAccountPickerProps) => {
  const { t } = useTranslation('entryImport');

  return (
    <AccountPicker
      aria-label={label}
      disabled={isDisabled}
      filter={POSTING_ACCOUNT_FILTER}
      placeholder={t('accounts.placeholder')}
      selected={account}
      value={account?.id ?? null}
      onValueChange={(_id, chosen) => {
        if (chosen) onChoose({ id: chosen.id, code: chosen.code, name: chosen.name });
      }}
    />
  );
};
