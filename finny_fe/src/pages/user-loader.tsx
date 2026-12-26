import { EApiErrorCode } from '@finny/shared';
import { useParams } from 'react-router';

import { NotFoundState } from '@/components/common';
import { RefusedScreen } from '@/features/access';
import { useUserQuery } from '@/features/user';
import { hasErrorCode } from '@/lib';
import { Skeleton } from '@mindra-ui';

import styles from './user-page.module.css';

import type { IUserDetail } from '@finny/shared';
import type { ReactNode } from 'react';

interface IUserLoaderProps {
  /** The page, once the account named by the `:id` of the route is here. */
  children: (user: IUserDetail) => ReactNode;
}

/**
 * Loads the account of a `system/users/:id` route for the pages under it. The backend decides
 * who may see it: a CEO without View on FIN-01 still opens an administrator's account, to lock
 * it in an emergency (FIN-01 QT-10a). It logs a refusal itself.
 */
export const UserLoader = ({ children }: IUserLoaderProps) => {
  const { id = '' } = useParams();
  const { data: user, error, isPending } = useUserQuery(id);

  if (isPending) return <Skeleton aria-busy="true" className={styles.skeleton} />;
  // BAD_REQUEST: the id in the URL is not a UUID, so no such account can exist.
  if (hasErrorCode(error, EApiErrorCode.NotFound, EApiErrorCode.BadRequest)) {
    return <NotFoundState />;
  }
  if (hasErrorCode(error, EApiErrorCode.PermissionDenied, EApiErrorCode.Forbidden)) {
    return <RefusedScreen />;
  }
  // A failed background refetch keeps showing the account already on screen.
  if (!user) throw error;

  return children(user);
};
