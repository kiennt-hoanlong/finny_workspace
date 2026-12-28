import { useState } from 'react';

import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { useWritePermission } from '@/features/access';
import { useSessionQuery } from '@/features/auth';
import { isApiError, useIsMounted, useKeptRead, useOpenDialog } from '@/lib';
import { Badge, Button, Callout, Card, cn, FileTextIcon, useToast } from '@mindra-ui';

import { composeFiscalYearPath } from '../config';
import { getRowAfterDelete, isFsFileMissing } from '../fiscal-year-view';
import {
  useFiscalYearFilter,
  useFiscalYearListQuery,
  useFiscalYearPageParams,
  useSelectedFiscalYear,
} from '../hooks';
import { useFiscalYearErrorText } from '../use-fiscal-year-error-text';
import { FiscalYearBreadcrumb } from './fiscal-year-breadcrumb';
import { FiscalYearDeleteDialog } from './fiscal-year-delete-dialog';
import { EditFiscalYearDialog, OpenFiscalYearDialog } from './fiscal-year-form-dialog';
import { FiscalYearNotices } from './fiscal-year-notices';
import { LockStatusFilter } from './fiscal-year-status-filter';
import { FiscalYearTable } from './fiscal-year-table';
import { FiscalYearWithdrawDialog } from './fiscal-year-withdraw-dialog';
import styles from './fiscal-year.module.css';

import type { IFiscalYearDetail } from '@finny/shared';
import type { ReactNode } from 'react';

import type { TFiscalYearNotice } from '../schemas';

interface IFiscalYearScreenProps {
  loading: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

type TOpenDialog =
  | { kind: 'open' }
  | { kind: 'edit'; year: IFiscalYearDetail }
  | { kind: 'delete'; year: IFiscalYearDetail }
  | { kind: 'withdraw'; year: IFiscalYearDetail };

const { Fin02 } = EAuditModule;

/** The title row, the filter, the list and its dialogs, once the list is here. */
const FiscalYearListView = ({ rows }: { rows: IFiscalYearDetail[] }) => {
  const { t } = useTranslation('fiscalYear');
  const navigate = useNavigate();
  const { showToast } = useToast();
  const company = useSessionQuery().data?.activeCompany;
  const filter = useFiscalYearFilter();
  const [params, setParams] = useFiscalYearPageParams();
  const { selectedId, select } = useSelectedFiscalYear();
  const { dialog, open, close, finish } = useOpenDialog<TOpenDialog>();
  const isMounted = useIsMounted();
  const [notices, setNotices] = useState<TFiscalYearNotice[]>([]);
  const canCreate = useWritePermission(Fin02, EPermissionAction.Create);
  const canUpdate = useWritePermission(Fin02, EPermissionAction.Update);
  const canDelete = useWritePermission(Fin02, EPermissionAction.Delete);

  const openPeriods = (year: IFiscalYearDetail, state?: { notices: TFiscalYearNotice[] }): void => {
    void navigate(composeFiscalYearPath(year.id), { state });
  };
  // 3e: an issue date saved without its file is kept, with a reminder.
  const composeReminder = (saved: IFiscalYearDetail): TFiscalYearNotice[] =>
    isFsFileMissing(saved) ? [{ text: t('notice.missingFsFile'), tone: 'warning' }] : [];
  // QT-93 a, c: the dialog closes, the toast says what was done, the row is selected. Once the page
  // was left, the toast holds the reminder too.
  const handleDone = (
    text: string,
    selectId: string | null,
    reminder: TFiscalYearNotice[] = [],
  ): void => {
    showToast(text, 'success', isMounted() ? undefined : reminder[0]?.text);
    setNotices(reminder);
    if (finish()) select(selectId);
  };
  const handleOpened = (created: IFiscalYearDetail, isLeft: boolean): void => {
    const values = { year: created.year, company: company?.name ?? '', count: created.periodCount };
    const reminder = composeReminder(created);
    // UC 4.3 bước 7: the sentence, then the periods of the new year. The toast outlives this page;
    // in the state of the address the sentence would come back with a reload or "Back".
    if (isLeft) {
      // Wherever the user is by now, they are told, and stay there. One toast: a second replaces it.
      showToast(t('notice.opened', values), 'success', reminder[0]?.text);
      return;
    }
    showToast(t('notice.opened', values));
    openPeriods(created, { notices: reminder });
  };
  const handleSaved = (saved: IFiscalYearDetail, before: IFiscalYearDetail, isSent: boolean) => {
    const text = t(isSent ? 'notice.issueDateSent' : 'notice.saved', { year: saved.year });
    handleDone(text, saved.id, before.fsIssuedOn === null && !isSent ? composeReminder(saved) : []);
  };
  const handleWithdrawn = (year: IFiscalYearDetail): void =>
    handleDone(t('notice.issueDateWithdrawn', { year: year.year }), year.id);
  const handleDeleted = (deleted: IFiscalYearDetail): void =>
    handleDone(t('notice.deleted', { year: deleted.year }), getRowAfterDelete(rows, deleted.id));
  const isFiltered = filter.status !== undefined;

  return (
    <div className={styles.screen}>
      <FiscalYearBreadcrumb />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('page.title')}</h1>
        {company ? <Badge variant="secondary">{company.name}</Badge> : null}
        <div className={styles.actions}>
          {canCreate ? (
            <Button onClick={() => open({ kind: 'open' })}>{t('action.open')}</Button>
          ) : null}
        </div>
      </header>
      <FiscalYearNotices notices={notices} />
      <div>
        <LockStatusFilter
          value={params.status}
          onChange={(status) => {
            void setParams({ status });
          }}
        />
      </div>
      <Card className={styles.tableCard}>
        <div className={styles.cardHeader}>
          <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>
            {t('page.cardTitle')}
          </h2>
        </div>
        {rows.length > 0 ? (
          <div className={styles.tableScroll}>
            <FiscalYearTable
              canDelete={canDelete}
              canUpdate={canUpdate}
              canWrite={company?.isActive !== false}
              onDelete={(year) => open({ kind: 'delete', year })}
              onEdit={(year) => open({ kind: 'edit', year })}
              onOpen={(year) => openPeriods(year)}
              onWithdraw={(year) => open({ kind: 'withdraw', year })}
              rows={rows}
              selectedId={selectedId}
            />
          </div>
        ) : null}
        {rows.length === 0 && isFiltered ? (
          <p className={cn(styles.empty, styles.muted, 'mindra-text-sm-regular')}>
            {t('empty.filtered')}
          </p>
        ) : null}
        {rows.length === 0 && !isFiltered ? (
          <div className={styles.empty}>
            <FileTextIcon className={styles.emptyIcon} />
            <p className={cn(styles.emptyTitle, 'mindra-text-sm-semibold')}>{t('empty.title')}</p>
            {canCreate ? (
              <p className={cn(styles.muted, 'mindra-text-sm-regular')}>{t('empty.hint')}</p>
            ) : null}
          </div>
        ) : null}
      </Card>
      <OpenFiscalYearDialog
        isOpen={dialog?.kind === 'open'}
        onClose={close}
        onOpened={handleOpened}
      />
      {dialog?.kind === 'edit' ? (
        <EditFiscalYearDialog
          onClose={close}
          onSaved={(saved, isSent) => handleSaved(saved, dialog.year, isSent)}
          year={dialog.year}
        />
      ) : null}
      {dialog?.kind === 'withdraw' ? (
        <FiscalYearWithdrawDialog
          onClose={close}
          onWithdrawn={() => handleWithdrawn(dialog.year)}
          year={dialog.year}
        />
      ) : null}
      {dialog?.kind === 'delete' ? (
        <FiscalYearDeleteDialog
          onClose={close}
          onDeleted={() => handleDeleted(dialog.year)}
          year={dialog.year}
        />
      ) : null}
    </div>
  );
};

/**
 * "Danh mục › Năm và kỳ" (FIN-02 UC 4.3 bước 1). A refusal of the backend, such as the
 * administrator role at any company, shows its sentence in the page's place.
 */
export const FiscalYearScreen = ({ loading, renderError }: IFiscalYearScreenProps) => {
  const filter = useFiscalYearFilter();
  const { data, failure } = useKeptRead(useFiscalYearListQuery(filter));
  const errorText = useFiscalYearErrorText();

  if (failure) {
    if (isApiError(failure.error, 403)) {
      return <Callout title={errorText(failure.error)} tone="destructive" />;
    }
    return renderError(failure);
  }
  if (!data) return loading;
  return <FiscalYearListView rows={data} />;
};
