import { EMPLOYEE_LOOKUP_SEARCH_MAX_LENGTH, PARTNER_SEARCH_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { FilterPickerField } from './filter-picker-field';
import styles from './picker.module.css';
import { useEmployeeOptions } from './use-employee-options';
import { usePartnerOptions } from './use-partner-options';

import type { ILookupOption } from '@mindra-ui';

/** A line names a partner or an employee: one of the two is set, or none. */
export interface IPartyFilter {
  partner: string | null;
  employee: string | null;
}

const NOBODY: IPartyFilter = { partner: null, employee: null };

const inGroup = (options: ILookupOption[], group: string): ILookupOption[] =>
  options.map((option) => ({ ...option, group }));

interface IPartyFilterFieldProps {
  label: string;
  value: IPartyFilter;
  onValueChange: (value: IPartyFilter) => void;
}

/**
 * "Đối tượng" of "Bộ lọc khác" of "Sổ Nhật ký chung" (UC 4.7 bước 8): the partners, then the
 * employees, in one list, searched together by the server.
 */
export const PartyFilterField = ({ label, value, onValueChange }: IPartyFilterFieldProps) => {
  const { t } = useTranslation('journal');
  const partners = usePartnerOptions({
    value: value.partner,
    selected: null,
    isActiveOnly: false,
    isMergedOnly: false,
  });
  const employees = useEmployeeOptions(value.employee);
  const chosen = value.partner ?? value.employee;

  const handleSearch = (text: string): void => {
    partners.setText(text);
    employees.setText(text);
  };
  const handleValueChange = (id: string | null): void => {
    if (id === null) {
      onValueChange(NOBODY);
      return;
    }
    if (id === chosen) return;
    if (partners.take(id)) {
      onValueChange({ ...NOBODY, partner: id });
      return;
    }
    employees.take(id);
    onValueChange({ ...NOBODY, employee: id });
  };

  return (
    <FilterPickerField
      className={styles.partner}
      error={partners.error ?? employees.error}
      isLoading={partners.isLoading || employees.isLoading}
      isValueLoading={partners.isValueLoading || employees.isValueLoading}
      label={label}
      maxLength={Math.min(PARTNER_SEARCH_MAX_LENGTH, EMPLOYEE_LOOKUP_SEARCH_MAX_LENGTH)}
      onQueryChange={handleSearch}
      onValueChange={handleValueChange}
      value={chosen}
      filterOption={(option, query) =>
        partners.isListed(option, query) || employees.isListed(option, query)
      }
      onOpenChange={(isOpen) => {
        // The lookup dropped what was typed: the list opens again on everybody.
        if (!isOpen) handleSearch('');
      }}
      options={[
        ...inGroup(partners.options, t('pickers.party.partners')),
        ...inGroup(employees.options, t('pickers.party.employees')),
      ]}
    />
  );
};
