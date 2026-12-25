import { useState } from 'react';

import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Button, cn, Tabs, TabsContent, TabsList, TabsTrigger } from '@mindra-ui';

import { COMPANIES_PATH } from '../config';
import { formatCompanyRef } from '../format';
import { CompanyEvidenceCard } from './company-evidence-card';
import { CompanyHistory } from './company-history';
import { CompanyInfoCard } from './company-info-card';
import { CompanyNotices } from './company-notices';
import { CompanyStatusBadge } from './company-status-badge';
import styles from './company.module.css';
import { DeactivateCompanyDialog } from './deactivate-company-dialog';
import { EditCompanyDialog } from './edit-company-dialog';
import { ReactivateCompanyDialog } from './reactivate-company-dialog';
import { UploadEvidenceDialog } from './upload-evidence-dialog';

import type { ICompanyDetail } from '@finny/shared';

const INFO_TAB = 'info';
const HISTORY_TAB = 'history';

type TOpenDialog = 'edit' | 'evidence' | 'deactivate' | 'reactivate' | null;

/**
 * The company page (FIN-01 UC 4.6; Figma 822:12494, 823:12350). A button shows exactly when the
 * backend says the viewer may use it now (`company.actions`).
 */
export const CompanyDetail = ({ company }: { company: ICompanyDetail }) => {
  const { t } = useTranslation('company');
  const [openDialog, setOpenDialog] = useState<TOpenDialog>(null);
  const [tab, setTab] = useState(INFO_TAB);
  const { canEdit, canUploadEvidence, canDeactivate, canReactivate } = company.actions;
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
          {canUploadEvidence ? (
            <Button onClick={() => setOpenDialog('evidence')} variant="outline">
              {t('action.uploadEvidence')}
            </Button>
          ) : null}
          {canDeactivate ? (
            <Button onClick={() => setOpenDialog('deactivate')} variant="outline">
              {t('action.deactivate')}
            </Button>
          ) : null}
          {canReactivate ? (
            <Button onClick={() => setOpenDialog('reactivate')}>{t('action.reactivate')}</Button>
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
      <CompanyNotices company={company} />
      <Tabs className={styles.detail} defaultValue={INFO_TAB} onValueChange={setTab} value={tab}>
        <TabsList variant="line">
          <TabsTrigger value={INFO_TAB}>{t('detail.infoTab')}</TabsTrigger>
          <TabsTrigger value={HISTORY_TAB}>{t('detail.historyTab')}</TabsTrigger>
        </TabsList>
        <TabsContent className={styles.detail} value={INFO_TAB}>
          <CompanyInfoCard company={company} />
          <CompanyEvidenceCard company={company} />
        </TabsContent>
        <TabsContent value={HISTORY_TAB}>
          {/* The history is read only once its tab is opened. */}
          {tab === HISTORY_TAB ? <CompanyHistory company={company} /> : null}
        </TabsContent>
      </Tabs>
      <EditCompanyDialog company={company} isOpen={openDialog === 'edit'} onClose={close} />
      <UploadEvidenceDialog company={company} isOpen={openDialog === 'evidence'} onClose={close} />
      <DeactivateCompanyDialog
        company={company}
        isOpen={openDialog === 'deactivate'}
        onClose={close}
      />
      <ReactivateCompanyDialog
        company={company}
        isOpen={openDialog === 'reactivate'}
        onClose={close}
      />
    </div>
  );
};
