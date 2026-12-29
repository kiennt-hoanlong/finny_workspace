import { IPartnerTerms, IPartnerTermsInput } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { toAppliedCreditDays } from '../partners/partner-credit-days.rules';
import { LIVE_PARTNER } from '../partners/partner-scope';
import { JournalAccessService } from './journal-access.service';
import { ENTRY_FORM_CELLS, IPreviewRequest } from './journal-entry-preview.service';
import { uniqueIds } from './unique-ids';

const CREDIT_DAYS_SELECT = { receivableCreditDays: true, payableCreditDays: true } as const;

/**
 * UC 4.2, field 16: the days of credit the form fills the due date of a line in with, as they apply
 * at the working company.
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
        ...CREDIT_DAYS_SELECT,
        companySettings: { where: { companyId }, select: CREDIT_DAYS_SELECT },
      },
    });
    return partners.map(({ id, companySettings: [setting], ...own }) => ({
      partnerId: id,
      ...toAppliedCreditDays(setting, own),
    }));
  }
}
