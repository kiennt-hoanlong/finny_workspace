import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { NumberingRuleScreen } from '@/features/numbering-rule';

import { AccountingRefusal } from './accounting-refusal';
import styles from './admin-page.module.css';

/** Placeholder rows while the rules load. */
const LOADING_ROWS = 5;

/** "Danh mục › Đánh số chứng từ" (FIN-02 UC 4.17), for View of FIN-02 at the working company. */
export const NumberingRulesPage = () => {
  const { t } = useTranslation('numberingRule');

  return (
    <section className={styles.page}>
      <PageTitle title={t('page.title')} />
      <PermissionGate
        action={EPermissionAction.View}
        fallback={<AccountingRefusal />}
        module={EAuditModule.Fin02}
      >
        <NumberingRuleScreen
          loading={<ListSkeleton rows={LOADING_ROWS} />}
          renderError={({ onRetry, requestId }) => (
            <ErrorState onRetry={onRetry} requestId={requestId} />
          )}
        />
      </PermissionGate>
    </section>
  );
};
