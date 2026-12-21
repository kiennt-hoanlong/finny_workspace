import { useTranslation } from 'react-i18next';

import { isApiError } from '@/lib';
import { Callout, Card, cn } from '@mindra-ui';

import { filterApprovals, getApprovalCompanies } from '../approval-view';
import { SELECTED_APPROVAL_PARAM } from '../config';
import { useApprovalListQuery, useApprovalPageParams } from '../hooks';
import { useApprovalErrorText } from '../use-approval-error-text';
import { ApprovalDecision } from './approval-decision';
import { ApprovalFacts } from './approval-facts';
import { ApprovalFilters } from './approval-filters';
import { ApprovalTable } from './approval-table';
import styles from './approval.module.css';

import type { IApprovalRequest } from '@finny/shared';
import type { ReactNode } from 'react';

interface IApprovalScreenProps {
  /** "Quản trị › …" and the tab bar, from the page. */
  header: ReactNode;
  loading: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

/** The list and, under it, the detail of the request pressed (bước 4, 5). */
const ApprovalListView = ({ rows }: { rows: IApprovalRequest[] }) => {
  const { t } = useTranslation('approval');
  const [params, setParams] = useApprovalPageParams();
  const shown = filterApprovals(rows, params);
  const selected = shown.find(({ id }) => id === params[SELECTED_APPROVAL_PARAM]);

  return (
    <>
      <ApprovalFilters companies={getApprovalCompanies(rows)} />
      <Card className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>{t('list.title')}</h2>
          <span className={cn(styles.cardAside, 'mindra-text-xs-regular')}>{t('list.aside')}</span>
        </div>
        {shown.length > 0 ? (
          <div className={styles.tableScroll}>
            <ApprovalTable
              rows={shown}
              selectedId={selected?.id ?? null}
              onSelect={(id) => {
                void setParams({ [SELECTED_APPROVAL_PARAM]: id });
              }}
            />
          </div>
        ) : (
          <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('list.empty')}</p>
        )}
      </Card>
      {selected ? (
        <Card className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>
              {t('detail.title')}
            </h2>
            <span className={cn(styles.cardAside, 'mindra-text-xs-regular')}>
              {t('detail.aside')}
            </span>
          </div>
          <div className={styles.detail}>
            <ApprovalFacts request={selected} />
            <ApprovalDecision key={selected.id} request={selected} />
          </div>
        </Card>
      ) : null}
    </>
  );
};

/**
 * "Quản trị › Xác nhận của Tổng giám đốc" (FIN-21 UC 4.9; Figma 736:321965, 739:22734, 739:23037,
 * 739:23327). Not tied to the working company: every company's requests the viewer decides or sent.
 */
export const ApprovalScreen = ({ header, loading, renderError }: IApprovalScreenProps) => {
  const { t } = useTranslation('approval');
  const query = useApprovalListQuery();
  const errorText = useApprovalErrorText();

  const renderBody = () => {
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
    return <ApprovalListView rows={query.data} />;
  };

  return (
    <div className={styles.screen}>
      {header}
      <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('page.title')}</h1>
      {renderBody()}
    </div>
  );
};
