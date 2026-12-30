import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { CanWrite } from '@/features/access';
import { useSessionQuery } from '@/features/auth';
import { formatMonth } from '@/features/journal';
import { Button, cn } from '@mindra-ui';

import { EntryImportBreadcrumb } from './entry-import-breadcrumb';
import styles from './entry-imports-header.module.css';

import type { IAccountingCatchUpRange } from '@finny/shared';

interface IEntryImportsHeaderProps {
  /** The months the company catches up on; `null` for a company that has none. */
  catchUp: IAccountingCatchUpRange | null;
  /** "Nhập bút toán". */
  onImport: () => void;
}

/**
 * The top of "Bút toán nhập bù" (design 4.17 bước 1): the breadcrumb, the title with "Nhập bút
 * toán" at the end of its row, and the months the company catches up on. The button is for "Tạo"
 * of FIN-13 at a company in use, and only where there is a month to take in.
 */
export const EntryImportsHeader = ({ catchUp, onImport }: IEntryImportsHeaderProps) => {
  const { t } = useTranslation('entryImport');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const subtitle = catchUp
    ? t('list.subtitle', {
        company,
        from: formatMonth(catchUp.from),
        to: formatMonth(catchUp.to),
      })
    : t('list.subtitleNoRange', { company });

  return (
    <>
      <EntryImportBreadcrumb current={t('list.title')} />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('list.title')}</h1>
        {catchUp ? (
          <CanWrite action={EPermissionAction.Create} module={EAuditModule.Fin13}>
            <Button className={styles.import} onClick={onImport}>
              {t('list.import')}
            </Button>
          </CanWrite>
        ) : null}
      </header>
      <p className={cn(styles.subtitle, 'mindra-text-sm-regular')}>{subtitle}</p>
    </>
  );
};
