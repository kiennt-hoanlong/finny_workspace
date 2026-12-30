import { useMemo, useState } from 'react';

import { ECatalogStatusFilter } from '@finny/shared';
import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query';
import { useWatch } from 'react-hook-form';

import { accountListOptions } from '@/features/account';

import { usePartnerTermsQuery } from '../../hooks';
import { accountingLookupKeys, partnerTermsOptions } from '../../queries';
import { fillInDueDates, listTermPartners, listUnsureRows } from './due-date';

import type { IAccountView, IPartnerTerms } from '@finny/shared';

import type { IDueDateFacts, TDueDateSourceOf } from './due-date';
import type { TEntryFormApi } from './use-entry-lines';

/**
 * Not the chart of the pickers: a saved line stays on its account once that one is locked, divided
 * or out of use, and its due date still comes from there. `always`: a save waits for it, as it does
 * for the days of credit (`partnerTermsOptions`), so offline it fails at once.
 */
const wholeChartOptions = queryOptions({
  ...accountListOptions({ status: ECatalogStatusFilter.All }),
  networkMode: 'always',
});

/**
 * What a due date that is not known waits for: the accounts, the days of credit, or a partner the
 * answer leaves out, deleted since, for whom asking again will not help.
 */
export type TDueDateLack = 'accounts' | 'terms' | 'partner';

const composeSourceOf = (chart: IAccountView[] | undefined): TDueDateSourceOf => {
  const sources = chart && new Map(chart.map(({ id, dueDateSource }) => [id, dueDateSource]));
  return (accountId) => {
    if (accountId === null) return null;
    return sources && (sources.get(accountId) ?? null);
  };
};

/**
 * The rows with the due dates the system fills in (UC 4.2, field 16). They are worked out each time,
 * not written into the form: an answer that comes late takes nothing typed meanwhile away. A draft
 * made of a catch-up file keeps those it has, and what is empty waits for the posting (UC 4.17).
 */
export const useDueDates = ({ control, getValues }: TEntryFormApi) => {
  const queryClient = useQueryClient();
  const chart = useQuery(wholeChartOptions);
  const sourceOf = useMemo(() => composeSourceOf(chart.data), [chart.data]);
  const isChartFailed = chart.isError && chart.data === undefined;
  const [isSaveStopped, setIsSaveStopped] = useState(false);
  const [documentDate, inputMode, lines, pairs, isSetOnPosting] = useWatch({
    control,
    name: ['documentDate', 'inputMode', 'lines', 'pairs', 'isDueDateSetOnPosting'],
  });
  const partnerIds = isSetOnPosting
    ? []
    : listTermPartners({ documentDate, lines, pairs }, sourceOf);
  const { data = [], isError, isFetching, isSuccess, refetch } = usePartnerTermsQuery(partnerIds);

  /**
   * Each partner added asks for all of them again: what was read before stands until the answer
   * comes, and when none does.
   */
  const getKnownTerms = (): IPartnerTerms[] =>
    queryClient
      .getQueriesData<IPartnerTerms[]>({ queryKey: accountingLookupKeys.partnerTerms() })
      .flatMap(([, read]) => read ?? []);

  const terms = isSetOnPosting ? [] : [...getKnownTerms(), ...data];
  const rows = fillInDueDates({ documentDate, lines, pairs }, { sourceOf, terms });
  const isAnyUnknown = (): boolean =>
    partnerIds.some((id) => terms.every(({ partnerId }) => partnerId !== id));
  const getLack = (): TDueDateLack => {
    if (chart.data === undefined) return 'accounts';
    return isSuccess ? 'partner' : 'terms';
  };

  /**
   * Before a save: what `fillInDueDates` needs, or as much of it as can be read. `null` when nothing
   * is to be sent, for the sake of `unsureRows`.
   */
  const settle = async (): Promise<IDueDateFacts | null> => {
    setIsSaveStopped(false);
    // The posting works them out (UC 4.17): the draft waits for nothing.
    if (isSetOnPosting) return { sourceOf, terms: [] };
    // Where no row has a due date to work out, whatever its account, the accounts are not waited for.
    const isAnyDue = listTermPartners(getValues(), () => undefined).length > 0;
    // Each once: whoever pressed the button is waiting.
    const accounts = isAnyDue
      ? await queryClient
          .query({ ...wholeChartOptions, staleTime: 'static', retry: false })
          .catch(() => undefined)
      : chart.data;
    const facts = { sourceOf: composeSourceOf(accounts), terms: getKnownTerms() };
    const awaited = listTermPartners(getValues(), facts.sourceOf);
    if (awaited.length > 0) {
      const read = await queryClient
        .query({ ...partnerTermsOptions(awaited), retry: false })
        .catch((): IPartnerTerms[] => []);
      facts.terms = [...getKnownTerms(), ...read];
    }
    if (listUnsureRows(getValues(), facts).length === 0) return facts;
    setIsSaveStopped(true);
    return null;
  };

  return {
    lines: rows.lines,
    pairs: rows.pairs,
    /** The due dates that wait for an answer stay blank: to be typed, or asked for again. */
    isFailed: isChartFailed
      ? !chart.isFetching && partnerIds.length > 0
      : isError && !isFetching && isAnyUnknown(),
    /** The rows, from 0, a save stopped for: until what they lack is read, or the date is typed. */
    unsureRows: isSaveStopped
      ? listUnsureRows({ documentDate, inputMode, lines, pairs }, { sourceOf, terms })
      : [],
    lack: getLack(),
    askAgain: (): void => {
      // The days of credit are asked for with it: they wait for the accounts.
      void (isChartFailed ? chart.refetch() : refetch());
    },
    settle,
  };
};

export type TDueDatesApi = ReturnType<typeof useDueDates>;
