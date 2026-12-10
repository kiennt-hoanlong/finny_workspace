import { EApiErrorCode } from '@finny/shared';
import { useParams } from 'react-router';

import { ForbiddenState, NotFoundState } from '@/components/common';
import { usePartnerQuery } from '@/features/partner';
import { hasErrorCode } from '@/lib';
import { Skeleton } from '@mindra-ui';

import styles from './partner-page.module.css';

import type { IPartner } from '@finny/shared';
import type { ReactNode } from 'react';

interface IPartnerLoaderProps {
  /** The page, once the partner named by the `:id` of the route is here. */
  children: (partner: IPartner) => ReactNode;
}

/** Loads the partner of a `catalogs/partners/:id` route for the pages under it. */
export const PartnerLoader = ({ children }: IPartnerLoaderProps) => {
  const { id = '' } = useParams();
  const { data: partner, error, isPending } = usePartnerQuery(id);

  if (isPending) return <Skeleton aria-busy="true" className={styles.skeleton} />;
  // BAD_REQUEST: the id in the URL is not a UUID, so no such partner can exist.
  if (hasErrorCode(error, EApiErrorCode.NotFound, EApiErrorCode.BadRequest)) {
    return <NotFoundState />;
  }
  // No View on FIN-03 at the working company (QT-19 a): the backend has the last word.
  if (hasErrorCode(error, EApiErrorCode.PermissionDenied, EApiErrorCode.Forbidden)) {
    return <ForbiddenState />;
  }
  // A failed background refetch keeps showing the partner already on screen.
  if (!partner) throw error;

  return children(partner);
};
