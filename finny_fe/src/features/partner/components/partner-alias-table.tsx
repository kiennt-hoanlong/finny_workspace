import { EPartnerAliasSource } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import {
  DataGrid,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
  IconButton,
  TrashIcon,
} from '@mindra-ui';

import styles from './partner-alias-card.module.css';

import type { IPartnerAlias } from '@finny/shared';

export interface IPartnerAliasListProps {
  aliases: IPartnerAlias[];
  /** "Xóa" of a name "Dùng đối tác này" added. Left out when the names only read. */
  onRemove?: (alias: IPartnerAlias) => void;
}

/** Whether "Xóa" goes with the name (QT-26 c). */
export const isAliasRemovable = ({ source }: IPartnerAlias): boolean =>
  source === EPartnerAliasSource.Used;

/** The other names from a tablet up (design 4.3): no last column when no name can go. */
export const PartnerAliasTable = ({ aliases, onRemove }: IPartnerAliasListProps) => {
  const { t } = useTranslation('partner');
  const hasActions = onRemove !== undefined && aliases.some(isAliasRemovable);

  return (
    <DataGrid className={styles.grid}>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('alias.column.name')}</GridHeaderCell>
          <GridHeaderCell className={styles.source}>{t('alias.column.source')}</GridHeaderCell>
          <GridHeaderCell className={styles.createdBy}>
            {t('alias.column.createdBy')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.createdAt}>
            {t('alias.column.createdAt')}
          </GridHeaderCell>
          {hasActions ? (
            <GridHeaderCell aria-label={t('alias.column.actions')} className={styles.actions} />
          ) : null}
        </GridRow>
      </GridHead>
      <GridBody>
        {aliases.map((alias) => (
          <GridRow key={alias.id}>
            <GridCell>{alias.name}</GridCell>
            <GridCell>{t(`alias.source.${alias.source}`)}</GridCell>
            <GridCell>{alias.createdBy.name}</GridCell>
            <GridCell>{formatVnDateTime(new Date(alias.createdAt))}</GridCell>
            {hasActions ? (
              <GridCell className={styles.action} type="actions">
                {isAliasRemovable(alias) ? (
                  <IconButton
                    aria-label={t('alias.removeOf', { name: alias.name })}
                    className={styles.remove}
                    onClick={() => onRemove(alias)}
                    size="sm"
                    variant="ghost"
                  >
                    <TrashIcon />
                  </IconButton>
                ) : null}
              </GridCell>
            ) : null}
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
