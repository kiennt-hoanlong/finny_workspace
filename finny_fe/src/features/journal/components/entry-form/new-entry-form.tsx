import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { isApiError } from '@/lib';
import { cn } from '@mindra-ui';

import { ACCOUNTING_PATH } from '../../config';
import { getNewEntryFormValues } from '../../form-schemas';
import { useAccountingLookupsQuery } from '../../hooks';
import { EntryForm } from './entry-form';
import styles from './entry-form.module.css';

import type { ReactNode } from 'react';

/** The code of "Phiếu kế toán", the document type a new entry opens with (Bảng 4.2a row 4). */
const DEFAULT_DOCUMENT_TYPE_CODE = 'PKT';

/** The crumbs and the title of the form (Figma 736:290155): "Kế toán › Bút toán". */
export const EntryFormHeader = ({ title }: { title: string }) => {
  const { t } = useTranslation('journal');
  return (
    <header className={styles.header}>
      <nav
        aria-label={t('entryForm.breadcrumb')}
        className={cn(styles.breadcrumb, 'mindra-text-sm-regular')}
      >
        <Link className={cn(styles.crumb, styles.back)} to={ACCOUNTING_PATH}>
          {t('overview.title')}
        </Link>
        <span aria-current="page" className={styles.crumb}>
          {t('entryForm.crumb')}
        </span>
      </nav>
      <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{title}</h1>
    </header>
  );
};

interface INewEntryFormProps {
  /** Shown while the catalogues of the form load. */
  loading: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

/**
 * The form of a new entry (UC 4.2 bước 2), once the lists its boxes choose from are read: dated
 * today, "Phiếu kế toán", in dong, two empty rows.
 */
export const NewEntryForm = ({ loading, renderError }: INewEntryFormProps) => {
  const lookups = useAccountingLookupsQuery();

  if (lookups.isPending) return loading;
  if (lookups.isError) {
    const requestId = isApiError(lookups.error) ? lookups.error.requestId : undefined;
    const handleRetry = (): void => {
      void lookups.refetch();
    };
    return renderError({ onRetry: handleRetry, requestId });
  }
  const defaultType = lookups.data.documentTypes.find(
    ({ code }) => code === DEFAULT_DOCUMENT_TYPE_CODE,
  );
  return (
    <EntryForm
      defaultValues={{ ...getNewEntryFormValues(), documentTypeId: defaultType?.id ?? '' }}
      lookups={lookups.data}
    />
  );
};
