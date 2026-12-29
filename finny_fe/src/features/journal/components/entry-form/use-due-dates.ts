import { useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';
import { useWatch } from 'react-hook-form';

import { usePartnerTermsQuery } from '../../hooks';
import { partnerTermsOptions } from '../../queries';
import { fillInDueDates, listTermPartners } from './due-date';

import type { IPartnerTerms } from '@finny/shared';

import type { TEntryFormApi } from './use-entry-lines';

/**
 * The rows with the due dates the system fills in (UC 4.2, field 16). They are worked out each time,
 * not written into the form: an answer that comes late takes nothing typed meanwhile away.
 */
export const useDueDates = ({ control, getValues }: TEntryFormApi) => {
  const queryClient = useQueryClient();
  const [documentDate, lines, pairs] = useWatch({
    control,
    name: ['documentDate', 'lines', 'pairs'],
  });
  const { data, isError, isFetching, refetch } = usePartnerTermsQuery(
    listTermPartners({ documentDate, lines, pairs }),
  );
  // Each partner added asks for all of them again: what was known stands until the answer comes.
  const [terms, setTerms] = useState<IPartnerTerms[]>([]);
  if (data && data !== terms) setTerms(data);
  const rows = fillInDueDates({ documentDate, lines, pairs }, terms);

  /** Before a save: the days of credit the rows need. Those known, when the others cannot be read. */
  const settle = async (): Promise<IPartnerTerms[]> => {
    const partnerIds = listTermPartners(getValues());
    if (partnerIds.length === 0) return [];
    const read = await queryClient.query(partnerTermsOptions(partnerIds)).catch(() => terms);
    // The form can still be typed in meanwhile, which may ask for others.
    const isUpToDate = listTermPartners(getValues()).join() === partnerIds.join();
    return isUpToDate ? read : settle();
  };

  return {
    lines: rows.lines,
    pairs: rows.pairs,
    /** The due dates that wait for the answer stay blank: to be typed, or asked for again. */
    isFailed: isError && !isFetching,
    askAgain: (): void => {
      void refetch();
    },
    settle,
  };
};

export type TDueDatesApi = ReturnType<typeof useDueDates>;
