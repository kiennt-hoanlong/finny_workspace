import { useQueryStates } from 'nuqs';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { isApiError } from '@/lib';
import { cn } from '@mindra-ui';

import { ACCOUNTING_PATH } from '../../config';
import { getNewEntryFormValues } from '../../form-schemas';
import { useAccountingLookupsQuery, useJournalEntryCopyQuery } from '../../hooks';
import { newEntrySearchParams, toEntryCopyQuery } from '../../search-params';
import { EntryForm } from './entry-form';
import styles from './entry-form.module.css';
import { toEntryFormValues } from './entry-source';
import { useEntrySave } from './use-entry-save';

import type { ReactNode } from 'react';

/** The code of "Phiếu kế toán", the document type a new entry opens with (Bảng 4.2a row 4). */
const DEFAULT_DOCUMENT_TYPE_CODE = 'PKT';

/**
 * The breadcrumb and title of the form (Figma 736:290155): "Kế toán › Bút toán"; `crumb` names the
 * page when it is not "Thêm bút toán".
 */
export const EntryFormHeader = ({ title, crumb }: { title: string; crumb?: string }) => {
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
          {crumb ?? t('entryForm.crumb')}
        </span>
      </nav>
      <h1 className={cn(styles.title, 'mindra-text-xl-semibold')} tabIndex={-1}>
        {title}
      </h1>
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
 * today, "Phiếu kế toán", in dong, two empty rows. Opened by "Nhân bản" or "Lập lại bút toán đúng"
 * (QT-77), it is filled from that entry instead, and nothing is created until it is saved.
 */
export const NewEntryForm = ({ loading, renderError }: INewEntryFormProps) => {
  const [params] = useQueryStates(newEntrySearchParams);
  const copyQuery = toEntryCopyQuery(params);
  const lookups = useAccountingLookupsQuery();
  const copy = useJournalEntryCopyQuery(copyQuery);
  const copyOf = copy.data
    ? { copiedFromEntryId: copy.data.copiedFromEntryId, copyKind: copy.data.copyKind }
    : undefined;
  const saving = useEntrySave({ copyOf });
  // Only a first reading: when a later one fails, what is typed stays on screen.
  const failed = [lookups, copy].find((query) => query.isLoadingError);

  if (failed) {
    const requestId = isApiError(failed.error) ? failed.error.requestId : undefined;
    const handleRetry = (): void => {
      void failed.refetch();
    };
    return renderError({ onRetry: handleRetry, requestId });
  }
  if (!lookups.data || (copyQuery && !copy.data)) return loading;
  if (copy.data) {
    return (
      <EntryForm
        defaultValues={toEntryFormValues(copy.data)}
        lookups={lookups.data}
        saving={saving}
      />
    );
  }
  const defaultType = lookups.data.documentTypes.find(
    ({ code }) => code === DEFAULT_DOCUMENT_TYPE_CODE,
  );
  return (
    <EntryForm
      defaultValues={{ ...getNewEntryFormValues(), documentTypeId: defaultType?.id ?? '' }}
      lookups={lookups.data}
      saving={saving}
    />
  );
};
