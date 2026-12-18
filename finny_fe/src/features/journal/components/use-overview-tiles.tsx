import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import { Badge, CheckCircleIcon, FileTextIcon, HistoryIcon } from '@mindra-ui';

import {
  ENTRY_IMPORTS_PATH,
  JOURNAL_DRAFTS_PATH,
  PAYROLL_IMPORTS_PATH,
  RECONCILIATION_PATH,
} from '../config';
import { formatMonth } from './overview-period';

import type { IAccountingOverview } from '@finny/shared';

import type { IOverviewTile } from './overview-tile';

/** The four tiles of the design, in its order, with the figures of the working company. */
export const useOverviewTiles = (overview: IAccountingOverview): IOverviewTile[] => {
  const { t } = useTranslation('journal');
  const { draftCount, reconciliation, catchUp, payrollImportCount, entryImportCount } = overview;
  const { lastRun, openDiscrepancyCount } = reconciliation;
  const range = catchUp ? { from: formatMonth(catchUp.from), to: formatMonth(catchUp.to) } : null;

  return [
    {
      id: 'drafts',
      icon: FileTextIcon,
      title: t('overview.drafts.title'),
      badge: draftCount > 0 ? <Badge variant="warning">{t('overview.drafts.badge')}</Badge> : null,
      description: t('overview.drafts.description'),
      figure: t('overview.drafts.count', { count: draftCount }),
      to: JOURNAL_DRAFTS_PATH,
    },
    {
      id: 'reconciliation',
      icon: CheckCircleIcon,
      title: t('overview.reconciliation.title'),
      badge:
        openDiscrepancyCount > 0 ? (
          <Badge variant="destructive">{t('overview.reconciliation.badge')}</Badge>
        ) : null,
      description: lastRun
        ? t('overview.reconciliation.description', {
            kind: t(`overview.reconciliation.kind.${lastRun.kind}`),
            time: formatVnDateTime(new Date(lastRun.finishedAt)),
          })
        : t('overview.reconciliation.descriptionNoRun'),
      figure: t('overview.reconciliation.count', { count: openDiscrepancyCount }),
      to: RECONCILIATION_PATH,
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
