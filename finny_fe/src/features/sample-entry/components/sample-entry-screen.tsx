import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { isApiError } from '@/lib';
import { Button, Callout, Card, cn } from '@mindra-ui';

import {
  useSampleEntryListQuery,
  useSampleEntryPageParams,
  useSelectedSampleEntry,
} from '../hooks';
import {
  getSampleEntryPage,
  resolveSampleEntryPage,
  sortSampleEntries,
} from '../sample-entry-view';
import { toSampleEntryQuery } from '../search-params';
import { useSampleEntryActions } from '../use-sample-entry-actions';
import { useSampleEntryErrorText } from '../use-sample-entry-error-text';
import { SampleEntryBreadcrumb } from './sample-entry-breadcrumb';
import { SampleEntryDialogs } from './sample-entry-dialogs';
import { SampleEntryFilters } from './sample-entry-filters';
import { SampleEntryPagination } from './sample-entry-pagination';
import { SampleEntryTable } from './sample-entry-table';
import styles from './sample-entry.module.css';

import type { ISampleEntry } from '@finny/shared';
import type { ReactNode } from 'react';

interface ISampleEntryScreenProps {
  loading: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

const { Fin02 } = EAuditModule;

/** The title row, the filters, the list and its dialogs, once the list is here. */
const SampleEntryListView = ({ rows }: { rows: ISampleEntry[] }) => {
  const { t } = useTranslation('sampleEntry');
  const [params, setParams] = useSampleEntryPageParams();
  const { selectedId } = useSelectedSampleEntry();
  const sorted = sortSampleEntries(rows, params.sort, params.direction);
  const page = resolveSampleEntryPage(params.page, sorted, selectedId);
  const actions = useSampleEntryActions();
  const canCreate = useWritePermission(Fin02, EPermissionAction.Create);
  const canUpdate = useWritePermission(Fin02, EPermissionAction.Update);
  const canDelete = useWritePermission(Fin02, EPermissionAction.Delete);
  const isFiltered = Object.keys(toSampleEntryQuery(params)).length > 1;

  return (
    <div className={styles.screen}>
      <SampleEntryBreadcrumb />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('page.title')}</h1>
        <div className={styles.actions}>
          {canCreate ? (
            <Button onClick={() => actions.open({ kind: 'add' })}>{t('action.add')}</Button>
          ) : null}
        </div>
      </header>
      <SampleEntryFilters />
      <Card className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>
            {t('page.cardTitle')}
          </h2>
          <p className={cn(styles.cardHint, 'mindra-text-sm-regular')}>{t('page.cardHint')}</p>
        </div>
        {rows.length > 0 ? (
          <div className={styles.tableScroll}>
            <SampleEntryTable
              canDelete={canDelete}
              isBusy={actions.isBusy}
              onAction={actions.handleAction}
              onOpen={(entry) => actions.open({ kind: 'detail', entry })}
              rows={getSampleEntryPage(sorted, page)}
              selectedId={selectedId}
            />
          </div>
        ) : (
          <p className={cn(styles.empty, 'mindra-text-sm-regular')}>
            {isFiltered ? t('empty.filtered') : t('empty.none')}
          </p>
        )}
        <SampleEntryPagination
          page={page}
          total={rows.length}
          onPageChange={(next) => {
            void setParams({ page: next });
          }}
        />
      </Card>
      <SampleEntryDialogs
        actions={actions}
        canDelete={canDelete}
        canUpdate={canUpdate}
        rows={sorted}
      />
    </div>
  );
};

/**
 * "Danh mục › Nghiệp vụ mẫu" (FIN-02 UC 4.11). A refusal of the backend, such as the administrator
 * role, shows its sentence in the page's place.
 */
export const SampleEntryScreen = ({ loading, renderError }: ISampleEntryScreenProps) => {
  const query = useSampleEntryListQuery();
  const errorText = useSampleEntryErrorText();

  if (query.isPending) return loading;
  if (query.isError) {
    if (isApiError(query.error, 403)) {
      return <Callout title={errorText(query.error)} tone="destructive" />;
    }
    const requestId = isApiError(query.error) ? query.error.requestId : undefined;
    const handleRetry = (): void => {
      void query.refetch();
    };
    return renderError({ onRetry: handleRetry, requestId });
  }
  return <SampleEntryListView rows={query.data} />;
};
