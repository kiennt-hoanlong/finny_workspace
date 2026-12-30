import { EMPLOYEE_LOOKUP_SEARCH_MAX_LENGTH } from '@finny/shared';

import { FilterPickerField } from './filter-picker-field';
import { useEmployeeOptions } from './use-employee-options';

interface IEmployeeFilterFieldProps {
  label: string;
  /** The id of the employee chosen; `null` is "Tất cả". */
  value: string | null;
  onValueChange: (value: string | null) => void;
}

/** "Nhân viên" of "Bộ lọc khác" of "Sổ chi tiết", resigned employees among the others. */
export const EmployeeFilterField = ({ label, value, onValueChange }: IEmployeeFilterFieldProps) => {
  const employees = useEmployeeOptions(value);
  return (
    <FilterPickerField
      error={employees.error}
      filterOption={employees.isListed}
      isLoading={employees.isLoading}
      isValueLoading={employees.isValueLoading}
      label={label}
      maxLength={EMPLOYEE_LOOKUP_SEARCH_MAX_LENGTH}
      onQueryChange={employees.setText}
      options={employees.options}
      value={value}
      onOpenChange={(isOpen) => {
        // The lookup dropped what was typed: the list opens again on every employee.
        if (!isOpen) employees.setText('');
      }}
      onValueChange={(id) => {
        employees.take(id);
        onValueChange(id);
      }}
    />
  );
};
