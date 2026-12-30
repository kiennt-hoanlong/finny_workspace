import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { CanWrite } from '@/features/access';
import { ENTRY_IMPORTS_PATH } from '@/features/journal';
import { Button, buttonVariants, cn } from '@mindra-ui';

import { countOf, formatImportMonths } from '../format';
import styles from './entry-check-header.module.css';
import { EntryImportBreadcrumb } from './entry-import-breadcrumb';

import type { IEntryImportReview } from '@finny/shared';

interface IEntryCheckHeaderProps {
  review: IEntryImportReview;
  /** The lines of "Tài khoản trong tệp" that still wait for one. */
  openAccounts: number;
  /** The rows with one account on both sides (2h). */
  sameAccounts: number;
  /** Until the page shows what the last choice makes, and while the drafts are being made. */
  isBusy: boolean;
  isMaking: boolean;
  /** "Lập bút toán Nháp". */
  onMake: () => void;
}

/**
 * The top of the check of a file (design 4.17 bước 3): the breadcrumb, the file with "Hủy" and "Lập
 * bút toán Nháp" at the end of its row, then its months, its size and the accounts still without a
 * Finny one. Only "Tạo" of FIN-13 makes the drafts; "Hủy" keeps nothing of the file.
 */
export const EntryCheckHeader = ({
  review,
  openAccounts,
  sameAccounts,
  isBusy,
  isMaking,
  onMake,
}: IEntryCheckHeaderProps) => {
  const { t } = useTranslation('entryImport');
  const months = formatImportMonths(review);
  const parts = [
    months ? t('months', { months }) : null,
    t('check.size', {
      documents: t('documents', countOf(review.documentCount)),
      rows: t('rows', countOf(review.rowCount)),
    }),
    openAccounts > 0 ? t('check.openAccounts', countOf(openAccounts)) : null,
    sameAccounts > 0 ? t('check.sameAccounts', countOf(sameAccounts)) : null,
    openAccounts + sameAccounts === 0 ? t('check.noOpenAccount') : null,
  ];

  return (
    <>
      <EntryImportBreadcrumb current={t('check.crumb')} />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{review.fileName}</h1>
        <div className={styles.actions}>
          <Link className={buttonVariants({ variant: 'outline' })} to={ENTRY_IMPORTS_PATH}>
            {t('check.cancel')}
          </Link>
          <CanWrite action={EPermissionAction.Create} module={EAuditModule.Fin13}>
            <Button disabled={isBusy} onClick={onMake}>
              {isMaking ? t('check.making') : t('check.make')}
            </Button>
          </CanWrite>
        </div>
      </header>
      <p className={cn(styles.summary, 'mindra-text-sm-regular')}>
        {parts.filter(Boolean).join(' · ')}
      </p>
    </>
  );
};
