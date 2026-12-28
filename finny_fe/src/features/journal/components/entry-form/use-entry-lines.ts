import { JOURNAL_LINES_MIN } from '@finny/shared';
import { useFieldArray, useWatch } from 'react-hook-form';

import { EMPTY_ENTRY_LINE } from '../../form-schemas';
import { POSTING_ACCOUNT_FILTER, useAccountOptions } from '../pickers';
import { compactEntryLines } from './entry-input';
import { isForeignLine, toForeignState } from './foreign-line';
import { getDueDateOfPartner, getLineUsage, keepUsedBoxes } from './line-usage';

import type { IAccountView, IPartnerListItem } from '@finny/shared';
import type { UseFormReturn } from 'react-hook-form';

import type { TEntryFormValues, TEntryLineFormValues } from '../../form-schemas';

export type TEntryFormApi = UseFormReturn<TEntryFormValues>;

/**
 * The rows of "Các dòng Nợ Có" and what is done to them. One per form: react-hook-form keeps one
 * list of rows for a name.
 */
export const useEntryLines = (form: TEntryFormApi) => {
  const { control, getValues, setValue } = form;
  const { findAccount } = useAccountOptions(POSTING_ACCOUNT_FILTER);
  // After a first save the rows are checked again as they change, so a fixed row loses its mark.
  const { isSubmitted } = form.formState;
  // `rowKey`, not the default `id`: a saved line has an `id` of its own.
  const rows = useFieldArray({ control, name: 'lines', keyName: 'rowKey' });
  const values = useWatch({ control, name: 'lines' });

  const change = (index: number, patch: Partial<TEntryLineFormValues>): void => {
    const line = getValues(`lines.${index}`);
    setValue(
      `lines.${index}`,
      { ...line, ...patch },
      { shouldDirty: true, shouldValidate: isSubmitted },
    );
  };

  return {
    keys: rows.fields.map(({ rowKey }) => rowKey),
    values,
    canRemove: rows.fields.length > JOURNAL_LINES_MIN,
    change,
    /** UC 4.2 bước 5: the boxes the new account does not use are emptied. */
    changeAccount: (index: number, account: IAccountView): void => {
      const { id, code, name } = account;
      const line = { ...getValues(`lines.${index}`), account: { id, code, name } };
      // QT-15 b: an account that tracks the foreign currency of the entry takes a foreign amount.
      const isForeign = isForeignLine(account, getValues('currencyCode'));
      const kept = keepUsedBoxes(line, getLineUsage(account));
      change(index, toForeignState(kept, isForeign, getValues('exchangeRate')));
    },
    /** Bảng 4.2b row 16: the partner brings the due date of a row that has none yet. */
    changePartner: (index: number, partner: IPartnerListItem | null): void => {
      const line = getValues(`lines.${index}`);
      const ownDueDate = partner
        ? getDueDateOfPartner(
            findAccount(line.account?.id ?? null)?.dueDateSource ?? null,
            getValues('documentDate'),
            partner,
          )
        : null;
      change(index, {
        partner: partner ? { id: partner.id, code: partner.code, name: partner.name } : null,
        dueDate: line.dueDate ?? ownDueDate,
      });
    },
    add: (): void => {
      rows.append({ ...EMPTY_ENTRY_LINE });
    },
    /** Sets a whole row; one past the last is added. */
    put: (index: number, line: TEntryLineFormValues): void => {
      if (index < rows.fields.length) change(index, line);
      else rows.append(line);
    },
    /** "Sao chép dòng": the same row right under it, as a new line. */
    copy: (index: number): void => {
      rows.insert(index + 1, { ...getValues(`lines.${index}`), id: undefined });
    },
    remove: (index: number): void => {
      if (rows.fields.length > JOURNAL_LINES_MIN) rows.remove(index);
    },
    /** Before a save: blank rows between two filled ones go, so row numbers are line numbers. */
    compact: (): TEntryLineFormValues[] => {
      const lines = getValues('lines');
      const compacted = compactEntryLines(lines);
      const hasGap = compacted.some((line, index) => line !== lines[index]);
      if (hasGap || compacted.length !== lines.length) rows.replace(compacted);
      return compacted;
    },
  };
};

export type TEntryLinesApi = ReturnType<typeof useEntryLines>;
