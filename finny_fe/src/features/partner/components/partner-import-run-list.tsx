import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import { PartnerImportRunCards } from './partner-import-run-cards';
import styles from './partner-import-run-list.module.css';
import { PartnerImportRunTable } from './partner-import-run-table';
import { PartnerSectionCard } from './partner-section-card';

import type { IPartnerImport } from '@finny/shared';

import type { IPartnerImportRunActions } from './partner-import-run-table';

interface IPartnerImportRunListProps extends IPartnerImportRunActions {
  /** Newest first. */
  runs: IPartnerImport[];
  selectedId: string;
  /** The imports of the page left, kept while the next page is read: none can be picked. */
  isStale?: boolean;
}

/** "Danh sách lượt nhập" of design 4.6: a grid from a tablet up, one item per import on a phone. */
export const PartnerImportRunList = ({
  runs,
  isStale = false,
  ...props
}: IPartnerImportRunListProps) => {
  const { t } = useTranslation('partner');

  return (
    <PartnerSectionCard
      isFlush
      isStale={isStale}
      note={t('import.runs.note')}
      title={t('import.runs.title')}
    >
      {runs.length > 0 ? (
        <>
          <PartnerImportRunTable className={styles.table} runs={runs} {...props} />
          <PartnerImportRunCards
            className={styles.cards}
            onSelect={props.onSelect}
            runs={runs}
            selectedId={props.selectedId}
          />
        </>
      ) : (
        <div className={styles.empty}>
          <p className={cn(styles.emptyTitle, 'mindra-text-sm-medium')}>{t('import.runs.empty')}</p>
          <p className={cn(styles.emptyHint, 'mindra-text-xs-regular')}>
            {t('import.runs.emptyHint')}
          </p>
        </div>
      )}
    </PartnerSectionCard>
  );
};
