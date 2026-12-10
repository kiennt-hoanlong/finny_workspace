import { useState } from 'react';

import { PARTNER_IMPORT_REVIEW_RESULTS } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn, Select, SelectOption } from '@mindra-ui';

import { PARTNER_IMPORT_REVIEW_FILTERS, partnerImportSearchParams } from '../import-search-params';
import { PARTNER_FILTER_ALL } from '../search-params';
import styles from './partner-import-result-filter.module.css';

import type { TPartnerImportReviewFilter } from '../import-search-params';

interface IPartnerImportResultFilterProps {
  value: TPartnerImportReviewFilter;
  onChange: (value: TPartnerImportReviewFilter) => void;
}

/**
 * "Kết quả: Lỗi, Bỏ qua, Chờ chọn" of design 4.6: which of the rows not written are listed. A
 * phone has it only once it narrows the list, as when a link was opened there, and then keeps
 * it: hiding it as the list is widened again would drop the focus it holds.
 */
export const PartnerImportResultFilter = ({ value, onChange }: IPartnerImportResultFilterProps) => {
  const { t } = useTranslation('partner');
  const isNarrowing = value !== PARTNER_FILTER_ALL;
  const [isShown, setIsShown] = useState(isNarrowing);
  if (isNarrowing && !isShown) setIsShown(true);
  const getText = (filter: TPartnerImportReviewFilter): string =>
    filter === PARTNER_FILTER_ALL
      ? PARTNER_IMPORT_REVIEW_RESULTS.map((result) => t(`import.rows.result.${result}`)).join(', ')
      : t(`import.rows.result.${filter}`);

  return (
    <div className={cn(styles.filter, isShown && styles.active)}>
      <Select
        aria-label={t('import.rows.filter')}
        className={styles.select}
        value={value}
        onChange={(event) =>
          onChange(partnerImportSearchParams.result.parse(event.target.value) ?? PARTNER_FILTER_ALL)
        }
      >
        {PARTNER_IMPORT_REVIEW_FILTERS.map((filter) => (
          <SelectOption key={filter} value={filter}>
            {t('import.rows.filterValue', { value: getText(filter) })}
          </SelectOption>
        ))}
      </Select>
    </div>
  );
};
