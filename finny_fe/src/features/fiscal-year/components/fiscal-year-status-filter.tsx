import { useTranslation } from 'react-i18next';

import { Select, SelectOption } from '@mindra-ui';

import { FISCAL_YEAR_STATUS_ALL, FISCAL_YEAR_STATUS_FILTERS } from '../search-params';

type TLockStatusFilter = (typeof FISCAL_YEAR_STATUS_FILTERS)[number];

interface ILockStatusFilterProps {
  value: TLockStatusFilter;
  onChange: (value: TLockStatusFilter) => void;
}

/**
 * "Trạng thái" over the years (UC 4.3 bước 1, "Tất cả" to start with) and over the periods of a
 * year (UC 4.4 bước 1, "Đang mở" to start with; issue #11): Đang mở, Đã khóa or Tất cả.
 */
export const LockStatusFilter = ({ value, onChange }: ILockStatusFilterProps) => {
  const { t } = useTranslation('fiscalYear');

  return (
    <Select
      aria-label={t('filter.status')}
      value={value}
      onChange={(event) => {
        const status = FISCAL_YEAR_STATUS_FILTERS.find((each) => each === event.target.value);
        if (status) onChange(status);
      }}
    >
      {FISCAL_YEAR_STATUS_FILTERS.map((each) => (
        <SelectOption key={each} value={each}>
          {each === FISCAL_YEAR_STATUS_ALL ? t('filter.all') : t(`status.${each}`)}
        </SelectOption>
      ))}
    </Select>
  );
};
