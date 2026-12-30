import {
  composePermissionCode,
  EAuditModule,
  EFileRecordKind,
  EPermissionAction,
  EStoredFilePurpose,
  IFileRecords,
  TFileRecord,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { displayCompanyName } from '../../common/rules/company-name';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { IFileEntry, PartnerEntriesService } from '../journal/partner-entries.service';
import { IPartnerFileDuplicateView } from './partner-attachment.view';

const VIEW_ENTRIES = composePermissionCode(EAuditModule.Fin13, EPermissionAction.View);

const toEntryRecord = ({ id, number, postingDate, company }: IFileEntry): TFileRecord => ({
  kind: EFileRecordKind.JournalEntry,
  id,
  number,
  postingDate: postingDate.toISOString().slice(0, 10),
  companyName: displayCompanyName(company),
});

/**
 * The files "Dùng tệp đã có" may put on a partner: those a voucher or a partner took, of the
 * companies where the user holds a role or shared by all (FIN-21, "So mã kiểm tra tệp"). The file of
 * an import, a payroll or a bank document is for fewer people than those who view the partner, so it
 * is not offered.
 */
export const findReusableFilesWhere = async (
  db: Prisma.TransactionClient,
  userId: string,
): Promise<Prisma.StoredFileWhereInput> => {
  const roles = await db.userCompanyRole.findMany({
    where: { userId },
    distinct: ['companyId'],
    select: { companyId: true },
  });
  return {
    attachedAt: { not: null },
    purpose: { in: [EStoredFilePurpose.JournalEvidence, EStoredFilePurpose.PartnerDocument] },
    OR: [{ companyId: null }, { companyId: { in: roles.map(({ companyId }) => companyId) } }],
  };
};

/**
 * Which records hold a file, as the caller may see them: the partners, whose directory is one, and
 * the entries of the companies where they view FIN-13 (FIN-21, "Ai xem và tải được"). For the
 * routes of a partner's files, which ask for a cell of FIN-03 first.
 */
@Injectable()
export class PartnerFileRecordsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionsService,
    private readonly entries: PartnerEntriesService,
  ) {}

  /** FIN-21 UC-06 step 4: every record counts, those the caller may not view without a name. */
  async find(storedFileId: string, user: IAuthUser): Promise<IFileRecords> {
    const [records, entryCounts] = await Promise.all([
      this.findViewed(storedFileId, user),
      this.entries.countByFile(this.prisma, [storedFileId]),
    ]);
    const viewedEntries = records.filter(({ kind }) => kind === EFileRecordKind.JournalEntry);
    return {
      records,
      hiddenCount: (entryCounts.get(storedFileId) ?? 0) - viewedEntries.length,
    };
  }

  /** FIN-21 UC-05 A2: the oldest file of the same content that a record took, if there is one. */
  async findDuplicate(
    storedFileId: string,
    user: IAuthUser,
  ): Promise<IPartnerFileDuplicateView | null> {
    const { contentHash } = await this.prisma.storedFile.findUniqueOrThrow({
      where: { id: storedFileId },
      select: { contentHash: true },
    });
    const duplicate = await this.prisma.storedFile.findFirst({
      where: {
        ...(await findReusableFilesWhere(this.prisma, user.id)),
        contentHash,
        id: { not: storedFileId },
      },
      orderBy: [{ uploadedAt: 'asc' }, { id: 'asc' }],
      select: { id: true, fileName: true, uploadedAt: true },
    });
    return (
      duplicate && {
        storedFileId: duplicate.id,
        fileName: duplicate.fileName,
        uploadedAt: duplicate.uploadedAt,
        records: await this.findViewed(duplicate.id, user),
      }
    );
  }

  private async findViewed(storedFileId: string, user: IAuthUser): Promise<TFileRecord[]> {
    const viewed = await this.permissions.findCompaniesWithCell(
      this.prisma,
      [user.id],
      VIEW_ENTRIES,
    );
    const [partners, entries] = await Promise.all([
      this.prisma.partner.findMany({
        where: { attachments: { some: { storedFileId } } },
        orderBy: [{ code: 'asc' }, { id: 'asc' }],
        select: { id: true, code: true, name: true },
      }),
      this.entries.findOfFile(this.prisma, storedFileId, [...(viewed.get(user.id) ?? [])]),
    ]);
    return [
      ...partners.map((partner) => ({ kind: EFileRecordKind.Partner, ...partner })),
      ...entries.map(toEntryRecord),
    ];
  }
}
