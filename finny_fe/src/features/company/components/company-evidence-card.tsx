import { useTranslation } from 'react-i18next';

import { formatVnDate } from '@/lib';
import { Badge, DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { CompanySection } from './company-section';
import styles from './company.module.css';

import type { IDualRoleEvidence } from '@finny/shared';

/**
 * Card "Tệp căn cứ" of the company page (Figma 739:96211; FIN-01 QT-36c): every file, newest
 * first, the one in use marked. No file is ever removed, so no row has a button to do it. The
 * menu of "Mở" has no design yet (plan B4), so the column is left out.
 */
export const CompanyEvidenceCard = ({ evidences }: { evidences: IDualRoleEvidence[] }) => {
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
              </GridRow>
            ))}
          </GridBody>
        </DataGrid>
      </div>
    </CompanySection>
  );
};
