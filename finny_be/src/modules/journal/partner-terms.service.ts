import { IPartnerTerms, IPartnerTermsInput } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { composePostableIds, findAccountPostingBlock } from '../accounts/account.rules';
import { visibleAt } from '../accounts/account.view';
import { findDefaultAccountCode } from '../partners/partner-account.rules';
import { toAppliedCreditDays } from '../partners/partner-credit-days.rules';
import { LIVE_PARTNER } from '../partners/partner-scope';
import { JournalAccessService } from './journal-access.service';
import { ENTRY_FORM_CELLS, IPreviewRequest } from './journal-entry-preview.service';
import { uniqueIds } from './unique-ids';

const CREDIT_DAYS_SELECT = { receivableCreditDays: true, payableCreditDays: true } as const;

const SETTING_SELECT = {
  ...CREDIT_DAYS_SELECT,
  receivableAccountCode: true,
  payableAccountCode: true,
} as const;

/**
 * UC 4.2: what the form fills a line in with once its partner is chosen, as it applies at the
 * working company: the days of credit of its due date (field 16), and the account of a line that
 * has none (FIN-03 QT-10 a).
 */
@Injectable()
export class PartnerTermsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
  ) {}

  async read(
    { user, audit, path }: IPreviewRequest,
    { partnerIds }: IPartnerTermsInput,
  ): Promise<IPartnerTerms[]> {
    const companyId = workingCompanyOf(user);
    await this.access.assertAnyCell(
      await this.access.read(user.id, companyId),
      ENTRY_FORM_CELLS,
      audit,
      path,
    );
    const partners = await this.prisma.partner.findMany({
      where: { id: { in: uniqueIds(partnerIds) }, ...LIVE_PARTNER },
      select: {
        id: true,
        isCustomer: true,
        isSupplier: true,
        ...CREDIT_DAYS_SELECT,
        companySettings: { where: { companyId }, select: SETTING_SELECT },
      },
    });
    const accountIds = await this.readOpenAccountIds(companyId);
    return partners.map(({ id, companySettings: [setting], ...partner }) => {
      const accountCode = findDefaultAccountCode(partner, setting);
      return {
        partnerId: id,
        ...toAppliedCreditDays(setting, partner),
        defaultAccountId: accountCode === null ? null : (accountIds.get(accountCode) ?? null),
      };
    });
  }

  /** The accounts that take a line at the company, by code. */
  private async readOpenAccountIds(companyId: string): Promise<Map<string, string>> {
    // The whole chart: whether an account takes a line depends on the children seen at the company.
    const chart = await this.prisma.account.findMany({
      where: visibleAt(companyId),
      select: {
        id: true,
        code: true,
        parentId: true,
        companyId: true,
        status: true,
        postingLocked: true,
      },
    });
    const postableIds = composePostableIds(chart, companyId);
    return new Map(
      chart
        .filter(
          (account) =>
            findAccountPostingBlock({ ...account, isPostable: postableIds.has(account.id) }) ===
            null,
        )
        .map(({ code, id }) => [code, id]),
    );
  }
}
