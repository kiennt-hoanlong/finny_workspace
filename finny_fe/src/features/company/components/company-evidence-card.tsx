import { useTranslation } from 'react-i18next';

import { formatVnDate } from '@/lib';
import { Badge, DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { CompanySection } from './company-section';
import styles from './company.module.css';
import { EvidenceOpenMenu } from './evidence-open-menu';

import type { IDualRoleEvidence } from '@finny/shared';

/**
 * Card "Tệp căn cứ" of the company page (Figma 822:12494; FIN-01 QT-36c): every file, newest
 * first, the one in use marked, each opened with "Mở". No file is ever removed, so no row has a
 * button to do it.
 */
export const CompanyEvidenceCard = ({
  companyId,
  evidences,
}: {
  companyId: string;
  evidences: IDualRoleEvidence[];
}) => {
  const { t } = useTranslation('company');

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
            {evidences.map((evidence) => (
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
                  <EvidenceOpenMenu companyId={companyId} evidence={evidence} />
                </GridCell>
              </GridRow>
            ))}
          </GridBody>
        </DataGrid>
      </div>
    </CompanySection>
  );
};
