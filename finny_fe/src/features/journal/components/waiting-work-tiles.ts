import { formatVnDateTime } from '@/lib';

import { JOURNAL_DRAFTS_PATH, RECONCILIATION_PATH } from '../config';

import type { IAccountingOverview } from '@finny/shared';
import type { TFunction } from 'i18next';

interface IWaitingWorkTile {
  title: string;
  description: string;
  figure: string;
  to: string;
}

/**
 * What waits for the accountants, in words: "Bút toán nháp" and "Đối soát". The "Kế toán" page
 * and the home page both show them, each in its own layout (FIN-13 UC 4.7 bước 12, FIN-01 UC 4.1
 * bước 6).
 */
export const getWaitingWorkTiles = (
  t: TFunction<'journal'>,
  { draftCount, reconciliation: { lastRun, openDiscrepancyCount } }: IAccountingOverview,
): Record<'drafts' | 'reconciliation', IWaitingWorkTile> => ({
  drafts: {
    title: t('overview.drafts.title'),
    description: t('overview.drafts.description'),
    figure: t('overview.drafts.count', { count: draftCount }),
    to: JOURNAL_DRAFTS_PATH,
  },
  reconciliation: {
    title: t('overview.reconciliation.title'),
    description: lastRun
      ? t('overview.reconciliation.description', {
          kind: t(`overview.reconciliation.kind.${lastRun.kind}`),
          time: formatVnDateTime(new Date(lastRun.finishedAt)),
        })
      : t('overview.reconciliation.descriptionNoRun'),
    figure: t('overview.reconciliation.count', { count: openDiscrepancyCount }),
    to: RECONCILIATION_PATH,
  },
});
