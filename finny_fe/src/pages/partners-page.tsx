import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { Can, CanWrite } from '@/features/access';
import {
  IMPORT_PARTNERS_PATH,
  NEW_PARTNER_PATH,
  PARTNER_MERGE_SUGGESTIONS_PATH,
  PartnerImportLabel,
  PartnerList,
  PartnerListMoreMenu,
  PartnerListToolbar,
  PartnerMergeSuggestionsLabel,
} from '@/features/partner';
import { buttonVariants, cn } from '@mindra-ui';

import styles from './partners-page.module.css';

/** Placeholder rows while the first page of partners loads. */
const LOADING_ROWS = 5;

/** FIN-03 design 4.1 "Xem danh sách và tìm đối tác" (Figma 191:780). */
export const PartnersPage = () => {
  const { t } = useTranslation('partner');

  return (
    <section className={styles.page}>
      <PageTitle title={t('list.title')} />
      <header className={styles.header}>
        {/* The catalog page (FIN-02) does not exist yet, so its crumb is text, not a link. */}
        <nav
          aria-label={t('list.breadcrumb')}
          className={cn(styles.breadcrumb, 'mindra-text-sm-regular')}
        >
          <span className={styles.crumb}>{t('list.catalog')}</span>
          <span aria-current="page" className={styles.crumb}>
            {t('list.title')}
          </span>
        </nav>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('list.title')}</h1>
        {/* The route asks only for a login, so each button checks its permission itself. */}
        <Can action={EPermissionAction.View} module={EAuditModule.Fin03}>
          <Link
            className={buttonVariants({ variant: 'outline', className: styles.merge })}
            to={PARTNER_MERGE_SUGGESTIONS_PATH}
          >
            <PartnerMergeSuggestionsLabel />
          </Link>
        </Can>
        <CanWrite action={EPermissionAction.Create} module={EAuditModule.Fin03}>
          <Link
            className={buttonVariants({ variant: 'outline', className: styles.import })}
            to={IMPORT_PARTNERS_PATH}
          >
            <PartnerImportLabel />
          </Link>
        </CanWrite>
        <div className={styles.more}>
          <PartnerListMoreMenu />
        </div>
        <Link className={buttonVariants({ className: styles.create })} to={NEW_PARTNER_PATH}>
          {t('list.create')}
        </Link>
        <p className={cn(styles.subtitle, 'mindra-text-sm-regular')}>{t('list.subtitle')}</p>
      </header>
      <PartnerListToolbar />
      <PartnerList
        loading={<ListSkeleton rows={LOADING_ROWS} />}
        renderError={({ onRetry, requestId }) => (
          <ErrorState onRetry={onRetry} requestId={requestId} />
        )}
      />
    </section>
  );
};
