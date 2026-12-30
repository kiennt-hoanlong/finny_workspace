import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';

import { DateInput, formatDayText, GridCustomEditCell } from '@mindra-ui';

import { AccountPicker, PartnerPicker, POSTING_ACCOUNT_FILTER } from '../pickers';
import { CatalogLookup, EmployeeLookup } from './catalog-lookups';

import type { IAccountView, ICodedRef } from '@finny/shared';
import type { ReactNode } from 'react';

import type { ILookupOption } from '@mindra-ui';

import type { IPartnerBox } from './use-line-partners';

interface ICellBaseProps {
  /** The name of the column, with the number of the row: "Tài khoản dòng 2". */
  label: string;
  value: ICodedRef | null;
  /** Why the cell is to be filled in again: `useRefProblems`. */
  problem?: string;
}

interface ICellProps<TValue> extends ICellBaseProps {
  onChange: (value: TValue) => void;
}

interface ITaggedCellProps<TValue> extends ICellProps<TValue> {
  /** What is said of the line under the text of the cell. */
  tag?: ReactNode;
}

/** "Tài khoản": the accounts that take a line (UC 4.2 4a). The cell shows the number. */
export const AccountCell = ({
  label,
  value,
  onChange,
  problem,
  tag,
}: ITaggedCellProps<IAccountView>) => (
  <GridCustomEditCell display={value?.code ?? ''} label={label} problem={problem} tag={tag}>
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

interface IPartnerCellProps extends ICellBaseProps {
  box: IPartnerBox;
}

/** "Đối tác": partners in use (UC 4.2 4b), or one added here. The cell shows the code. */
export const PartnerCell = ({ label, value, box, problem }: IPartnerCellProps) => (
  <GridCustomEditCell display={value?.code ?? ''} label={label} problem={problem}>
    {({ className, close }) => {
      // The cell takes the focus before a dialog of the box does, to get it back from the dialog.
      const leave = (): void => flushSync(() => close(true));
      const handleAdd = (typedName: string): void => {
        leave();
        box.onAdd?.(typedName);
      };
      return (
        <PartnerPicker
          isActiveOnly
          isClearable
          aria-label={label}
          className={className}
          onAdd={box.onAdd ? handleAdd : undefined}
          selected={value}
          value={value?.id ?? null}
          onValueChange={(id, partner) => {
            if (id !== null) leave();
            box.onChange(partner ?? null);
          }}
        />
      );
    }}
  </GridCustomEditCell>
);

interface ICatalogCellProps extends ITaggedCellProps<ICodedRef | null> {
  options: ILookupOption[];
}

/** A cell that chooses a row of a short catalogue by code or name. The cell shows the name. */
export const CatalogCell = ({
  label,
  value,
  onChange,
  options,
  problem,
  tag,
}: ICatalogCellProps) => (
  <GridCustomEditCell display={value?.name ?? ''} label={label} problem={problem} tag={tag}>
    {({ className, close }) => (
      <CatalogLookup
        className={className}
        label={label}
        onChange={onChange}
        onChosen={() => close(true)}
        options={options}
        value={value}
      />
    )}
  </GridCustomEditCell>
);

/** "Nhân viên": the employees of the company. The cell shows the name. */
export const EmployeeCell = ({ label, value, onChange, problem }: ICellProps<ICodedRef | null>) => (
  <GridCustomEditCell display={value?.name ?? ''} label={label} problem={problem}>
    {({ className, close }) => (
      <EmployeeLookup
        className={className}
        label={label}
        onChange={onChange}
        onChosen={() => close(true)}
        value={value}
      />
    )}
  </GridCustomEditCell>
);

interface IDueDateCellProps {
  label: string;
  /** As `DateInput` holds it: the cell shows a text that is no day as typed. */
  value: string | null;
  onChange: (value: string | null) => void;
}

/** "Hạn thanh toán": typed as dd/mm/yyyy or picked on the calendar. */
export const DueDateCell = ({ label, value, onChange }: IDueDateCellProps) => {
  const { t } = useTranslation('journal');
  return (
    <GridCustomEditCell display={formatDayText(value)} label={label}>
      {({ className, close }) => (
        <DateInput
          aria-label={label}
          className={className}
          onValueChange={onChange}
          pickerLabel={t('entryForm.general.pickDate')}
          value={value}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return;
            // Enter in a box sends the form otherwise, or opens the cell again once it has closed.
            event.preventDefault();
            close(true);
          }}
        />
      )}
    </GridCustomEditCell>
  );
};
