import { useTranslation } from 'react-i18next';

import { Badge, CheckCircleIcon, FileTextIcon, HistoryIcon } from '@mindra-ui';

import { useCanCatchUp } from './use-can-catch-up';
import { getWaitingWorkTiles } from './waiting-work-tiles';

import type { IAccountingOverview } from '@finny/shared';

import type { IOverviewTile } from './overview-tile';

/** The tiles of the design, in its order, with the figures of the working company. */
export const useOverviewTiles = (overview: IAccountingOverview): IOverviewTile[] => {
  const { t } = useTranslation('journal');
  const { draftCount, reconciliation } = overview;
  const waitingWork = getWaitingWorkTiles(t, overview, useCanCatchUp());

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
    ...(waitingWork.payrollImports
      ? [{ ...waitingWork.payrollImports, id: 'payrollImports', icon: HistoryIcon }]
      : []),
    ...(waitingWork.entryImports
      ? [{ ...waitingWork.entryImports, id: 'entryImports', icon: HistoryIcon }]
      : []),
  ];
};
