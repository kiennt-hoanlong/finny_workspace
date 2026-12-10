import { EApiErrorCode, EPartnerCodeChangeStatus, EPartnerStatus } from '@finny/shared';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AppException } from '../../common/exceptions/app.exception';
import { PrismaService } from '../../database/prisma.service';
import { MergePartnersDto } from './dto/merge-partners.dto';
import { findMergeRefusal, planMergeCopies } from './partner-merge.rules';
import {
  IPartnerDuplicateGroupView,
  IPartnerView,
  PARTNER_VIEW_SELECT,
  toPartnerView,
} from './partner.view';

/** A merged partner is no longer a duplicate of anything: it points to the partner kept. */
const NOT_MERGED = { not: EPartnerStatus.Merged } as const;

/** What the rules of `partner-merge.rules.ts` decide on. */
const MERGE_CANDIDATE_SELECT = {
  id: true,
  status: true,
  internalCompanyId: true,
  groups: { select: { groupId: true, group: { select: { isActive: true } } } },
  bankAccounts: {
    select: { bankId: true, accountNo: true, branch: true, accountHolder: true, isActive: true },
  },
  codeChanges: { where: { status: EPartnerCodeChangeStatus.Pending }, select: { id: true } },
} as const satisfies Prisma.PartnerSelect;

@Injectable()
export class PartnerMergeService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * One page of the tax codes that two partners or more carry, in their order. Both reads see one
   * snapshot, so a merge committed in between cannot leave a group of one.
   */
  async findDuplicates(
    query: PaginationQueryDto,
  ): Promise<PaginatedResult<IPartnerDuplicateGroupView>> {
    return this.prisma.$transaction(
      async (tx) => {
        const shared = await tx.partner.groupBy({
          by: ['taxCode'],
          where: { taxCode: { not: null }, status: NOT_MERGED },
          having: { taxCode: { _count: { gt: 1 } } },
          orderBy: { taxCode: 'asc' },
        });
        const taxCodes = shared
          .slice(query.skip, query.skip + query.limit)
          .flatMap(({ taxCode }) => (taxCode === null ? [] : [taxCode]));
        const partners = await tx.partner.findMany({
          where: { taxCode: { in: taxCodes }, status: NOT_MERGED },
          select: PARTNER_VIEW_SELECT,
          orderBy: { code: 'asc' },
        });
        const groups = taxCodes.map((taxCode) => ({
          taxCode,
          partners: partners.filter((partner) => partner.taxCode === taxCode).map(toPartnerView),
        }));
        return new PaginatedResult(groups, shared.length, query);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  /**
   * Folds the sources into the target, which is returned. Serializable: the rules read several
   * rows, and of two merges the other way round only one may pass, or each partner would end up
   * merged into the other.
   */
  async merge(
    targetId: string,
    { sourceIds }: MergePartnersDto,
    actorId: string,
  ): Promise<IPartnerView> {
    if (sourceIds.includes(targetId)) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        EApiErrorCode.PartnerMergeInvalid,
        'A partner cannot be merged into itself',
      );
    }
    return this.prisma.serializable(async (tx) => {
      const rows = await tx.partner.findMany({
        where: { id: { in: [targetId, ...sourceIds] } },
        select: MERGE_CANDIDATE_SELECT,
      });
      const target = rows.find(({ id }) => id === targetId);
      const sources = rows.filter(({ id }) => id !== targetId);
      if (!target || sources.length !== sourceIds.length) {
        throw new NotFoundException('Partner not found');
      }
      const refusal = findMergeRefusal(target, sources);
      if (refusal) {
        throw refusal;
      }
      // One statement writes every partner of the merge first: two merges over the same partners
      // then queue instead of deadlocking, and the one that waited is retried.
      await tx.partner.updateMany({
        where: { id: { in: [targetId, ...sourceIds] } },
        data: { updatedById: actorId },
      });
      const copies = planMergeCopies(target, sources);
      await tx.partnerGroupMember.createMany({
        data: copies.groupIds.map((groupId) => ({ partnerId: targetId, groupId })),
      });
      await tx.partnerBankAccount.createMany({
        data: copies.bankAccounts.map((account) => ({ ...account, partnerId: targetId })),
      });
      // A partner merged earlier into a source now points at the target: never a chain to follow.
      await tx.partner.updateMany({
        where: { mergedIntoId: { in: sourceIds } },
        data: { mergedIntoId: targetId },
      });
      await tx.partner.updateMany({
        where: { id: { in: sourceIds } },
        data: { status: EPartnerStatus.Merged, mergedIntoId: targetId },
      });
      const kept = await tx.partner.findUniqueOrThrow({
        where: { id: targetId },
        select: PARTNER_VIEW_SELECT,
      });
      return toPartnerView(kept);
    });
  }
}
