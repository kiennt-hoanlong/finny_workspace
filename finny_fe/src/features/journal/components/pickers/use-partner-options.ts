import { useState } from 'react';

import { EPartnerStatus } from '@finny/shared';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import {
  formatPartnerSearchMatch,
  partnerDetailOptions,
  usePartnersQuery,
} from '@/features/partner';
import { useDebouncedValue } from '@/lib';

import type { ICodedRef, IPartnerListItem } from '@finny/shared';

import type { ILookupOption, TLookupFilter } from '@mindra-ui';

/** Rows the list offers at most, by code: a longer search narrows them down. */
const PARTNER_PICKER_LIMIT = 20;
/** The search waits for a pause in the typing. */
const PARTNER_SEARCH_DEBOUNCE_MS = 300;

interface IPartnerOptionsInput {
  /** Id of the partner chosen, or `null`. */
  value: string | null;
  /** That partner, when the caller already has it. */
  selected: ICodedRef | null;
  isActiveOnly: boolean;
  /** Only merged partners, each as itself. Off: they are left out, the partner kept is offered. */
  isMergedOnly: boolean;
}

export interface IPartnerOptions {
  options: ILookupOption[];
  /** The server matched the rows on more than their code and name: none of them is hidden. */
  isListed: TLookupFilter;
  isLoading: boolean;
  /** The partner chosen is still being read by its id. */
  isValueLoading: boolean;
  /** What is typed matches no partner, or the search failed. */
  isWithoutMatch: boolean;
  /** What is typed, once the server has answered that no partner matches it. */
  unmatched: string | null;
  error: Error | null;
  /** What is typed in the field; `''` once its list closes. */
  setText: (text: string) => void;
  /** The row of the list with this id, remembered as the choice. */
  take: (id: string | null) => IPartnerListItem | undefined;
}

const toOption = ({ id, code, name }: ICodedRef, notes: readonly string[]): ILookupOption => ({
  value: id,
  code,
  // The menu keeps the line breaks: each note goes on a line of its own under the name.
  name: [name, ...notes].join('\n'),
});

/**
 * The partners a lookup offers: the server searches the directory once typing pauses (FIN-03
 * UC 4.1 step 3), merged partners left out. A partner found by something its row does not show says
 * by what, "KH-03 đã gộp vào đối tác này", as the directory does. The partner chosen stays an
 * option whatever is searched, since the field shows its code and name: it is the row taken here,
 * else what the caller passed, else read by its id (a filter that only keeps the id in the
 * address).
 */
export const usePartnerOptions = ({
  value,
  selected,
  isActiveOnly,
  isMergedOnly,
}: IPartnerOptionsInput): IPartnerOptions => {
  const { t } = useTranslation('partner');
  const [text, setText] = useState('');
  // The row the user took, as it was then: the list moves on with each search.
  const [taken, setTaken] = useState<ICodedRef | null>(null);
  const query = text.trim();
  const debounced = useDebouncedValue(query, PARTNER_SEARCH_DEBOUNCE_MS);
  const search = usePartnersQuery({
    q: debounced || undefined,
    isMerged: isMergedOnly,
    status: isActiveOnly ? EPartnerStatus.Active : undefined,
    limit: PARTNER_PICKER_LIMIT,
  });
  const results = search.data?.items ?? [];
  const hasNoResult = query !== '' && results.length === 0;
  // Rows of an earlier search do not answer what is typed now. Nor does "nothing matches" while the
  // directory is asked again: the partner may have been added since.
  const isLoading =
    search.isPending ||
    search.isPlaceholderData ||
    query !== debounced ||
    (hasNoResult && search.isFetching);

  const candidates: (ICodedRef | null)[] = [taken, selected, ...results];
  const known = candidates.find((partner) => partner?.id === value) ?? null;
  const read = useQuery({
    ...partnerDetailOptions(value ?? ''),
    enabled: value !== null && known === null,
  });
  const chosen = value === null ? null : (known ?? read.data ?? null);

  const resultIds = new Set(results.map((partner) => partner.id));
  const listed: ICodedRef[] =
    chosen === null || resultIds.has(chosen.id) ? results : [...results, chosen];
  // While loading the partner chosen is the only option: Enter cannot take a row hidden behind
  // "Đang tải…".
  const offered = isLoading ? listed.filter((partner) => partner.id === value) : listed;

  // Only of the search in the field: once it closes, the field shows the name of the option alone.
  const matches = new Map(
    query === '' ? [] : results.map((partner) => [partner.id, partner.searchMatches]),
  );

  return {
    options: offered.map((partner) =>
      toOption(
        partner,
        (matches.get(partner.id) ?? []).map((match) => formatPartnerSearchMatch(match, t)),
      ),
    ),
    isListed: (option) => !isLoading && resultIds.has(option.value),
    isLoading,
    isValueLoading: read.isLoading,
    isWithoutMatch: search.isError || hasNoResult,
    unmatched: hasNoResult && !isLoading && !search.isError ? query : null,
    error: search.error,
    setText,
    take: (id) => {
      const partner = results.find((item) => item.id === id);
      if (partner) setTaken(partner);
      return partner;
    },
  };
};
