import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { NoPermissionNotice } from '@/features/access';
import { HomeTileGrid, sortHomeTiles, useRoleHomeTiles, useWorkingRoles } from '@/features/home';
import { useAccountingHomeTiles } from '@/features/journal';
import { LarkLinkReminder } from '@/features/lark-link';
import { LarkPauseWarning } from '@/features/notice';
import { usePendingApprovalTile } from '@/features/pending-approval';
import { isApiError } from '@/lib';

import styles from './pages.module.css';

/** Placeholder rows while the roles of the user load. */
const LOADING_ROWS = 2;

/** One for each tile with a figure of the books. */
const ACCOUNTING_LOADING_ROWS = 2;

const getRequestId = (error: Error): string | undefined =>
  isApiError(error) ? error.requestId : undefined;

/** The landing page (FIN-01 UC 4.1 bước 6): the ways in for the roles held at the working company. */
export const HomePage = () => {
  const { t } = useTranslation('common');
  const { data: roles, error, refetch } = useWorkingRoles();
  const roleTiles = useRoleHomeTiles(roles ?? []);
  const accounting = useAccountingHomeTiles(roles ?? []);
  const approvalTile = usePendingApprovalTile();

  const handleRetry = (): void => {
    void refetch();
  };

  /** In the place of the accounting tiles while their figures load, or once they failed. */
  const renderAccountingState = () => {
    if (accounting.isLoading) return <ListSkeleton rows={ACCOUNTING_LOADING_ROWS} />;
    if (!accounting.error) return null;
    return (
      <ErrorState
        error={accounting.error}
        onRetry={accounting.retry}
        requestId={getRequestId(accounting.error)}
      />
    );
  };

  const renderTiles = () => {
    if (roles) {
      return (
        <>
          {renderAccountingState()}
          <HomeTileGrid tiles={sortHomeTiles([...roleTiles, ...accounting.tiles, approvalTile])} />
        </>
      );
    }
    if (!error) return <ListSkeleton rows={LOADING_ROWS} />;
    return <ErrorState error={error} onRetry={handleRetry} requestId={getRequestId(error)} />;
  };

  return (
    <section className={styles.section}>
      <PageTitle />
      <NoPermissionNotice />
      <LarkPauseWarning />
      <LarkLinkReminder />
      <h1 className={styles.hero}>{t('home.title')}</h1>
      <p>{t('home.description')}</p>
      {renderTiles()}
    </section>
  );
};
