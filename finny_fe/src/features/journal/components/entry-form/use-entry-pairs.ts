import { useFieldArray } from 'react-hook-form';

import { EMPTY_ENTRY_PAIR } from '../../form-schemas';
import { getDueDateBasis, noteTypedDueDate } from './due-date';
import { compactEntryPairs, JOURNAL_PAIRS_MIN } from './entry-input';
import { ACCOUNT_OF_SIDE, dropStrayProject, getLineUsage, keepUsedBoxes } from './line-usage';
import { settleStoppedPair } from './stopped-refs';

import type { IAccountView, ICodedRef } from '@finny/shared';

import type { TEntryPairFormValues, TEntrySideFormValues } from '../../form-schemas';
import type { TPairSide } from './line-usage';
import type { TEntryFormApi } from './use-entry-lines';

const toRef = ({ id, code, name }: ICodedRef): ICodedRef => ({ id, code, name });

/**
 * The rows of "Cặp Nợ Có" (UC 4.2 bước 4) and what is done to them. A pair has no copy (D9) and
 * the entry keeps one pair at least. `values`: the pairs as shown, with the due dates filled in.
 */
export const useEntryPairs = (form: TEntryFormApi, values: TEntryPairFormValues[]) => {
  const { control, getValues, setValue } = form;
  const rows = useFieldArray({ control, name: 'pairs', keyName: 'rowKey' });

  const change = (index: number, patch: Partial<TEntryPairFormValues>): void => {
    const pair = getValues(`pairs.${index}`);
    setValue(`pairs.${index}`, settleStoppedPair(pair, { ...pair, ...patch }), {
      shouldDirty: true,
      shouldValidate: form.formState.isSubmitted,
    });
  };

  const changeSide = (
    index: number,
    side: TPairSide,
    patch: Partial<TEntrySideFormValues>,
  ): void => {
    const pair = getValues(`pairs.${index}`);
    const changed = dropStrayProject({ ...pair[side], ...patch });
    const account = pair[ACCOUNT_OF_SIDE[side]];
    const basis = getDueDateBasis(changed, account, getValues('documentDate'));
    change(index, { [side]: noteTypedDueDate(changed, patch, basis) });
  };

  return {
    keys: rows.fields.map(({ rowKey }) => rowKey),
    values,
    canRemove: rows.fields.length > JOURNAL_PAIRS_MIN,
    change,
    changeSide,
    /** As for a line: `useEntryLines`. */
    changeAccount: (index: number, side: TPairSide, account: IAccountView): void => {
      const pair = getValues(`pairs.${index}`);
      const kept = keepUsedBoxes(pair[side], getLineUsage(account));
      const isSame = pair[ACCOUNT_OF_SIDE[side]]?.id === account.id;
      change(index, {
        [ACCOUNT_OF_SIDE[side]]: toRef(account),
        [side]: isSame ? kept : { ...kept, cashFlowChoices: [] },
      });
    },
    changePartner: (index: number, side: TPairSide, partner: ICodedRef | null): void =>
      changeSide(index, side, { partner: partner ? toRef(partner) : null }),
    add: (): void => {
      rows.append({ ...EMPTY_ENTRY_PAIR });
    },
    /** Enter in the last cell of the last row. */
    addOnEnter: (): boolean => {
      rows.append({ ...EMPTY_ENTRY_PAIR });
      return true;
    },
    /** Sets a whole pair; one past the last is added. */
    put: (index: number, pair: TEntryPairFormValues): void => {
      if (index < rows.fields.length) change(index, pair);
      else rows.append(pair);
    },
    /** Takes both lines of the pair away (UC 4.2 bước 4). */
    remove: (index: number): void => {
      if (rows.fields.length > JOURNAL_PAIRS_MIN) rows.remove(index);
    },
    /** Before a save: blank pairs between two filled ones go, so row numbers stay in order. */
    compact: (): TEntryPairFormValues[] => {
      const pairs = getValues('pairs');
      const compacted = compactEntryPairs(pairs);
      const hasGap = compacted.some((pair, index) => pair !== pairs[index]);
      if (hasGap || compacted.length !== pairs.length) rows.replace(compacted);
      return compacted;
    },
  };
};

export type TEntryPairsApi = ReturnType<typeof useEntryPairs>;
