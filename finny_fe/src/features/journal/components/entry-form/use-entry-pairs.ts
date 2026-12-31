import { useFieldArray, useWatch } from 'react-hook-form';

import { EMPTY_ENTRY_PAIR } from '../../form-schemas';
import { POSTING_ACCOUNT_FILTER, useAccountOptions } from '../pickers';
import { compactEntryPairs, JOURNAL_PAIRS_MIN } from './entry-input';
import { getDueDateOfPartner, getLineUsage, keepUsedBoxes } from './line-usage';

import type { IAccountView, ICodedRef, IPartnerListItem } from '@finny/shared';

import type { TEntryPairFormValues, TEntrySideFormValues } from '../../form-schemas';
import type { TPairSide } from './line-usage';
import type { TEntryFormApi } from './use-entry-lines';

const ACCOUNT_OF_SIDE = { debit: 'debitAccount', credit: 'creditAccount' } as const;

const toRef = ({ id, code, name }: ICodedRef): ICodedRef => ({ id, code, name });

/**
 * The rows of "Cặp Nợ Có" (UC 4.2 bước 4) and what is done to them. A pair has no copy (D9) and
 * the entry keeps one pair at least.
 */
export const useEntryPairs = (form: TEntryFormApi) => {
  const { control, getValues, setValue } = form;
  const { findAccount } = useAccountOptions(POSTING_ACCOUNT_FILTER);
  const { isSubmitted } = form.formState;
  const rows = useFieldArray({ control, name: 'pairs', keyName: 'rowKey' });
  const values = useWatch({ control, name: 'pairs' });

  const change = (index: number, patch: Partial<TEntryPairFormValues>): void => {
    const pair = getValues(`pairs.${index}`);
    setValue(
      `pairs.${index}`,
      { ...pair, ...patch },
      { shouldDirty: true, shouldValidate: isSubmitted },
    );
  };

  const changeSide = (
    index: number,
    side: TPairSide,
    patch: Partial<TEntrySideFormValues>,
  ): void => {
    change(index, { [side]: { ...getValues(`pairs.${index}.${side}`), ...patch } });
  };

  return {
    keys: rows.fields.map(({ rowKey }) => rowKey),
    values,
    canRemove: rows.fields.length > JOURNAL_PAIRS_MIN,
    change,
    changeSide,
    /** The boxes of the side the new account does not use are emptied. */
    changeAccount: (index: number, side: TPairSide, account: IAccountView): void => {
      const kept = keepUsedBoxes(getValues(`pairs.${index}.${side}`), getLineUsage(account));
      change(index, { [ACCOUNT_OF_SIDE[side]]: toRef(account), [side]: kept });
    },
    /** Bảng 4.2b row 16, as for a row of "Từng dòng". */
    changePartner: (index: number, side: TPairSide, partner: IPartnerListItem | null): void => {
      const pair = getValues(`pairs.${index}`);
      const ownDueDate = partner
        ? getDueDateOfPartner(
            findAccount(pair[ACCOUNT_OF_SIDE[side]]?.id ?? null)?.dueDateSource ?? null,
            getValues('documentDate'),
            partner,
          )
        : null;
      changeSide(index, side, {
        partner: partner ? toRef(partner) : null,
        dueDate: pair[side].dueDate ?? ownDueDate,
      });
    },
    add: (): void => {
      rows.append({ ...EMPTY_ENTRY_PAIR });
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
