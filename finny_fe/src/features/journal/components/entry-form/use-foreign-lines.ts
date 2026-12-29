import { useRef } from 'react';

import { EExchangeRateType } from '@finny/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useWatch } from 'react-hook-form';

import { readIsoDate } from '@mindra-ui';

import { bookRateOptions } from '../../queries';
import { POSTING_ACCOUNT_FILTER, useAccountOptions } from '../pickers';
import { getBookDong, getSourceCurrency, isFilledAtBookRate, patchLine } from './foreign-line';
import { useSourceBalances } from './use-source-balances';

import type { IAccountingLookups, IAccountView, IBookRate, ICodedRef } from '@finny/shared';

import type { TEntryLineFormValues } from '../../form-schemas';
import type { TEntryFormApi, TEntryLinesApi } from './use-entry-lines';

interface IForeignLinesOptions {
  cashSources: IAccountingLookups['cashSources'];
  /** The posted entry being amended, if any: its own lines do not count in the balances. */
  amendedEntryId?: string;
}

/**
 * The lines of an entry in a foreign currency (UC 4.2 bước 5): the user types the foreign amount and
 * the dong of a line, and its rate follows. The dong of money paid out at "Ghi sổ" are filled in at
 * the book rate of its fund source (route 1.8), again each time what they come from changes.
 */
export const useForeignLines = (
  form: TEntryFormApi,
  lines: TEntryLinesApi,
  { cashSources, amendedEntryId }: IForeignLinesOptions,
) => {
  const queryClient = useQueryClient();
  const { findAccount } = useAccountOptions(POSTING_ACCOUNT_FILTER);
  const { control, getValues } = form;
  const [currencyCode, postingDate] = useWatch({ control, name: ['currencyCode', 'postingDate'] });
  const fills = useRef(new Set<Promise<void>>());
  const balances = useSourceBalances(
    { currencyCode, postingDate, lines: lines.values },
    { amendedEntryId, isSaveWaiting: form.formState.isSubmitting },
  );

  /** A fund source goes once it holds another currency than the line takes. */
  const dropUnfitSource = (line: TEntryLineFormValues): TEntryLineFormValues => {
    const source = cashSources.find(({ id }) => id === line.fundSource?.id);
    const currency = getSourceCurrency(line, getValues('currencyCode'));
    return source && source.currencyCode !== currency ? { ...line, fundSource: null } : line;
  };

  const change = (index: number, patch: Partial<TEntryLineFormValues>): void => {
    const rows = getValues('lines');
    const account = findAccount(rows[index]?.account?.id ?? null);
    const context = { account, currencyCode: getValues('currencyCode') };
    lines.change(index, dropUnfitSource(patchLine(rows, index, patch, context)));
  };

  const isFilled = (line: TEntryLineFormValues): boolean =>
    isFilledAtBookRate(line, findAccount(line.account?.id ?? null));

  /** The answer of a fund source goes to the lines blank by then: dong typed meanwhile stay. */
  const fillBlanks = (fundSourceId: string, bookRate: IBookRate): void =>
    getValues('lines').forEach((line, index) => {
      const { credit, foreignAmount, fundSource } = line;
      if (credit !== null || foreignAmount === null || foreignAmount <= 0) return;
      if (fundSource?.id !== fundSourceId || !isFilled(line)) return;
      lines.change(index, { credit: getBookDong(foreignAmount, bookRate) });
    });

  const getPostingDay = (): string | null => readIsoDate(getValues('postingDate'));

  const askBookRate = (fundSourceId: string): void => {
    const day = getPostingDay();
    if (!day) return;
    const query = { fundSourceId, postingDate: day, excludeEntryId: amendedEntryId };
    const fill = queryClient
      .query(bookRateOptions(query))
      .then(
        (bookRate) => {
          if (getPostingDay() === day) fillBlanks(fundSourceId, bookRate);
        },
        // The note of the fund source says it (`useSourceBalances`), with a way to ask again.
        () => undefined,
      )
      .finally(() => fills.current.delete(fill));
    fills.current.add(fill);
  };

  const fillDong = (index: number): void => {
    const line = getValues(`lines.${index}`);
    // Without a foreign amount there is nothing to work out: the dong of a revaluation are typed.
    if (!line.fundSource || !isFilled(line) || (line.foreignAmount ?? 0) <= 0) return;
    if (!getPostingDay()) return;
    // Dong of another amount, source or day are worse than none, for as long as the answer takes.
    if (line.credit !== null) lines.change(index, { credit: null });
    askBookRate(line.fundSource.id);
  };

  /** Resolves once no dong is being filled in, with whether it had to wait for some. */
  const settle = async (): Promise<boolean> => {
    if (fills.current.size === 0) return false;
    await Promise.all(fills.current);
    // The form can still be typed in meanwhile, which may ask for others.
    await settle();
    return true;
  };

  return {
    ...balances,
    changeAccount: (index: number, account: IAccountView): void => {
      const { rateType } = getValues(`lines.${index}`);
      lines.changeAccount(index, account);
      change(index, {});
      // Turned to "Ghi sổ" by the new account.
      if (rateType !== EExchangeRateType.Book) fillDong(index);
    },
    /** Dong typed on "Nợ" take back the ones the system filled in on "Có". */
    changeDebit: (index: number, debit: number | null): void => {
      const isMoved = (debit ?? 0) > 0 && isFilled(getValues(`lines.${index}`));
      change(index, isMoved ? { debit, credit: null } : { debit });
    },
    changeCredit: (index: number, credit: number | null): void => change(index, { credit }),
    changeForeignAmount: (index: number, foreignAmount: number | null): void => {
      change(index, { foreignAmount });
      fillDong(index);
    },
    changeRateType: (index: number, rateType: EExchangeRateType): void => {
      change(index, { rateType, isRateTypeChosen: true });
      fillDong(index);
    },
    changeFundSource: (index: number, fundSource: ICodedRef | null): void => {
      change(index, { fundSource });
      fillDong(index);
    },
    followPostingDate: (): void => {
      getValues('lines').forEach((_, index) => fillDong(index));
    },
    /** The foreign amounts go, the dong stay. */
    followCurrency: (): void => {
      getValues('lines').forEach(({ account }, index) => {
        if (account) change(index, { foreignAmount: null });
      });
    },
    /** Reads the balance of a fund source again, and fills in the dong that wait for it. */
    askAgain: askBookRate,
    settle,
  };
};

export type TForeignLinesApi = ReturnType<typeof useForeignLines>;
