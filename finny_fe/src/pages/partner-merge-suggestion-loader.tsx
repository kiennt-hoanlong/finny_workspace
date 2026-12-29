import { EApiErrorCode } from '@finny/shared';
import { useParams } from 'react-router';

import { ForbiddenState, NotFoundState } from '@/components/common';
import { usePartnerMergeSuggestionQuery } from '@/features/partner';
import { hasErrorCode } from '@/lib';
import { Skeleton } from '@mindra-ui';

import styles from './partner-page.module.css';

import type { IPartnerMergeSuggestion } from '@finny/shared';
import type { ReactNode } from 'react';

interface IPartnerMergeSuggestionLoaderProps {
  /**
   * The page, once the suggestion named by the `:suggestionId` of the route is here. `readAt` is
   * when it was last read.
   */
  children: (suggestion: IPartnerMergeSuggestion, readAt: number) => ReactNode;
}

/** Loads the suggestion of a `catalogs/partners/merge-suggestions/:suggestionId` route. */
export const PartnerMergeSuggestionLoader = ({ children }: IPartnerMergeSuggestionLoaderProps) => {
  const { suggestionId = '' } = useParams();
  const {
    data: suggestion,
    dataUpdatedAt,
    error,
    isPending,
  } = usePartnerMergeSuggestionQuery(suggestionId);

  if (isPending) return <Skeleton aria-busy="true" className={styles.skeleton} />;
  // BAD_REQUEST: the id in the URL is not a UUID, so no such suggestion can exist.
  if (hasErrorCode(error, EApiErrorCode.NotFound, EApiErrorCode.BadRequest)) {
    return <NotFoundState />;
  }
  if (hasErrorCode(error, EApiErrorCode.Forbidden, EApiErrorCode.PermissionDenied)) {
    return <ForbiddenState />;
  }
  // A failed background refetch keeps showing the suggestion already on screen.
  if (!suggestion) throw error;

  return children(suggestion, dataUpdatedAt);
};
