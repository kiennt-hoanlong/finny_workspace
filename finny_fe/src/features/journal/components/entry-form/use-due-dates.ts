import { useMemo, useState } from 'react';

import { ECatalogStatusFilter } from '@finny/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useWatch } from 'react-hook-form';

import { accountListOptions, useAccountListQuery } from '@/features/account';

import { usePartnerTermsQuery } from '../../hooks';
import { accountingLookupKeys, partnerTermsOptions } from '../../queries';
import { fillInDueDates, listTermPartners, listUnsureRows } from './due-date';

import type { IAccountListFilter, IAccountView, IPartnerTerms } from '@finny/shared';

import type { IDueDateFacts, TDueDateSourceOf } from './due-date';
import type { TEntryFormApi } from './use-entry-lines';

/**
 * Not the chart of the pickers: a saved line stays on its account once that one is locked, divided
 * or out of use, and its due date still comes from there.
 */
const WHOLE_CHART: IAccountListFilter = { status: ECatalogStatusFilter.All };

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
  const chart = useAccountListQuery(WHOLE_CHART);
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

  /**
   * Before a save: what `fillInDueDates` needs, or as much of it as can be read. `null` when nothing
   * is to be sent, for the sake of `unsureRows`: also where the answer leaves out a partner deleted
   * since.
   */
  const settle = async (): Promise<IDueDateFacts | null> => {
    setIsSaveStopped(false);
    // The posting works them out (UC 4.17): the draft waits for nothing.
    if (isSetOnPosting) return { sourceOf, terms: [] };
    // Each once: whoever pressed the button is waiting.
    const accounts = await queryClient
      .query({ ...accountListOptions(WHOLE_CHART), staleTime: 'static', retry: false })
      .catch(() => undefined);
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
    /**
     * The rows, from 0, a save stopped for: until the days of credit are known, or the due date is
     * typed, theirs may be of what the row was before.
     */
    unsureRows: isSaveStopped
      ? listUnsureRows({ documentDate, inputMode, lines, pairs }, { sourceOf, terms })
      : [],
    /** Those rows wait for a partner the answer leaves out, deleted since: asking again won't help. */
    isPartnerGone: isSuccess && !isChartFailed,
    askAgain: (): void => {
      // The days of credit are asked for with it: they wait for the accounts.
      void (isChartFailed ? chart.refetch() : refetch());
    },
    settle,
  };
};

export type TDueDatesApi = ReturnType<typeof useDueDates>;
