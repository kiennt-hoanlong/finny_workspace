import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { useDebouncedValue } from '@/lib';
import { DateInput, formatIsoAsVnDate, GridCustomEditCell, Lookup } from '@mindra-ui';

import { useEmployeeLookupQuery } from '../../hooks';
import { AccountPicker, PartnerPicker, POSTING_ACCOUNT_FILTER } from '../pickers';
import { keepEnterInOpenList } from '../pickers/picker-lookup';

import type { IAccountView, ICodedRef, IPartnerListItem } from '@finny/shared';

import type { ILookupOption } from '@mindra-ui';

/** How long the search of a cell waits after the last key. */
const SEARCH_DELAY_MS = 300;

interface ICellProps<TValue> {
  /** The name of the column, with the number of the row: "Tài khoản dòng 2". */
  label: string;
  value: ICodedRef | null;
  onChange: (value: TValue) => void;
}

/** "Tài khoản": the accounts that take a line (UC 4.2 4a). The cell shows the number. */
export const AccountCell = ({ label, value, onChange }: ICellProps<IAccountView>) => (
  <GridCustomEditCell display={value?.code ?? ''} label={label}>
    {({ className, close }) => (
      <AccountPicker
        aria-label={label}
        className={className}
        filter={POSTING_ACCOUNT_FILTER}
        value={value?.id ?? null}
        onValueChange={(_id, account) => {
          if (account) onChange(account);
          close(true);
        }}
      />
    )}
  </GridCustomEditCell>
);

/** "Đối tác": partners in use (UC 4.2 4b). The cell shows the code. */
export const PartnerCell = ({ label, value, onChange }: ICellProps<IPartnerListItem | null>) => (
  <GridCustomEditCell display={value?.code ?? ''} label={label}>
    {({ className, close }) => (
      <PartnerPicker
        isActiveOnly
        isClearable
        aria-label={label}
        className={className}
        selected={value}
        value={value?.id ?? null}
        onValueChange={(id, partner) => {
          onChange(partner ?? null);
          if (id !== null) close(true);
        }}
      />
    )}
  </GridCustomEditCell>
);

interface ICatalogCellProps extends ICellProps<ICodedRef | null> {
  options: ILookupOption[];
  isLoading?: boolean;
  /** Told what is typed, for a list the server searches; the list then shows every row it gets. */
  onSearch?: (text: string) => void;
}

/** A cell that chooses a row of a short catalogue by code or name. The cell shows the name. */
export const CatalogCell = ({
  label,
  value,
  onChange,
  options,
  isLoading = false,
  onSearch,
}: ICatalogCellProps) => {
  const { t } = useTranslation(['journal', 'common']);
  return (
    <GridCustomEditCell display={value?.name ?? ''} label={label}>
      {({ className, close }) => (
        <Lookup
          aria-label={label}
          className={className}
          codeLabel={t('entryForm.lines.code')}
          emptyText={t('entryForm.lines.emptyLookup')}
          filterOption={onSearch ? () => true : undefined}
          isLoading={isLoading}
          loadingText={t('common:loading')}
          nameLabel={t('entryForm.lines.name')}
          onKeyDown={keepEnterInOpenList}
          options={options}
          value={value?.id ?? null}
          onQueryChange={(text) => {
            onSearch?.(text);
            if (text === '' && value !== null) onChange(null);
          }}
          onValueChange={(_id, option) => {
            if (option) onChange({ id: option.value, code: option.code, name: option.name });
            close(true);
          }}
        />
      )}
    </GridCustomEditCell>
  );
};

/** "Nhân viên": the employees of the company, searched by the server; a resigned one says so. */
export const EmployeeCell = ({ label, value, onChange }: ICellProps<ICodedRef | null>) => {
  const { t } = useTranslation('journal');
  const [text, setText] = useState('');
  const { data = [], isFetching } = useEmployeeLookupQuery(
    useDebouncedValue(text, SEARCH_DELAY_MS),
  );
  const found = data.map(({ id, code, name, isResigned }) => ({
    value: id,
    code,
    name: isResigned ? t('entryForm.lines.resigned', { name }) : name,
  }));
  // The employee of the row stays in the list, so the field shows it before any search.
  const isListed = value === null || found.some((option) => option.value === value.id);
  const own = isListed ? [] : [{ value: value.id, code: value.code, name: value.name }];

  const isSearching = isFetching && data.length === 0;

  const handleChange = (next: ICodedRef | null): void => {
    const employee = data.find(({ id }) => id === next?.id);
    onChange(employee ? { id: employee.id, code: employee.code, name: employee.name } : next);
  };

  return (
    <CatalogCell
      isLoading={isSearching}
      label={label}
      onChange={handleChange}
      onSearch={setText}
      options={[...own, ...found]}
      value={value}
    />
  );
};

interface IDueDateCellProps {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
}

/** "Hạn thanh toán": typed as dd/mm/yyyy or picked on the calendar. */
export const DueDateCell = ({ label, value, onChange }: IDueDateCellProps) => {
  const { t } = useTranslation('journal');
  return (
    <GridCustomEditCell display={value ? formatIsoAsVnDate(value) : ''} label={label}>
      {({ className, close }) => (
        <DateInput
          aria-label={label}
          className={className}
          onValueChange={onChange}
          pickerLabel={t('entryForm.general.pickDate')}
          value={value}
          onKeyDown={(event) => {
            if (event.key === 'Enter') close(true);
          }}
        />
      )}
    </GridCustomEditCell>
  );
};
