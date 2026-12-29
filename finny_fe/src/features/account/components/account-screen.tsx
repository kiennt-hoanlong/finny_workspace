import { useState } from 'react';

import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { useSessionQuery } from '@/features/auth';
import {
  getNoSaveErrorText,
  isApiError,
  isConnectionLost,
  useIsMounted,
  useKeptRead,
  useTreeFolds,
} from '@/lib';
import { Button, Callout, Card, cn, useToast } from '@mindra-ui';

import { useAccountFilter, useAccountListQuery, useSelectedAccount } from '../hooks';
import { useAccountErrorText } from '../use-account-error-text';
import { useAccountExport } from '../use-account-export';
import { AccountDetailPanel } from './account-detail-panel';
import { AccountFilters } from './account-filters';
import { AccountTreeTable } from './account-tree-table';
import styles from './account.module.css';

import type { IAccountView } from '@finny/shared';
import type { ReactNode } from 'react';

interface INotice {
  text: string;
  tone: 'destructive';
}

interface IAccountScreenProps {
  loading: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

/** Why the last export went wrong: 6a or 6b. */
const useExportNotice = (exporter: ReturnType<typeof useAccountExport>): INotice | null => {
  const { t } = useTranslation('account');
  const { t: tCommon } = useTranslation('common');
  const errorText = useAccountErrorText();
  if (exporter.failure?.step === 'write')
    return { text: t('error.exportFailed'), tone: 'destructive' };
  if (exporter.failure) {
    const { step, error } = exporter.failure;
    // Without its rows there is no file (6b); once written, only its log is missing.
    const hasNoFile = step === 'read' && isConnectionLost(error);
    const text = hasNoFile
      ? t('error.exportFailed')
      : getNoSaveErrorText(error, tCommon, errorText);
    return { text, tone: 'destructive' };
  }
  return null;
};

/** The title, the filters, the tree and the detail of the selected account, once the tree is here. */
const AccountTreeView = ({ rows }: { rows: IAccountView[] }) => {
  const { t } = useTranslation('account');
  const { showToast } = useToast();
  const company = useSessionQuery().data?.activeCompany;
  const filter = useAccountFilter();
  const { selected, select, selectMoved, hold } = useSelectedAccount(rows);
  const folds = useTreeFolds(rows.map(({ id, level }) => ({ id, depth: level })));
  const isMounted = useIsMounted();
  const [notice, setNotice] = useState<INotice | null>(null);
  const exporter = useAccountExport();
  const exportNotice = useExportNotice(exporter);
  const canExport = useWritePermission(EAuditModule.Fin02, EPermissionAction.Export);
  const shown = notice ?? exportNotice;

  // The row a save selects is seen: no closed branch may hide it (QT-93 a).
  const handleSaved = (id: string | null): void => {
    folds.reveal(id);
    select(id);
  };
  const handleMoved = (account: IAccountView): void => {
    folds.reveal(account.id);
    selectMoved(account);
  };
  const handleExport = (): void => {
    setNotice(
      rows.length === 0 ? { text: t('error.ACCOUNT_EXPORT_EMPTY'), tone: 'destructive' } : null,
    );
    if (rows.length > 0) exporter.start(filter);
  };
  // QT-93 c: what was done is a toast, and takes the failure before it off the page.
  const handleNotice = (text: string, tone: 'success' | 'destructive'): void => {
    if (tone === 'destructive') {
      // Over the tree; in the corner once the page was left, wherever the user is by then.
      if (isMounted()) setNotice({ text, tone });
      else showToast(text, tone);
      return;
    }
    showToast(text);
    setNotice(null);
    exporter.clearFailure();
  };

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('page.title')}</h1>
        <div className={styles.actions}>
          {canExport ? (
            <Button disabled={exporter.isExporting} onClick={handleExport} variant="outline">
              {t('action.export')}
            </Button>
          ) : null}
        </div>
      </header>
      <p className={cn(styles.subtitle, 'mindra-text-sm-regular')}>
        {t('page.subtitle', { company: company?.name ?? '' })}
      </p>
      {shown ? <Callout title={shown.text} tone={shown.tone} /> : null}
      <AccountFilters />
      <div className={cn(styles.body, selected && styles.bodyWithDetail)}>
        <Card className={styles.tableCard}>
          {rows.length === 0 ? (
            <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('empty')}</p>
          ) : (
            <div className={styles.tableScroll}>
              <AccountTreeTable
                closedIds={folds.closedIds}
                onSelect={select}
                onToggle={folds.toggle}
                rows={rows}
                selectedId={selected?.id}
              />
            </div>
          )}
        </Card>
        {selected ? (
          <AccountDetailPanel
            account={selected}
            isPageThere={isMounted}
            onHold={hold}
            onMoved={handleMoved}
            onNotice={handleNotice}
            onSelect={handleSaved}
          />
        ) : null}
      </div>
    </div>
  );
};

/**
 * "Danh mục › Hệ thống tài khoản" (FIN-02 UC 4.1, 4.2). A refusal of the backend, such as the
 * administrator role at any company (4b), shows its sentence in the page's place.
 */
export const AccountScreen = ({ loading, renderError }: IAccountScreenProps) => {
  const filter = useAccountFilter();
  const { data, failure } = useKeptRead(useAccountListQuery(filter));
  const errorText = useAccountErrorText();

  if (failure) {
    if (isApiError(failure.error, 403)) {
      return <Callout title={errorText(failure.error)} tone="destructive" />;
    }
    return renderError(failure);
  }
  if (!data) return loading;
  return <AccountTreeView rows={data} />;
};
