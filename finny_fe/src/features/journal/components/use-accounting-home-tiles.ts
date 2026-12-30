import { EAuditModule, ECompanyRole, EPermissionAction } from '@finny/shared';
import { useIsMutating } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { EHomeTileId } from '@/constants';
import { usePermission } from '@/features/access';
import { authKeys, useSessionQuery } from '@/features/auth';
import { isApiError } from '@/lib';

import { FORBIDDEN_STATUS } from '../config';
import { useAccountingOverviewQuery } from '../hooks';
import { useCanCatchUp } from './use-can-catch-up';
import { getWaitingWorkTiles } from './waiting-work-tiles';

import type { IHomeTile } from '@/constants';

/** The roles whose home page says what waits in the books (FIN-01 UC 4.1 bước 6). */
const ACCOUNTING_ROLES: readonly ECompanyRole[] = [
  ECompanyRole.Accountant,
  ECompanyRole.ChiefAccountant,
];

interface IAccountingHomeTiles {
  /** Empty until the figures are here, and for a user these tiles are not for. */
  tiles: IHomeTile[];
  isLoading: boolean;
  /** Why the figures could not be read; `null` when the backend refused them. */
  error: Error | null;
  retry: () => void;
}

/**
 * "Bút toán nháp", "Đối soát", "Lương nhập bù" and "Bút toán nhập bù" of the home page, for `roles`
 * held at the working company. The figures are asked for only when the user may see them. A refusal
 * means View of FIN-13 was just taken away: the tiles go, and that is no error.
 *
 * The home page stays on screen while the working company changes, and the header names the new
 * company a moment before the figures of the one left are dropped. So no figure shows from before
 * the change is sent until every read has started over (FIN-01 QT-26).
 */
export const useAccountingHomeTiles = (roles: readonly ECompanyRole[]): IAccountingHomeTiles => {
  const { t } = useTranslation('journal');
  const canView = usePermission(EAuditModule.Fin13, EPermissionAction.View);
  const canCatchUp = useCanCatchUp();
  // The books are closed to whoever holds Quản trị at any company (FIN-13 QT-59 b).
  const isAdministrator = useSessionQuery().data?.isAdministrator === true;
  const isForUser =
    canView && !isAdministrator && roles.some((role) => ACCOUNTING_ROLES.includes(role));
  const isSwitchingCompany = useIsMutating({ mutationKey: authKeys.switchCompany }) > 0;
  const { data, error, isPending, refetch } = useAccountingOverviewQuery(isForUser);

  const retry = (): void => {
    void refetch();
  };

  if (!isForUser) return { tiles: [], isLoading: false, error: null, retry };
  if (isSwitchingCompany) return { tiles: [], isLoading: true, error: null, retry };
  if (isApiError(error, FORBIDDEN_STATUS))
    return { tiles: [], isLoading: false, error: null, retry };
  // As on the "Kế toán" page, figures read before do not stand in for those that failed.
  if (error || !data) return { tiles: [], isLoading: isPending, error, retry };
  const { drafts, reconciliation, payrollImports, entryImports } = getWaitingWorkTiles(
    t,
    data,
    canCatchUp,
  );
  return {
    tiles: [
      { ...drafts, id: EHomeTileId.Drafts },
      { ...reconciliation, id: EHomeTileId.Reconciliation },
      ...(payrollImports ? [{ ...payrollImports, id: EHomeTileId.PayrollImports }] : []),
      ...(entryImports ? [{ ...entryImports, id: EHomeTileId.EntryImports }] : []),
    ],
    isLoading: false,
    error: null,
    retry,
  };
};
