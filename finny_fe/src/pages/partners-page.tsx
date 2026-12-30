import { useState } from 'react';

import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { APP_PATHS } from '@/constants';
import { Can, CanWrite } from '@/features/access';
import {
  IMPORT_PARTNERS_PATH,
  NEW_PARTNER_PATH,
  PARTNER_MERGE_SUGGESTIONS_PATH,
  PartnerExportButton,
  PartnerGroupDialog,
  PartnerImportLabel,
  PartnerList,
  PartnerListMoreMenu,
  PartnerListToolbar,
  PartnerMergeSuggestionsLabel,
  usePartnerExport,
} from '@/features/partner';
import { Button, buttonVariants, Callout, cn } from '@mindra-ui';

import styles from './partners-page.module.css';

/** Placeholder rows while the first page of partners loads. */
const LOADING_ROWS = 5;

/** FIN-03 design 4.1 "Xem danh sách và tìm đối tác" (Figma 191:780). */
export const PartnersPage = () => {
  const { t } = useTranslation('partner');
  // One export for the title row's button and the item of the "…" menu, and one place for its error.
  const partnerExport = usePartnerExport();
  const [isGroupsOpen, setIsGroupsOpen] = useState(false);

  const handleOpenGroups = (): void => setIsGroupsOpen(true);

  return (
    <section className={styles.page}>
      <PageTitle title={t('list.title')} />
      <header className={styles.header}>
        <nav
          aria-label={t('list.breadcrumb')}
          className={cn(styles.breadcrumb, 'mindra-text-sm-regular')}
        >
          <Link className={cn(styles.crumb, styles.crumbLink)} to={APP_PATHS.catalogs}>
            {t('list.catalog')}
          </Link>
          <span aria-current="page" className={styles.crumb}>
            {t('list.title')}
          </span>
        </nav>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('list.title')}</h1>
        <Can action={EPermissionAction.View} module={EAuditModule.Fin03}>
          <Link
            className={buttonVariants({ variant: 'outline', className: styles.merge })}
            to={PARTNER_MERGE_SUGGESTIONS_PATH}
          >
            <PartnerMergeSuggestionsLabel />
          </Link>
        </Can>
        <CanWrite action={EPermissionAction.Update} module={EAuditModule.Fin03}>
          <Button className={styles.groups} onClick={handleOpenGroups} variant="outline">
            {t('group.title')}
          </Button>
        </CanWrite>
        <CanWrite action={EPermissionAction.Export} module={EAuditModule.Fin03}>
          <PartnerExportButton className={styles.export} partnerExport={partnerExport} />
        </CanWrite>
        <CanWrite action={EPermissionAction.Create} module={EAuditModule.Fin03}>
          <Link
            className={buttonVariants({ variant: 'outline', className: styles.import })}
            to={IMPORT_PARTNERS_PATH}
          >
            <PartnerImportLabel />
          </Link>
        </CanWrite>
        <div className={styles.more}>
          <PartnerListMoreMenu onOpenGroups={handleOpenGroups} partnerExport={partnerExport} />
        </div>
        <CanWrite action={EPermissionAction.Create} module={EAuditModule.Fin03}>
          <Link className={buttonVariants({ className: styles.create })} to={NEW_PARTNER_PATH}>
            {t('list.create')}
          </Link>
        </CanWrite>
        <p className={cn(styles.subtitle, 'mindra-text-sm-regular')}>{t('list.subtitle')}</p>
      </header>
      {/* The waiting sign of a phone or a tablet, whose "…" menu closes once "Xuất ra Excel" is chosen. */}
      {partnerExport.isExporting ? (
        <Callout className={styles.exporting} title={t('list.exporting')} tone="info" />
      ) : null}
      {partnerExport.errorText ? (
        <Callout title={partnerExport.errorText} tone="destructive" />
      ) : null}
      <PartnerListToolbar />
      <PartnerList
        loading={<ListSkeleton rows={LOADING_ROWS} />}
        renderError={({ onRetry, requestId }) => (
          <ErrorState onRetry={onRetry} requestId={requestId} />
        )}
      />
      {isGroupsOpen ? <PartnerGroupDialog onClose={() => setIsGroupsOpen(false)} /> : null}
    </section>
  );
};
