import {
  composePermissionCode,
  DEFAULT_ROLE_PERMISSIONS,
  EAuditModule,
  ECompanyRole,
  EPartnerKind,
  EPermissionAction,
} from '@finny/shared';
import { ITestApp } from './app';

/**
 * The body of `POST /partners` with what the rules of a partner need and the test is not about:
 * a customer when it names no role (UC 4.2 step 3), and foreign when it is an organization with
 * no tax code (QT-04), which keeps a tax code out of the duplicate signals of a test.
 */
export const partnerBody = (body: Record<string, unknown>): Record<string, unknown> => ({
  ...('isCustomer' in body || 'isSupplier' in body ? {} : { isCustomer: true }),
  ...(body.kind === EPartnerKind.Individual || 'taxCode' in body || 'isForeign' in body
    ? {}
    : { isForeign: true }),
  ...body,
});

type TExtraCells = Partial<Record<ECompanyRole, readonly EPermissionAction[]>>;

/**
 * Switches on the cells of FIN-03 that the setup gives (FIN-01 Bảng 4.11c): the whole row for an
 * accountant and a chief accountant, View for a requester, a manager, a CEO and a report viewer.
 * `extra` adds cells a test needs, such as a requester who may add partners.
 */
export const allowPartnerDirectory = async (
  app: ITestApp,
  extra: TExtraCells = {},
): Promise<void> => {
  const roles = Object.keys(DEFAULT_ROLE_PERMISSIONS) as ECompanyRole[];
  await app.prisma.rolePermission.createMany({
    data: roles.flatMap((role) =>
      [...(DEFAULT_ROLE_PERMISSIONS[role][EAuditModule.Fin03] ?? []), ...(extra[role] ?? [])].map(
        (action) => ({ role, permissionCode: composePermissionCode(EAuditModule.Fin03, action) }),
      ),
    ),
    skipDuplicates: true,
  });
};
