import { IPartnerCompanyBalance, IPartnerMergeImpact } from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PartnerEntriesService } from '../journal/partner-entries.service';
import { composeCompanyBalances, composeVoucherImpact } from './partner-balance.rules';
import { LIVE_PARTNER } from './partner-scope';

const COMPANY_SELECT = { id: true, code: true, name: true } as const;

/** What the books hold of one partner of a pair (UC 4.9 step 2). */
export interface IPartnerLedgerFacts {
  balances: IPartnerCompanyBalance[];
  impact: Pick<IPartnerMergeImpact, 'unpostedVouchers' | 'postedVoucherCount'>;
}

/** FIN-03 QT-11.1: what a partner has open at each company, as the viewer may see it. */
@Injectable()
export class PartnerBalancesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly entries: PartnerEntriesService,
  ) {}

  /** UC 4.8 1a: asked before "Ngừng dùng", which warns and does not refuse. */
  async findAll(partnerId: string, viewer: IAuthUser): Promise<IPartnerCompanyBalance[]> {
    const partner = await this.prisma.partner.findUnique({
      where: { id: partnerId, ...LIVE_PARTNER },
      select: { id: true },
    });
    if (!partner) {
      throw new NotFoundException('Partner not found');
    }
    const balancesOf = await this.readBalances([partnerId], viewer);
    return balancesOf(partnerId);
  }

  /** The two partners of a merge suggestion. */
  async findFacts(
    partnerIds: readonly string[],
    viewer: IAuthUser,
  ): Promise<(partnerId: string) => IPartnerLedgerFacts> {
    const [balancesOf, counts] = await Promise.all([
      this.readBalances(partnerIds, viewer),
      this.entries.countByType(this.prisma, partnerIds),
    ]);
    return (partnerId) => ({
      balances: balancesOf(partnerId),
      impact: composeVoucherImpact(counts.filter((row) => row.partnerId === partnerId)),
    });
  }

  private async readBalances(
    partnerIds: readonly string[],
    viewer: IAuthUser,
  ): Promise<(partnerId: string) => IPartnerCompanyBalance[]> {
    const exposures = await this.entries.findExposures(this.prisma, partnerIds);
    if (exposures.length === 0) {
      return () => [];
    }
    const [companies, viewerRoles] = await Promise.all([
      this.prisma.company.findMany({
        where: { id: { in: exposures.map(({ companyId }) => companyId) } },
        orderBy: { code: 'asc' },
        select: COMPANY_SELECT,
      }),
      this.prisma.userCompanyRole.findMany({
        where: { userId: viewer.id },
        select: { companyId: true, role: true },
      }),
    ]);
    return (partnerId) =>
      composeCompanyBalances(
        exposures.filter((exposure) => exposure.partnerId === partnerId),
        companies,
        viewerRoles,
      );
  }
}
