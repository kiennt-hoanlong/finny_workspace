import { useState } from 'react';

import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { CanWrite } from '@/features/access';
import { useSessionQuery } from '@/features/auth';
import { formatVnDate, isApiError } from '@/lib';
import { Badge, buttonVariants, cn, Select, SelectOption } from '@mindra-ui';

import { FORBIDDEN_STATUS, NEW_JOURNAL_ENTRY_PATH } from '../config';
import { formatMonth } from '../format';
import { useAccountingOverviewQuery } from '../hooks';
import styles from './accounting-overview.module.css';
import { getFiguresDay } from './overview-period';
import { OverviewTile } from './overview-tile';
import { useOverviewTiles } from './use-overview-tiles';

import type { IAccountingOverview, IAccountingOverviewPeriod } from '@finny/shared';
import type { ReactNode } from 'react';

interface IAccountingOverviewProps {
  loading: ReactNode;
  /** Shown in the page's place when the backend refuses the figures. */
  forbidden: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

/** Whether the books of the chosen period can still change. */
const PeriodBadge = ({ period }: { period: IAccountingOverviewPeriod }) => {
  const { t } = useTranslation('journal');
  const month = formatMonth(period.startDate);
  return period.isLocked ? (
    <Badge variant="secondary">{t('overview.periodLocked', { period: month })}</Badge>
  ) : (
    <Badge variant="info">{t('overview.periodOpen', { period: month })}</Badge>
  );
};

/** The title row, the period and the four tiles, once the figures are here. */
const OverviewView = ({ overview }: { overview: IAccountingOverview }) => {
  const { t } = useTranslation('journal');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const [periodId, setPeriodId] = useState(overview.currentPeriodId);
  const period = overview.periods.find(({ id }) => id === periodId);
  const figuresDay = period ? getFiguresDay(period) : null;
  const tiles = useOverviewTiles(overview);

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('overview.title')}</h1>
        {period ? <PeriodBadge period={period} /> : null}
        <CanWrite action={EPermissionAction.Create} module={EAuditModule.Fin13}>
          <Link className={buttonVariants({ className: styles.add })} to={NEW_JOURNAL_ENTRY_PATH}>
            {t('overview.addEntry')}
          </Link>
        </CanWrite>
      </header>
      <p className={cn(styles.subtitle, 'mindra-text-sm-regular')}>
        {figuresDay
          ? t('overview.subtitle', { company, date: formatVnDate(new Date(figuresDay)) })
          : t('overview.subtitleNoFigures', { company })}
      </p>
      {period ? (
        <Select
          aria-label={t('overview.periodLabel')}
          className={styles.period}
          onChange={(event) => setPeriodId(event.target.value)}
          value={period.id}
        >
          {overview.periods.map(({ id, startDate }) => (
            <SelectOption key={id} value={id}>
              {t('overview.periodOption', { period: formatMonth(startDate) })}
            </SelectOption>
          ))}
        </Select>
      ) : null}
      <ul className={styles.tiles}>
        {tiles.map((tile) => (
          <OverviewTile key={tile.id} tile={tile} />
        ))}
      </ul>
    </div>
  );
};

/**
 * The landing page of the "Kế toán" group (FIN-13 UC 4.7 bước 12; Figma 385:700): the period the
 * books are at, and a tile for each thing that waits there. The period only changes what the title
 * row says: every figure is of the whole company.
 */
export const AccountingOverview = ({
  loading,
  forbidden,
  renderError,
}: IAccountingOverviewProps) => {
  const query = useAccountingOverviewQuery();

  if (query.isPending) return loading;
  if (query.isError) {
    if (isApiError(query.error) && query.error.status === FORBIDDEN_STATUS) return forbidden;
    const requestId = isApiError(query.error) ? query.error.requestId : undefined;
    const handleRetry = (): void => {
      void query.refetch();
    };
    return renderError({ onRetry: handleRetry, requestId });
  }
  return <OverviewView overview={query.data} />;
};
