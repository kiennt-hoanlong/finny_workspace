import { formatVnDateTime } from '@/lib';

import { DRAFT_ENTRIES_ONLY_PATH, PAYROLL_IMPORTS_PATH, RECONCILIATION_PATH } from '../config';
import { formatMonth } from '../format';

import type { IAccountingOverview } from '@finny/shared';
import type { TFunction } from 'i18next';

interface IWaitingWorkTile {
  title: string;
  description: string;
  figure: string;
  to: string;
}

interface IWaitingWorkTiles {
  drafts: IWaitingWorkTile;
  reconciliation: IWaitingWorkTile;
  payrollImports: IWaitingWorkTile | null;
}

/**
 * What waits for the accountants, in words: "Bút toán nháp", "Đối soát" and "Lương nhập bù", the
 * last only for `canCatchUp` (`useCanCatchUp`), `null` for the others. The "Kế toán" page
 * and the home page both show them, each in its own layout (FIN-13 UC 4.7 bước 12, FIN-01 UC 4.1
 * bước 6).
 */
export const getWaitingWorkTiles = (
  t: TFunction<'journal'>,
  {
    draftCount,
    reconciliation: { lastRun, openDiscrepancyCount },
    catchUp,
    payrollImportCount,
  }: IAccountingOverview,
  canCatchUp: boolean,
): IWaitingWorkTiles => ({
  drafts: {
    title: t('overview.drafts.title'),
    description: t('overview.drafts.description'),
    figure: t('overview.drafts.count', { count: draftCount }),
    to: DRAFT_ENTRIES_ONLY_PATH,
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
  payrollImports: canCatchUp
    ? {
        title: t('overview.payrollImports.title'),
        description: catchUp
          ? t('overview.payrollImports.description', {
              from: formatMonth(catchUp.from),
              to: formatMonth(catchUp.to),
            })
          : t('overview.payrollImports.descriptionNoRange'),
        figure: t('overview.payrollImports.count', { count: payrollImportCount }),
        to: PAYROLL_IMPORTS_PATH,
      }
    : null,
});
