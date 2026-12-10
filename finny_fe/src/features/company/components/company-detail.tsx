import { useState } from 'react';

import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Button, cn, Tabs, TabsContent, TabsList, TabsTrigger } from '@mindra-ui';

import { COMPANIES_PATH } from '../config';
import { formatCompanyRef } from '../format';
import { CompanyEvidenceCard } from './company-evidence-card';
import { CompanyInfoCard } from './company-info-card';
import { CompanyStatusBadge } from './company-status-badge';
import styles from './company.module.css';
import { DeactivateCompanyDialog } from './deactivate-company-dialog';
import { EditCompanyDialog } from './edit-company-dialog';

import type { ICompanyDetail } from '@finny/shared';

const INFO_TAB = 'info';

type TOpenDialog = 'edit' | 'deactivate' | null;

/**
 * The company page (FIN-01 UC 4.6; Figma 739:96211). A button shows exactly when the backend
 * says the viewer may use it now (`company.actions`). "Tải tệp căn cứ" has no dialog yet (plan
 * B3) and "Hoạt động lại" no design: neither is shown. The tab "Lịch sử thay đổi" waits on the
 * design of its content (plan B5), so the bar holds "Thông tin chung" only.
 */
export const CompanyDetail = ({ company }: { company: ICompanyDetail }) => {
  const { t } = useTranslation('company');
  const [openDialog, setOpenDialog] = useState<TOpenDialog>(null);
  const { canEdit, canDeactivate } = company.actions;
  const close = (): void => setOpenDialog(null);

  return (
    <div className={styles.detail}>
      <header className={styles.detailHeader}>
        <h1 className={cn(styles.detailTitle, 'mindra-text-xl-semibold')}>
          {formatCompanyRef(company)}
        </h1>
        <CompanyStatusBadge status={company.status} />
        <div className={styles.detailActions}>
          {canEdit ? (
            <Button onClick={() => setOpenDialog('edit')} variant="outline">
              {t('action.edit')}
            </Button>
          ) : null}
          {canDeactivate ? (
            <Button onClick={() => setOpenDialog('deactivate')} variant="outline">
              {t('action.deactivate')}
            </Button>
          ) : null}
        </div>
      </header>
      <p className={cn(styles.breadcrumb, styles.subCrumb, 'mindra-text-sm-regular')}>
        <Link className={cn(styles.crumb, styles.crumbLink)} to={COMPANIES_PATH}>
          {t('list.title')}
        </Link>
        <span aria-current="page" className={styles.crumb}>
          {company.code}
        </span>
      </p>
      <Tabs className={styles.detail} defaultValue={INFO_TAB}>
        <TabsList variant="line">
          <TabsTrigger value={INFO_TAB}>{t('detail.infoTab')}</TabsTrigger>
        </TabsList>
        <TabsContent className={styles.detail} value={INFO_TAB}>
          <CompanyInfoCard company={company} />
          <CompanyEvidenceCard evidences={company.evidences} />
        </TabsContent>
      </Tabs>
      <EditCompanyDialog company={company} isOpen={openDialog === 'edit'} onClose={close} />
      <DeactivateCompanyDialog
        company={company}
        isOpen={openDialog === 'deactivate'}
        onClose={close}
      />
    </div>
  );
};
