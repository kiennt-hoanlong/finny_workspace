import {
  composePermissionCode,
  DEFAULT_ROLE_PERMISSIONS,
  EAuditModule,
  ECompanyRole,
  EPartnerKind,
  EPartnerSource,
  EPermissionAction,
  WALK_IN_PARTNER_CODE,
  WALK_IN_PARTNER_NAME,
} from '@finny/shared';
import { Partner } from '@prisma/client';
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

interface IManyPartners {
  count: number;
  /** The codes are this and five digits, from 0. */
  prefix: string;
  /** The names are this and the same number. */
  name: string;
  actorId: string;
}

/** Adds customers in number, past the API: what a full directory answers. */
export const addManyPartners = async (
  app: ITestApp,
  { count, prefix, name, actorId }: IManyPartners,
): Promise<void> => {
  // In pieces, under the limit of parameters of one statement.
  for (let start = 0; start < count; start += 5_000) {
    await app.prisma.partner.createMany({
      data: Array.from({ length: Math.min(5_000, count - start) }, (_, index) => ({
        code: `${prefix}${String(start + index).padStart(5, '0')}`,
        name: `${name} ${start + index}`,
        isCustomer: true,
        createdById: actorId,
        updatedById: actorId,
      })),
    });
  }
};

/** "Khách lẻ" as `node dist/seed-update.js` loads it (QT-37): by nobody, past the API. */
export const addWalkInPartner = ({ prisma }: ITestApp): Promise<Partner> =>
  prisma.partner.create({
    data: {
      code: WALK_IN_PARTNER_CODE,
      name: WALK_IN_PARTNER_NAME,
      isCustomer: true,
      source: EPartnerSource.Seeded,
    },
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
