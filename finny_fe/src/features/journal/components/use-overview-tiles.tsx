import { useTranslation } from 'react-i18next';

import { Badge, CheckCircleIcon, FileTextIcon, HistoryIcon } from '@mindra-ui';

import { ENTRY_IMPORTS_PATH, PAYROLL_IMPORTS_PATH } from '../config';
import { formatMonth } from '../format';
import { getWaitingWorkTiles } from './waiting-work-tiles';

import type { IAccountingOverview } from '@finny/shared';

import type { IOverviewTile } from './overview-tile';

/** The four tiles of the design, in its order, with the figures of the working company. */
export const useOverviewTiles = (overview: IAccountingOverview): IOverviewTile[] => {
  const { t } = useTranslation('journal');
  const { draftCount, reconciliation, catchUp, payrollImportCount, entryImportCount } = overview;
  const waitingWork = getWaitingWorkTiles(t, overview);
  const range = catchUp ? { from: formatMonth(catchUp.from), to: formatMonth(catchUp.to) } : null;

  return [
    {
      ...waitingWork.drafts,
      id: 'drafts',
      icon: FileTextIcon,
      badge: draftCount > 0 ? <Badge variant="warning">{t('overview.drafts.badge')}</Badge> : null,
    },
    {
      ...waitingWork.reconciliation,
      id: 'reconciliation',
      icon: CheckCircleIcon,
      badge:
        reconciliation.openDiscrepancyCount > 0 ? (
          <Badge variant="destructive">{t('overview.reconciliation.badge')}</Badge>
        ) : null,
    },
    {
      id: 'payrollImports',
      icon: HistoryIcon,
      title: t('overview.payrollImports.title'),
      description: range
        ? t('overview.payrollImports.description', range)
        : t('overview.payrollImports.descriptionNoRange'),
      figure: t('overview.payrollImports.count', { count: payrollImportCount }),
      to: PAYROLL_IMPORTS_PATH,
    },
    {
      id: 'entryImports',
      icon: HistoryIcon,
      title: t('overview.entryImports.title'),
      description: range
        ? t('overview.entryImports.description', range)
        : t('overview.entryImports.descriptionNoRange'),
      figure: t('overview.entryImports.count', { count: entryImportCount }),
      to: ENTRY_IMPORTS_PATH,
    },
  ];
};
