import {
  ECompanyRole,
  ICodedRef,
  IPartnerCompanyBalance,
  IPartnerMergeImpact,
  IPartnerVoucherCount,
} from '@finny/shared';
import { IPartnerEntryCount, IPartnerExposure } from '../journal/partner-entries.service';
import { ACCOUNTANT_ROLES } from './partner-roles';

/** A role the viewer holds at a company. */
export interface IViewerRole {
  companyId: string;
  role: ECompanyRole;
}

const ELSEWHERE: IPartnerCompanyBalance = {
  company: null,
  receivable: null,
  payable: null,
  unpostedVoucherCount: null,
};

/**
 * QT-11.1 b, a line per company in the order given: an accountant or a chief accountant there sees
 * the figures, another role the name alone. The companies where the viewer holds no role are one
 * line together, the last, which names none of them.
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
    .map(({ company, exposure, roles }): IPartnerCompanyBalance =>
      roles.some(({ role }) => ACCOUNTANT_ROLES.some((accountant) => accountant === role))
        ? {
            company,
            receivable: exposure.receivable,
            payable: exposure.payable,
            unpostedVoucherCount: exposure.draftCount,
          }
        : { ...ELSEWHERE, company },
    );
  return named.length < lines.length ? [...named, ELSEWHERE] : named;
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
