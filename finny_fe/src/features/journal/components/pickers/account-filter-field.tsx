import { ECatalogStatus, ECatalogStatusFilter } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useAccountListQuery } from '@/features/account';

import { FilterPickerField } from './filter-picker-field';

import type { IAccountListFilter } from '@finny/shared';

const EVERY_ACCOUNT: IAccountListFilter = { status: ECatalogStatusFilter.All };

interface IAccountFilterFieldProps {
  label: string;
  /** The id of the account chosen; `null` is "Tất cả". */
  value: string | null;
  onValueChange: (value: string | null) => void;
}

/**
 * "Tài khoản" of "Bộ lọc khác" of "Sổ Nhật ký chung": the whole chart, an account out of use saying
 * so. A parent stands for the accounts below it, as in "Sổ cái".
 */
export const AccountFilterField = (props: IAccountFilterFieldProps) => {
  const { t } = useTranslation('journal');
  const { data = [], isPending, error } = useAccountListQuery(EVERY_ACCOUNT);

  return (
    <FilterPickerField
      {...props}
      error={error}
      isLoading={isPending}
      options={data.map(({ id, code, name, status }) => ({
        value: id,
        code,
        name: status === ECatalogStatus.Active ? name : t('pickers.filter.outOfUse', { name }),
      }))}
    />
  );
};
