import { useTranslation } from 'react-i18next';

import {
  Badge,
  Button,
  cn,
  DataGrid,
  formatIsoAsVnDate,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { composeRegulationFileUrl } from '../api';
import styles from './accounting-policy.module.css';

import type { IAccountingRegulation } from '@finny/shared';

interface IRegulationTableProps {
  rows: IAccountingRegulation[];
  selectedId: string | null;
  emptyText: string;
  onOpen: (id: string) => void;
  /** `null`: the viewer lacks the cell and the button is not shown (QT-63). */
  onEdit: ((regulation: IAccountingRegulation) => void) | null;
  onDelete: ((regulation: IAccountingRegulation) => void) | null;
}

/** Quy chế bước 1 (Figma 752:27957): number, issue date, start, topic, file, actions. */
export const RegulationTable = ({
  rows,
  selectedId,
  emptyText,
  onOpen,
  onEdit,
  onDelete,
}: IRegulationTableProps) => {
  const { t } = useTranslation('accountingPolicy');

  if (rows.length === 0) {
    return (
      <p className={cn(styles.muted, styles.cardHead, 'mindra-text-sm-regular')}>{emptyText}</p>
    );
  }

  return (
    <DataGrid className={styles.tableScroll}>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('regulation.column.documentNo')}</GridHeaderCell>
          <GridHeaderCell>{t('regulation.column.issuedOn')}</GridHeaderCell>
          <GridHeaderCell>{t('regulation.column.appliesFrom')}</GridHeaderCell>
          <GridHeaderCell>{t('regulation.column.topic')}</GridHeaderCell>
          <GridHeaderCell>{t('regulation.column.file')}</GridHeaderCell>
          <GridHeaderCell />
        </GridRow>
      </GridHead>
      <GridBody>
        {rows.map((row) => (
          <GridRow key={row.id} isSelected={row.id === selectedId}>
            <GridCell>
              <Button onClick={() => onOpen(row.id)} size="sm" variant="link">
                {row.documentNo}
              </Button>
            </GridCell>
            <GridCell>{formatIsoAsVnDate(row.issuedOn)}</GridCell>
            <GridCell>{formatIsoAsVnDate(row.appliesFrom)}</GridCell>
            <GridCell>{t(`topic.${row.topic}`)}</GridCell>
            <GridCell>
              {row.signedFile ? (
                <a download href={composeRegulationFileUrl(row.id, row.signedFile.id)}>
                  {row.signedFile.fileName}
                </a>
              ) : (
                <Badge variant="warning">{t('regulation.missingFile')}</Badge>
              )}
            </GridCell>
            <GridCell>
              <div className={styles.actions}>
                {onEdit ? (
                  <Button onClick={() => onEdit(row)} size="sm" variant="ghost">
                    {t('action.edit')}
                  </Button>
                ) : null}
                {onDelete ? (
                  <Button onClick={() => onDelete(row)} size="sm" variant="ghost">
                    {t('action.delete')}
                  </Button>
                ) : null}
              </div>
            </GridCell>
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
