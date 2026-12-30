import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { ForbiddenState, ListSkeleton, NotFoundState, PageTitle } from '@/components/common';
import { PARTNERS_PATH, usePartnerQuery } from '@/features/partner';
import { hasErrorCode } from '@/lib';

import type { IPartner } from '@finny/shared';
import type { ReactNode } from 'react';

/** Placeholders while the partner loads. */
const LOADING_ROWS = 4;

interface IPartnerLoaderProps {
  /** The page, once the partner named by the `:id` of the route is here. */
  children: (partner: IPartner) => ReactNode;
}

/**
 * MSG-CHUNG-11 (UC 4.3 1e), as from an old link: a partner deleted since is named by the code it
 * had. An id nobody ever had, or one that is no id at all, has no code to name.
 */
const PartnerNotFound = ({ code }: { code?: string }) => {
  const { t } = useTranslation('partner');

  return (
    <>
      <PageTitle />
      <NotFoundState
        back={{ label: t('detail.backToList'), to: PARTNERS_PATH }}
        title={code ? t('detail.notFound', { code }) : t('detail.notFoundUnnamed')}
      />
    </>
  );
};

/** Loads the partner of a `catalogs/partners/:id` route for the pages under it. */
export const PartnerLoader = ({ children }: IPartnerLoaderProps) => {
  const { id = '' } = useParams();
  const { data: partner, error, isPending } = usePartnerQuery(id);

  // Offline, it says that the connection was lost.
  if (isPending) {
    return (
      <>
        <PageTitle />
        <ListSkeleton rows={LOADING_ROWS} />
      </>
    );
  }
  // BAD_REQUEST: the id in the URL is not a UUID, so no such partner can exist.
  if (hasErrorCode(error, EApiErrorCode.NotFound, EApiErrorCode.BadRequest)) {
    return <PartnerNotFound code={error.mentions[0]} />;
  }
  // No View on FIN-03 at the working company (QT-19 a): the backend has the last word.
  if (hasErrorCode(error, EApiErrorCode.PermissionDenied, EApiErrorCode.Forbidden)) {
    return <ForbiddenState />;
  }
  // A failed background refetch keeps showing the partner already on screen.
  if (!partner) throw error;

  return children(partner);
};
