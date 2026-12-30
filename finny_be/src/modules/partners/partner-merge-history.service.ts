import {
  composePermissionCode,
  EAuditModule,
  EPartnerMergeSuggestionStatus,
  EPermissionAction,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { displayCompanyName } from '../../common/rules/company-name';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { PartnerEntriesService } from '../journal/partner-entries.service';
import { missingPartnerError } from './partner-errors';
import {
  IPartnerMergeSnapshotView,
  IPartnerMergeView,
  PARTNER_MERGE_SELECT,
  readMergedPartner,
  toPartnerMergeView,
} from './partner-merge-history.view';
import { LIVE_PARTNER } from './partner-scope';

const VIEW_PARTNERS = composePermissionCode(EAuditModule.Fin03, EPermissionAction.View);

/** The merges a partner took part in, as the one kept or as the one merged. */
const mergesOf = (partnerId: string): Prisma.PartnerMergeSuggestionWhereInput => ({
  status: EPartnerMergeSuggestionStatus.Merged,
  OR: [{ firstPartnerId: partnerId }, { secondPartnerId: partnerId }],
});

/** "Lịch sử gộp" of the page of a partner (UC 4.3 step 6). The controller checks the View cell. */
@Injectable()
export class PartnerMergeHistoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionsService,
    private readonly entries: PartnerEntriesService,
  ) {}

  async findAll(partnerId: string): Promise<IPartnerMergeView[]> {
    const partner = await this.prisma.partner.findUnique({
      where: { id: partnerId, ...LIVE_PARTNER },
      select: { id: true },
    });
    if (!partner) {
      throw await missingPartnerError(this.prisma, partnerId);
    }
    const merges = await this.prisma.partnerMergeSuggestion.findMany({
      where: mergesOf(partnerId),
      orderBy: [{ decidedAt: 'desc' }, { id: 'desc' }],
      select: PARTNER_MERGE_SELECT,
    });
    return merges.map(toPartnerMergeView);
  }

  /**
   * "Xem bản chụp" (QT-14 e): the partner merged as it was, and the vouchers moved as they stand now,
   * for whoever has to correct a merge made by mistake (QT-14 f). A voucher is shown where the caller
   * views the directory, as a row of "Thiết lập theo pháp nhân" is (QT-19 b); the others are counted.
   */
  async findSnapshot(
    partnerId: string,
    mergeId: string,
    user: IAuthUser,
  ): Promise<IPartnerMergeSnapshotView> {
    const merge = await this.prisma.partnerMergeSuggestion.findFirst({
      where: { id: mergeId, ...mergesOf(partnerId) },
      select: { mergedPartnerSnapshot: true, movedVoucherCount: true, movedEntryIds: true },
    });
    if (!merge) {
      throw new NotFoundException('The partner took part in no such merge');
    }
    const viewed = await this.permissions.findCompaniesWithCell(
      this.prisma,
      [user.id],
      VIEW_PARTNERS,
    );
    const vouchers = await this.entries.findMoved(this.prisma, merge.movedEntryIds, [
      ...(viewed.get(user.id) ?? []),
    ]);
    return {
      ...readMergedPartner(merge.mergedPartnerSnapshot),
      vouchers: vouchers.map(({ documentTypeName, postingDate, company, ...voucher }) => ({
        ...voucher,
        voucherType: documentTypeName,
        postingDate: postingDate.toISOString().slice(0, 10),
        companyName: displayCompanyName(company),
      })),
      unlistedVoucherCount: (merge.movedVoucherCount ?? 0) - vouchers.length,
    };
  }
}
