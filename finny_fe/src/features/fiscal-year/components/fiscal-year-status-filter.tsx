import { useTranslation } from 'react-i18next';

import { Select, SelectOption } from '@mindra-ui';

import { useFiscalYearPageParams } from '../hooks';
import { FISCAL_YEAR_STATUS_ALL, FISCAL_YEAR_STATUS_FILTERS } from '../search-params';

/** The status filter over the list (UC 4.3 bước 1), kept in the URL: "Tất cả" to start with. */
export const FiscalYearStatusFilter = () => {
  const { t } = useTranslation('fiscalYear');
  const [params, setParams] = useFiscalYearPageParams();

  return (
    <Select
      aria-label={t('filter.status')}
      value={params.status}
      onChange={(event) => {
        const status = FISCAL_YEAR_STATUS_FILTERS.find((value) => value === event.target.value);
        void setParams({ status: status ?? null });
      }}
    >
      {FISCAL_YEAR_STATUS_FILTERS.map((value) => (
        <SelectOption key={value} value={value}>
          {value === FISCAL_YEAR_STATUS_ALL ? t('filter.all') : t(`status.${value}`)}
        </SelectOption>
      ))}
    </Select>
  );
};
