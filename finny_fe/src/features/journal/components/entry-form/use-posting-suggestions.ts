import {
  EEntrySide,
  EJournalEntryInputMode,
  EPostingSuggestionKind,
  POSTING_SUGGESTIONS_MAX,
} from '@finny/shared';

import { useDebouncedValue } from '@/lib';

import { EMPTY_ENTRY_LINE, EMPTY_ENTRY_PAIR } from '../../form-schemas';
import { usePostingSuggestionsQuery } from '../../hooks';
import { POSTING_ACCOUNT_FILTER, useAccountOptions } from '../pickers';
import { patchLine } from './foreign-line';
import { getLineUsage, keepUsedBoxes } from './line-usage';
import {
  getSuggestedPairs,
  getSuggestionQuery,
  keepPairPartner,
  placeAccounts,
  placeInRows,
} from './posting-suggestion';

import type { ICodedRef, TPostingSuggestion } from '@finny/shared';

import type { TEntryFormValues, TEntrySideFormValues } from '../../form-schemas';
import type { ISuggestedPair } from './posting-suggestion';
import type { TEntryFormApi, TEntryLinesApi } from './use-entry-lines';
import type { TEntryPairsApi } from './use-entry-pairs';
import type { TLinePartnersApi } from './use-line-partners';

/** How long the description is left alone before the suggestions are asked again. */
const SUGGESTION_DELAY_MS = 500;

const toRef = ({ id, code, name }: ICodedRef): ICodedRef => ({ id, code, name });

interface IPostingSuggestionsInput {
  form: TEntryFormApi;
  values: TEntryFormValues;
  lines: TEntryLinesApi;
  pairs: TEntryPairsApi;
  partners: Pick<TLinePartnersApi, 'followAccount'>;
}

/**
 * UC 4.3: the suggestions for what the form holds, and "Dùng". Accounts go to the rows that have
 * none yet; a row with an account keeps it, and a partner chosen before its account stays with one
 * that tracks partners. A row whose account asks for an expense item gets the one used last, unless
 * it has one. None is offered before the chart is there, which tells what each account tracks.
 */
export const usePostingSuggestions = ({
  form,
  values,
  lines,
  pairs,
  partners,
}: IPostingSuggestionsInput) => {
  const { findAccount, isLoading } = useAccountOptions(POSTING_ACCOUNT_FILTER);
  const description = useDebouncedValue(values.description.trim(), SUGGESTION_DELAY_MS);
  const { data } = usePostingSuggestionsQuery(getSuggestionQuery(description, values));
  const lastExpenseItem = data?.lastExpenseItem ?? null;

  const isPartnerTracked = ({ id }: ICodedRef): boolean => findAccount(id)?.tracksPartner ?? false;
  const getTracked = ({ debitAccount, creditAccount }: ISuggestedPair) => ({
    debit: isPartnerTracked(debitAccount),
    credit: isPartnerTracked(creditAccount),
  });

  const takeAccount = <TSide extends TEntrySideFormValues>(side: TSide, account: ICodedRef) => {
    const usage = getLineUsage(findAccount(account.id));
    const kept = keepUsedBoxes(side, usage);
    const hasNoItem = usage.expenseItem && kept.expenseItem === null;
    return hasNoItem ? { ...kept, expenseItem: lastExpenseItem } : kept;
  };

  /** As when the user picks the account: its partner may lack the role it expects (QT-33 d). */
  const followAccount = ({ partner }: TEntrySideFormValues, { id }: ICodedRef): void => {
    const account = findAccount(id);
    if (account) partners.followAccount(partner, account);
  };

  const fillPairs = (suggested: ISuggestedPair[]): void => {
    const current = form.getValues('pairs');
    const empty = current.flatMap((pair, row) =>
      pair.debitAccount === null && pair.creditAccount === null ? [row] : [],
    );
    const rows = placeInRows(empty, current.length, suggested.length);
    suggested.forEach((accounts, at) => {
      const { debitAccount, creditAccount } = accounts;
      const row = rows[at] ?? current.length;
      const pair = current[row] ?? EMPTY_ENTRY_PAIR;
      const { debit, credit } = keepPairPartner(pair, getTracked(accounts));
      pairs.put(row, {
        ...pair,
        debitAccount: toRef(debitAccount),
        creditAccount: toRef(creditAccount),
        debit: takeAccount(debit, debitAccount),
        credit: takeAccount(credit, creditAccount),
      });
      followAccount(debit, debitAccount);
      followAccount(credit, creditAccount);
    });
  };

  const fillLines = (suggested: ISuggestedPair[]): void => {
    const current = form.getValues('lines');
    const currencyCode = form.getValues('currencyCode');
    const accounts = suggested
      .flatMap(({ debitAccount, creditAccount }) => [
        { ref: debitAccount, side: EEntrySide.Debit },
        { ref: creditAccount, side: EEntrySide.Credit },
      ])
      .map((account) => ({ ...account, tracksPartner: isPartnerTracked(account.ref) }));
    const rows = placeAccounts(accounts, current);
    const lineOf = (at: number) => current[rows[at] ?? current.length] ?? EMPTY_ENTRY_LINE;
    const taken = suggested.flatMap((pair, at) => {
      const own = { debit: lineOf(2 * at), credit: lineOf(2 * at + 1) };
      const { debit, credit } = keepPairPartner(own, getTracked(pair));
      return [debit, credit];
    });
    accounts.forEach(({ ref, side }, at) => {
      const row = rows[at] ?? current.length;
      const line = { ...takeAccount(taken[at] ?? EMPTY_ENTRY_LINE, ref), account: toRef(ref) };
      const account = findAccount(ref.id);
      lines.put(row, patchLine(current, row, line, { account, currencyCode, side }));
      followAccount(line, ref);
    });
  };

  const apply = (suggestion: TPostingSuggestion): void => {
    const suggested = getSuggestedPairs(suggestion);
    if (form.getValues('inputMode') === EJournalEntryInputMode.Pair) fillPairs(suggested);
    else fillLines(suggested);
    // Bảng 4.2a row 12: the entry records the "nghiệp vụ mẫu" it was suggested from.
    if (suggestion.kind === EPostingSuggestionKind.Template) {
      form.setValue('template', toRef(suggestion.template), { shouldDirty: true });
    }
  };

  const suggestions = isLoading ? [] : (data?.suggestions ?? []);
  return { suggestions: suggestions.slice(0, POSTING_SUGGESTIONS_MAX), apply };
};
