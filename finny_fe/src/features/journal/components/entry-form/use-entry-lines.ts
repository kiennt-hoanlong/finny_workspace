import { JOURNAL_LINES_MIN } from '@finny/shared';
import { useFieldArray } from 'react-hook-form';

import { EMPTY_ENTRY_LINE } from '../../form-schemas';
import { getDueDateBasis, noteTypedDueDate } from './due-date';
import { compactEntryLines } from './entry-input';
import { isTypeKeptOnAccount, patchLine } from './foreign-line';
import { dropStrayProject, getLineUsage, isProjectCost, keepUsedBoxes } from './line-usage';
import { settleStoppedRefs } from './stopped-refs';

import type { IAccountView, ICodedRef } from '@finny/shared';
import type { UseFormReturn } from 'react-hook-form';

import type { TEntryFormValues, TEntryLineFormValues } from '../../form-schemas';

export type TEntryFormApi = UseFormReturn<TEntryFormValues>;

/**
 * The rows of "Các dòng Nợ Có" and what is done to them. One per form: react-hook-form keeps one
 * list of rows for a name. `values`: the rows as shown, with the due dates filled in.
 */
export const useEntryLines = (form: TEntryFormApi, values: TEntryLineFormValues[]) => {
  const { control, getValues, setValue } = form;
  // `rowKey`, not the default `id`: a saved line has an `id` of its own.
  const rows = useFieldArray({ control, name: 'lines', keyName: 'rowKey' });

  const change = (index: number, patch: Partial<TEntryLineFormValues>): void => {
    const before = getValues(`lines.${index}`);
    const line = settleStoppedRefs(before, dropStrayProject({ ...before, ...patch }));
    const basis = getDueDateBasis(line, line.account, getValues('documentDate'));
    setValue(`lines.${index}`, noteTypedDueDate(line, patch, basis), {
      shouldDirty: true,
      // After a first save the rows are checked again as they change, so a fixed row loses its mark.
      // Read as it changes: what the system fills in may come after the save.
      shouldValidate: form.formState.isSubmitted,
    });
  };

  return {
    keys: rows.fields.map(({ rowKey }) => rowKey),
    values,
    canRemove: rows.fields.length > JOURNAL_LINES_MIN,
    change,
    /**
     * UC 4.2 bước 5: the boxes the new account does not use are emptied, and the system fills the
     * cash-flow indicators in again.
     */
    changeAccount: (index: number, account: IAccountView): void => {
      const { id, code, name } = account;
      const line = getValues(`lines.${index}`);
      const isSame = line.account?.id === id;
      const patch = {
        ...keepUsedBoxes(line, getLineUsage(account)),
        account: { id, code, name },
        isRateTypeChosen: isSame ? line.isRateTypeChosen : isTypeKeptOnAccount(line),
        cashFlowChoices: isSame ? line.cashFlowChoices : [],
      };
      const currency = { account, currencyCode: getValues('currencyCode') };
      change(index, patchLine(getValues('lines'), index, patch, currency));
    },
    changePartner: (index: number, partner: ICodedRef | null): void =>
      change(index, {
        partner: partner ? { id: partner.id, code: partner.code, name: partner.name } : null,
      }),
    add: (): void => {
      rows.append({ ...EMPTY_ENTRY_LINE });
    },
    /**
     * Enter in the last cell of the last row. Not once that chose "Chi phí cho dự án": the project
     * is asked for under the row.
     */
    addOnEnter: (): boolean => {
      const last = getValues('lines').at(-1);
      if (last && isProjectCost(last.expenseItem) && last.project === null) return false;
      rows.append({ ...EMPTY_ENTRY_LINE });
      return true;
    },
    /** Sets a whole row; one past the last is added. */
    put: (index: number, line: TEntryLineFormValues): void => {
      if (index < rows.fields.length) change(index, line);
      else rows.append(line);
    },
    /** "Sao chép dòng": the same row right under it, as a new line. */
    copy: (index: number): void => {
      rows.insert(index + 1, { ...getValues(`lines.${index}`), id: undefined, saved: null });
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
