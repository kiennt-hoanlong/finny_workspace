import { useCallback, useMemo, useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';
import { useWatch } from 'react-hook-form';

import { useAccountListQuery } from '@/features/account';

import { usePartnerTermsQuery } from '../../hooks';
import { accountingLookupKeys, partnerTermsOptions } from '../../queries';
import { POSTING_ACCOUNT_FILTER } from '../pickers';
import { fillInDueDates, listTermPartners, listUnsureRows } from './due-date';

import type { IPartnerTerms } from '@finny/shared';

import type { IDueDateFacts, TDueDateRows, TDueDateSourceOf } from './due-date';
import type { TEntryFormApi } from './use-entry-lines';

/**
 * Off the chart the pickers read, with the accounts it lists above them: one divided since an entry
 * was saved still says where its due date came from.
 */
const useDueDateSources = (): TDueDateSourceOf => {
  const { data: chart } = useAccountListQuery(POSTING_ACCOUNT_FILTER);
  const sources = useMemo(
    () => chart && new Map(chart.map(({ id, dueDateSource }) => [id, dueDateSource])),
    [chart],
  );
  return useCallback(
    (accountId) => sources && ((accountId === null ? null : sources.get(accountId)) ?? null),
    [sources],
  );
};

/**
 * The rows with the due dates the system fills in (UC 4.2, field 16). They are worked out each time,
 * not written into the form: an answer that comes late takes nothing typed meanwhile away. A draft
 * made of a catch-up file keeps those it has, and what is empty waits for the posting (UC 4.17).
 */
export const useDueDates = ({ control, getValues }: TEntryFormApi) => {
  const queryClient = useQueryClient();
  const sourceOf = useDueDateSources();
  const [isSaveStopped, setIsSaveStopped] = useState(false);
  const [documentDate, inputMode, lines, pairs, isSetOnPosting] = useWatch({
    control,
    name: ['documentDate', 'inputMode', 'lines', 'pairs', 'isDueDateSetOnPosting'],
  });
  const listAwaited = (rows: TDueDateRows): string[] =>
    isSetOnPosting ? [] : listTermPartners(rows, sourceOf);
  const partnerIds = listAwaited({ documentDate, lines, pairs });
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
   * Before a save: what `fillInDueDates` needs, with the days of credit known when the others cannot
   * be read. `null` when nothing is to be sent, for the sake of `unsureRows`: also where the answer
   * leaves out a partner deleted since.
   */
  const settle = async (): Promise<IDueDateFacts | null> => {
    setIsSaveStopped(false);
    const awaited = listAwaited(getValues());
    if (awaited.length === 0) return { sourceOf, terms: [] };
    // Once: whoever pressed the button is waiting.
    const read = await queryClient
      .query({ ...partnerTermsOptions(awaited), retry: false })
      .catch((): IPartnerTerms[] => []);
    const facts = { sourceOf, terms: [...getKnownTerms(), ...read] };
    if (listUnsureRows(getValues(), facts).length === 0) return facts;
    setIsSaveStopped(true);
    return null;
  };

  return {
    lines: rows.lines,
    pairs: rows.pairs,
    /** The due dates that wait for the answer stay blank: to be typed, or asked for again. */
    isFailed: isError && !isFetching && isAnyUnknown(),
    /**
     * The rows, from 0, a save stopped for: until the days of credit are known, or the due date is
     * typed, theirs may be of what the row was before.
     */
    unsureRows: isSaveStopped
      ? listUnsureRows({ documentDate, inputMode, lines, pairs }, { sourceOf, terms })
      : [],
    /** Those rows wait for a partner the answer leaves out, deleted since: asking again won't help. */
    isPartnerGone: isSuccess,
    askAgain: (): void => {
      void refetch();
    },
    settle,
  };
};

export type TDueDatesApi = ReturnType<typeof useDueDates>;
