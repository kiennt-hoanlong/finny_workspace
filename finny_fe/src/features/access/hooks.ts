import { useState } from 'react';

import { EPermissionAction, hasPermission } from '@finny/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router';

import { ADMIN_TABS, CATALOG_GROUPS, SIDEBAR_MODULES, SYSTEM_SECTIONS } from '@/constants';
import {
  isKeptToProfile,
  useFrameDataEnabled,
  useLostVisitPermissions,
  useSessionQuery,
} from '@/features/auth';

import {
  getVisibleAdminTabs,
  getVisibleCatalogGroups,
  getVisibleModules,
  getVisibleSystemSections,
} from './navigation';
import { accessKeys, approvalAccessOptions, screenCheckOptions } from './queries';

import type { EAuditModule } from '@finny/shared';

import type { IAdminTab, ICatalogGroup, ISidebarModule, ISystemSection } from '@/constants';

/**
 * Whether the user holds the permission at the working company. `false` for a guest and while
 * the session loads. It only decides what the screen offers: the backend checks every request.
 */
export const usePermission = (module: EAuditModule, action: EPermissionAction): boolean =>
  hasPermission(useSessionQuery().data?.permissions ?? [], module, action);

/**
 * `usePermission` at Hoàn Long, whatever company the user works in: some data shared by the group
 * is changed with the right held there (FIN-02 QT-63 f).
 */
export const useRootPermission = (module: EAuditModule, action: EPermissionAction): boolean =>
  hasPermission(useSessionQuery().data?.rootPermissions ?? [], module, action);

/** `usePermission` for a write: also `false` while the working company is inactive (QT-16.2). */
export const useWritePermission = (module: EAuditModule, action: EPermissionAction): boolean => {
  const isCompanyActive = useSessionQuery().data?.activeCompany?.isActive === true;
  return usePermission(module, action) && isCompanyActive;
};

/**
 * Whether the user is an active director, to whom the list of users is open without the View cell of
 * FIN-01 (QT-10a f). Like `usePermission` it only shows the way: the backend decides on every read.
 */
export const useIsActiveDirector = (): boolean => useSessionQuery().data?.isActiveDirector === true;

/**
 * Whether the page was open to the user at the address of now: if they may not see it any more, they
 * lost it while using it and opened nothing, so there is no refusal to report (FIN-01 QT-34 h).
 */
export const useWasOpen = (isOpen: boolean): boolean => {
  const { key } = useLocation();
  const [openKey, setOpenKey] = useState<string | null>(null);
  if (isOpen && openKey !== key) setOpenKey(key);
  return openKey === key;
};

/**
 * FIN-01 NFR 11 for a page that needs one cell: whether the user may open it, `undefined` until
 * a signed-in session is read. When they may not, the server is told once, and logs the refusal; not
 * when they lost the cell with the page open, nor when a read of the page was refused at the company
 * another tab moved the session to. A form page stays then: its form is saved once the
 * company is chosen again (FIN-01 UC 4.3, 3b). `isOpenWithoutCell`: something else than the cell lets
 * the user in, at whatever company, so there is no cell to ask about or to lose.
 */
export const useScreenPermission = (
  module: EAuditModule,
  action: EPermissionAction,
  isFormPage = action !== EPermissionAction.View,
  isOpenWithoutCell = false,
): boolean | undefined => {
  const { data: user } = useSessionQuery();
  const { pathname } = useLocation();
  const isAllowed = user
    ? isOpenWithoutCell || hasPermission(user.permissions, module, action)
    : undefined;
  const wasOpen = useWasOpen(isAllowed === true);
  useQuery({
    ...screenCheckOptions({ module, action, path: pathname }),
    enabled: isAllowed === false && !wasOpen,
  });
  const lostPermissions = useLostVisitPermissions();
  const isLost =
    !isFormPage &&
    !isOpenWithoutCell &&
    lostPermissions !== null &&
    !hasPermission(lostPermissions, module, action);
  return isAllowed === true && isLost ? false : isAllowed;
};

/**
 * Whether the user takes part in a request to the CEO (FIN-21 UC 4.9 bước 4); `undefined` until the
 * session and the answer are read, `false` when the answer failed and for someone who only has
 * their profile. For whoever acts on a "no".
 */
export const useApprovalParticipation = (): boolean | undefined => {
  const isSessionRead = useSessionQuery().data !== undefined;
  const isEnabled = useFrameDataEnabled();
  const { data, isError } = useQuery({ ...approvalAccessOptions(), enabled: isEnabled });
  if (!isSessionRead) return undefined;
  if (!isEnabled) return false;
  return data?.isVisible ?? (isError ? false : undefined);
};

/** `useApprovalParticipation` for what only shows on a "yes". */
export const useIsApprovalParticipant = (): boolean => useApprovalParticipation() === true;

/** Reads again whether the user takes part in a request, once they sent one. */
export const useRefreshApprovalAccess = (): (() => Promise<void>) => {
  const queryClient = useQueryClient();
  return async () => queryClient.invalidateQueries({ queryKey: accessKeys.approvals() });
};

/**
 * The entries of the side menu for the user at the working company; it follows a switch. None for
 * someone who only has their profile, not even those open to everyone (FIN-01 UC 4.1, 5b and 5c).
 */
export const useSidebarModules = (): ISidebarModule[] => {
  const { data: user } = useSessionQuery();
  const isApprovalParticipant = useIsApprovalParticipant();
  const isActiveDirector = useIsActiveDirector();
  if (user && isKeptToProfile(user)) return [];
  return getVisibleModules(
    SIDEBAR_MODULES,
    user?.permissions ?? [],
    isApprovalParticipant,
    isActiveDirector,
  );
};

/** The tiles of the "Hệ thống" overview for the user at the working company. */
export const useSystemSections = (): ISystemSection[] =>
  getVisibleSystemSections(
    SYSTEM_SECTIONS,
    useSessionQuery().data?.permissions ?? [],
    useIsActiveDirector(),
  );

/** The tabs of the "Quản trị" bar for the user at the working company. */
export const useAdminTabs = (): IAdminTab[] =>
  getVisibleAdminTabs(
    ADMIN_TABS,
    useSessionQuery().data?.permissions ?? [],
    useIsApprovalParticipant(),
    useIsActiveDirector(),
  );

/** The groups of the "Danh mục" page for the user at the working company. */
export const useCatalogGroups = (): ICatalogGroup[] =>
  getVisibleCatalogGroups(CATALOG_GROUPS, useSessionQuery().data?.permissions ?? []);
