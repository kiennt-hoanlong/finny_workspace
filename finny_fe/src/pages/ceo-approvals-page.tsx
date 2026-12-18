import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { AdminTabs } from '@/features/access';
import { ApprovalBreadcrumb, ApprovalScreen } from '@/features/approval';

import styles from './admin-page.module.css';

/** Placeholder rows while the requests load. */
const LOADING_ROWS = 4;

/**
 * "Quản trị › Xác nhận của Tổng giám đốc" (FIN-21 UC 4.9). It needs no cell of the matrix: the
 * backend lists to each viewer the requests they decide or sent, and nothing to anyone else.
 */
export const CeoApprovalsPage = () => {
  const { t } = useTranslation('approval');

  return (
    <section className={styles.page}>
      <PageTitle title={t('page.title')} />
      <ApprovalScreen
        loading={<ListSkeleton rows={LOADING_ROWS} />}
        header={
          <>
            <ApprovalBreadcrumb />
            <AdminTabs />
          </>
        }
        renderError={({ onRetry, requestId }) => (
          <ErrorState onRetry={onRetry} requestId={requestId} />
        )}
      />
    </section>
  );
};
