import { useTranslation } from 'react-i18next';

import { isApiError } from '@/lib';
import { Badge, Callout, Card, cn } from '@mindra-ui';

import { useReportLineListQuery, useReportLinePageParams, useSelectedReportLine } from '../hooks';
import { useReportLineErrorText } from '../use-report-line-error-text';
import { ReportLineAccountsPanel } from './report-line-accounts-panel';
import { ReportLineBreadcrumb } from './report-line-breadcrumb';
import { ReportLineToolbar, ReportTemplateTabs } from './report-line-toolbar';
import { ReportLineTree } from './report-line-tree';
import styles from './report-line.module.css';

import type { IReportLine } from '@finny/shared';
import type { ReactNode } from 'react';

interface IReportLineScreenProps {
  loading: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

/** The tree of a statement and, once a line is pressed, the accounts under it. */
const ReportLineListView = ({ lines }: { lines: IReportLine[] }) => {
  const { t } = useTranslation('reportLine');
  const [{ template }] = useReportLinePageParams();
  const { selected, select } = useSelectedReportLine(lines);

  return (
    <>
      <ReportLineToolbar />
      <Card className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>
            {t('page.linesTitle', { template })}
          </h2>
        </div>
        <ReportLineTree key={template} lines={lines} onSelect={select} selectedId={selected?.id} />
      </Card>
      {selected ? <ReportLineAccountsPanel key={selected.id} line={selected} /> : null}
    </>
  );
};

/**
 * "Danh mục › Chỉ tiêu báo cáo" (FIN-02 UC 4.5). A refusal of the backend, such as the administrator
 * role, shows its sentence in the page's place.
 */
export const ReportLineScreen = ({ loading, renderError }: IReportLineScreenProps) => {
  const { t } = useTranslation('reportLine');
  const [{ template }] = useReportLinePageParams();
  const query = useReportLineListQuery(template);
  const errorText = useReportLineErrorText();

  const renderLines = () => {
    if (query.isPending) return loading;
    if (query.isError) {
      const requestId = isApiError(query.error) ? query.error.requestId : undefined;
      const handleRetry = (): void => {
        void query.refetch();
      };
      return renderError({ onRetry: handleRetry, requestId });
    }
    return <ReportLineListView lines={query.data} />;
  };

  if (isApiError(query.error, 403)) {
    return <Callout title={errorText(query.error)} tone="destructive" />;
  }
  return (
    <div className={styles.screen}>
      <ReportLineBreadcrumb />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('page.title')}</h1>
        <Badge variant="outline">{t('page.shared')}</Badge>
      </header>
      <ReportTemplateTabs />
      {renderLines()}
    </div>
  );
};
