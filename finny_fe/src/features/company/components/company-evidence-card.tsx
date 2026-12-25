import { useTranslation } from 'react-i18next';

import { formatVnDate } from '@/lib';
import {
  Badge,
  cn,
  DataGrid,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { CompanySection } from './company-section';
import styles from './company.module.css';
import { EvidenceOpenMenu } from './evidence-open-menu';

import type { ICompanyDetail } from '@finny/shared';

/** A company without a file (Bảng 3.8): labelled "Thiếu tệp" when it is marked (QT-36c a). */
const NoEvidence = ({ company }: { company: ICompanyDetail }) => {
  const { t } = useTranslation('company');
  return (
    <div className={cn(styles.noEvidence, 'mindra-text-sm-regular')}>
      <span>{t('evidence.empty')}</span>
      {company.isDualRoleAllowed ? <Badge variant="warning">{t('evidence.missing')}</Badge> : null}
      {company.actions.canUploadEvidence ? <span>{t('evidence.emptyHint')}</span> : null}
    </div>
  );
};

/**
 * Card "Tệp căn cứ" of the company page (Figma 822:12494; FIN-01 QT-36c): every file, newest
 * first, the one in use marked, each opened with "Mở". No file is ever removed, so no row has a
 * button to do it.
 */
export const CompanyEvidenceCard = ({ company }: { company: ICompanyDetail }) => {
  const { t } = useTranslation('company');

  if (company.evidences.length === 0) {
    return (
      <CompanySection title={t('evidence.title')}>
        <NoEvidence company={company} />
      </CompanySection>
    );
  }

  return (
    <CompanySection note={t('evidence.note')} title={t('evidence.title')}>
      <div className={styles.tableScroll}>
        <DataGrid>
          <GridHead>
            <GridRow>
              <GridHeaderCell>{t('evidence.column.fileName')}</GridHeaderCell>
              <GridHeaderCell>{t('evidence.column.uploadedAt')}</GridHeaderCell>
              <GridHeaderCell>{t('evidence.column.uploadedBy')}</GridHeaderCell>
              <GridHeaderCell>{t('evidence.column.inUse')}</GridHeaderCell>
              <GridHeaderCell aria-label={t('evidence.column.actions')} />
            </GridRow>
          </GridHead>
          <GridBody>
            {company.evidences.map((evidence) => (
              <GridRow key={evidence.id}>
                <GridCell>{evidence.fileName}</GridCell>
                <GridCell>{formatVnDate(new Date(evidence.uploadedAt))}</GridCell>
                <GridCell>{evidence.uploadedByName}</GridCell>
                <GridCell type="status">
                  {evidence.isCurrent ? (
                    <Badge variant="success">{t('evidence.inUse')}</Badge>
                  ) : null}
                </GridCell>
                <GridCell>
                  <EvidenceOpenMenu companyId={company.id} evidence={evidence} />
                </GridCell>
              </GridRow>
            ))}
          </GridBody>
        </DataGrid>
      </div>
    </CompanySection>
  );
};
