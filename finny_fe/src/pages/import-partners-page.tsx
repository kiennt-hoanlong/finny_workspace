import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ForbiddenState, ListSkeleton, PageTitle } from '@/components/common';
import { usePermission } from '@/features/access';
import {
  PartnerBreadcrumb,
  PartnerImportTabs,
  PartnerImportTemplateButton,
} from '@/features/partner';
import { cn } from '@mindra-ui';

import styles from './import-partners-page.module.css';

/** Placeholder rows while a list of the page loads. */
const LOADING_ROWS = 3;

/**
 * FIN-03 design 4.6 "Nhập từ Excel" (Figma 383:23910), UC 4.6. The use case is for whoever may
 * create partners (QT-19 c); anyone else who opens its address is told they may not.
 */
export const ImportPartnersPage = () => {
  const { t } = useTranslation('partner');
  const canImport = usePermission(EAuditModule.Fin03, EPermissionAction.Create);

  if (!canImport) {
    return (
      <>
        <PageTitle title={t('import.title')} />
        <ForbiddenState />
      </>
    );
  }

  return (
    <section className={styles.page}>
      <PageTitle title={t('import.title')} />
      <PartnerBreadcrumb current={t('import.title')} />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('import.title')}</h1>
        <PartnerImportTemplateButton />
      </header>
      <PartnerImportTabs
        loading={<ListSkeleton rows={LOADING_ROWS} />}
        renderError={({ onRetry, requestId }) => (
          <ErrorState onRetry={onRetry} requestId={requestId} />
        )}
      />
    </section>
  );
};
