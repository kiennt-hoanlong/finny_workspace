import { EPartnerRole, IPartnerCompanyBalance, IPartnerMergeImpact } from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PartnerEntriesService } from '../journal/partner-entries.service';
import {
  composeCompanyBalances,
  composeRoleHolds,
  composeVoucherImpact,
  dueDateSourcesOfRole,
  IViewerRole,
} from './partner-balance.rules';
import { partnerRoleInUseError } from './partner-errors';
import { LIVE_PARTNER } from './partner-scope';

const COMPANY_SELECT = { id: true, code: true, name: true } as const;

/** The roles somebody holds, by company. */
const readRolesOf = (db: Prisma.TransactionClient, userId: string): Promise<IViewerRole[]> =>
  db.userCompanyRole.findMany({ where: { userId }, select: { companyId: true, role: true } });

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

  /**
   * UC 4.2 S3c: a partner keeps a role while something is open under it at any company of the group,
   * told as the one who edits may see it there (QT-26 e). In the transaction of the edit.
   */
  async assertRoleFree(
    tx: Prisma.TransactionClient,
    partnerId: string,
    role: EPartnerRole,
    viewerId: string,
  ): Promise<void> {
    const exposures = await this.entries.findRoleExposures(
      tx,
      partnerId,
      dueDateSourcesOfRole(role),
    );
    if (exposures.length === 0) {
      return;
    }
    const companies = await tx.company.findMany({
      where: { id: { in: exposures.map(({ companyId }) => companyId) } },
      orderBy: { code: 'asc' },
      select: { id: true, name: true, shortName: true },
    });
    const viewerRoles = await readRolesOf(tx, viewerId);
    throw partnerRoleInUseError(composeRoleHolds(role, exposures, companies, viewerRoles));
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
      readRolesOf(this.prisma, viewer.id),
    ]);
    return (partnerId) =>
      composeCompanyBalances(
        exposures.filter((exposure) => exposure.partnerId === partnerId),
        companies,
        viewerRoles,
      );
  }
}
