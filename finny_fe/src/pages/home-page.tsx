import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { NoPermissionNotice } from '@/features/access';
import { HomeTileGrid, sortHomeTiles, useRoleHomeTiles, useWorkingRoles } from '@/features/home';
import { usePendingApprovalTile } from '@/features/pending-approval';
import { isApiError } from '@/lib';

import styles from './pages.module.css';

/** Placeholder rows while the roles of the user load. */
const LOADING_ROWS = 2;

/** The landing page (FIN-01 UC 4.1 bước 6): the ways in for the roles held at the working company. */
export const HomePage = () => {
  const { t } = useTranslation('common');
  const { data: roles, error, refetch } = useWorkingRoles();
  const roleTiles = useRoleHomeTiles(roles ?? []);
  const approvalTile = usePendingApprovalTile();

  const handleRetry = (): void => {
    void refetch();
  };

  const renderTiles = () => {
    if (roles) return <HomeTileGrid tiles={sortHomeTiles([...roleTiles, approvalTile])} />;
    if (!error) return <ListSkeleton rows={LOADING_ROWS} />;
    const requestId = isApiError(error) ? error.requestId : undefined;
    return <ErrorState error={error} onRetry={handleRetry} requestId={requestId} />;
  };

  return (
    <section className={styles.section}>
      <PageTitle />
      <NoPermissionNotice />
      <h1 className={styles.hero}>{t('home.title')}</h1>
      <p>{t('home.description')}</p>
      {renderTiles()}
    </section>
  );
};
