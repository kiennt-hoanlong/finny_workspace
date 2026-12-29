import { queryOptions } from '@tanstack/react-query';

import { KEPT_AFTER_WRITE } from '@/lib';

import { getOwnLarkLink, readLarkReturn } from './api';

import type { ILarkLinkReturn } from '@finny/shared';

export const larkLinkKeys = {
  all: ['lark-link'] as const,
  own: () => [...larkLinkKeys.all, 'own'] as const,
  candidate: (state: string) => [...larkLinkKeys.all, 'candidate', state] as const,
};

/** Read afresh each time the screen opens: an administrator may have removed the link. */
export const ownLarkLinkOptions = queryOptions({
  queryKey: larkLinkKeys.own(),
  queryFn: getOwnLarkLink,
  staleTime: 0,
});

/**
 * What Lark sent back, handed to the server once: the `state` works a single time, so this is
 * never read again, whatever remounts the page.
 */
export const larkCandidateOptions = (input: ILarkLinkReturn) =>
  queryOptions({
    queryKey: larkLinkKeys.candidate(input.state),
    queryFn: async () => readLarkReturn(input),
    staleTime: Infinity,
    meta: KEPT_AFTER_WRITE,
    gcTime: Infinity,
    retry: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  });
