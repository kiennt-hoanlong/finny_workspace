import {
  EAccountDueDateSource,
  ECompanyRole,
  EPartnerRole,
  EPartnerRoleHold,
  ICodedRef,
  IPartner,
  IPartnerCompanyBalance,
  IPartnerMergeImpact,
  IPartnerRoleHold,
  IPartnerVoucherCount,
  partnerRolesForAccount,
} from '@finny/shared';
import { displayCompanyName } from '../../common/rules/company-name';
import {
  IPartnerEntryCount,
  IPartnerExposure,
  IPartnerRoleExposure,
} from '../journal/partner-entries.service';
import { ACCOUNTANT_ROLES } from './partner-roles';

/** A role the viewer holds at a company. */
export interface IViewerRole {
  companyId: string;
  role: ECompanyRole;
}

const HIDDEN = { receivable: null, payable: null, unpostedVoucherCount: null } as const;

const ELSEWHERE: IPartnerCompanyBalance = { company: null, hasBalance: null, ...HIDDEN };

/** An accountant or a chief accountant of a company sees its figures (QT-11.1 b). */
const showsFigures = (roles: readonly IViewerRole[]): boolean =>
  roles.some(({ role }) => ACCOUNTANT_ROLES.some((accountant) => accountant === role));

/**
 * QT-11.1 b, a line per company in the order given: an accountant or a chief accountant there sees
 * the figures, another role whether it is a balance or only drafts. The companies where the viewer
 * holds no role are one line together, the last, which names none of them.
 */
export const composeCompanyBalances = (
  exposures: readonly IPartnerExposure[],
  companies: readonly ICodedRef[],
  viewerRoles: readonly IViewerRole[],
): IPartnerCompanyBalance[] => {
  const lines = companies.flatMap((company) => {
    const exposure = exposures.find(({ companyId }) => companyId === company.id);
    return exposure === undefined
      ? []
      : [{ company, exposure, roles: viewerRoles.filter((held) => held.companyId === company.id) }];
  });
  const named = lines
    .filter(({ roles }) => roles.length > 0)
    .map(({ company, exposure, roles }): IPartnerCompanyBalance => {
      const { receivable, payable, draftCount } = exposure;
      return {
        company,
        hasBalance: receivable !== 0 || payable !== 0,
        ...(showsFigures(roles)
          ? { receivable, payable, unpostedVoucherCount: draftCount }
          : HIDDEN),
      };
    });
  return named.length < lines.length ? [...named, ELSEWHERE] : named;
};

const ROLE_FLAGS = {
  [EPartnerRole.Customer]: 'isCustomer',
  [EPartnerRole.Supplier]: 'isSupplier',
} as const satisfies Record<EPartnerRole, keyof IPartner>;

type TPartnerRoles = Pick<IPartner, 'isCustomer' | 'isSupplier'>;

/** The role an edit takes away: one at most, as a partner keeps one of the two (UC 4.2 5b). */
export const findDroppedRole = (saved: TPartnerRoles, next: TPartnerRoles): EPartnerRole | null =>
  Object.values(EPartnerRole).find((role) => saved[ROLE_FLAGS[role]] && !next[ROLE_FLAGS[role]]) ??
  null;

/**
 * QT-26 e: the accounts of a role are the ones it is picked for on an entry line (QT-33 a), told by
 * where their due date comes from.
 */
export const dueDateSourcesOfRole = (role: EPartnerRole): EAccountDueDateSource[] =>
  Object.values(EAccountDueDateSource).filter(
    (source) => partnerRolesForAccount(source)?.[ROLE_FLAGS[role]],
  );

/** A company as the refusal names it. */
interface INamedCompany {
  id: string;
  name: string;
  shortName: string | null;
}

/**
 * UC 4.2 S3c: what keeps the partner in the role, a line per company in the order given. An
 * accountant or a chief accountant there reads the total on the side of the role (131: what is owed
 * to us), or what was paid in advance when only the other side is left; without a balance, and for
 * another role, the line has no figures. The companies where the viewer holds no role are one line
 * together, the last.
 */
export const composeRoleHolds = (
  role: EPartnerRole,
  exposures: readonly IPartnerRoleExposure[],
  companies: readonly INamedCompany[],
  viewerRoles: readonly IViewerRole[],
): IPartnerRoleHold[] => {
  const named = companies.flatMap((company): IPartnerRoleHold[] => {
    const exposure = exposures.find(({ companyId }) => companyId === company.id);
    const roles = viewerRoles.filter(({ companyId }) => companyId === company.id);
    if (exposure === undefined || roles.length === 0) {
      return [];
    }
    const { debit, credit } = exposure;
    const [owed, advance] = role === EPartnerRole.Customer ? [debit, credit] : [credit, debit];
    const line = { role, companyName: displayCompanyName(company) };
    if (!showsFigures(roles) || (owed === 0 && advance === 0)) {
      return [{ ...line, code: EPartnerRoleHold.Open, amount: null }];
    }
    return owed > 0
      ? [{ ...line, code: EPartnerRoleHold.Balance, amount: owed }]
      : [{ ...line, code: EPartnerRoleHold.Advance, amount: advance }];
  });
  return named.length < exposures.length
    ? [...named, { role, code: EPartnerRoleHold.Elsewhere, companyName: null, amount: null }]
    : named;
};

/**
 * UC 4.9 step 2, for one partner: its drafts by voucher type, which would move, and how many of
 * its entries are in the books, which would stay. In every company, as the merge itself.
 */
export const composeVoucherImpact = (
  counts: readonly IPartnerEntryCount[],
): Pick<IPartnerMergeImpact, 'unpostedVouchers' | 'postedVoucherCount'> => {
  const unpostedVouchers: IPartnerVoucherCount[] = [];
  let postedVoucherCount = 0;
  for (const { documentTypeName, isDraft, count } of counts) {
    if (!isDraft) {
      postedVoucherCount += count;
      continue;
    }
    // The same type in another company.
    const found = unpostedVouchers.find(({ voucherType }) => voucherType === documentTypeName);
    if (found) {
      found.count += count;
    } else {
      unpostedVouchers.push({ voucherType: documentTypeName, count });
    }
  }
  return { unpostedVouchers, postedVoucherCount };
};
