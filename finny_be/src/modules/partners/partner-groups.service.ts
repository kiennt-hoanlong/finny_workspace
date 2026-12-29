import { EAuditAction, EAuditObjectType } from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { isUniqueViolation } from '../../database/prisma-errors';
import { escapeLikePattern } from '../../database/prisma-filters';
import { PrismaService } from '../../database/prisma.service';
import {
  IVersionedRecord,
  readLoggedText,
  RecordVersionsService,
} from '../access-control/record-versions.service';
import { CreatePartnerGroupDto } from './dto/create-partner-group.dto';
import { PartnerGroupQueryDto } from './dto/partner-group-query.dto';
import { UpdatePartnerGroupDto } from './dto/update-partner-group.dto';
import {
  diffAuditValues,
  PartnerAuditService,
  partnerAuditEntry,
  TAuditValues,
} from './partner-audit.service';
import { partnerGroupCodeTakenError, partnerGroupHasPartnersError } from './partner-errors';
import {
  IPartnerGroupView,
  PARTNER_GROUP_VIEW_SELECT,
  toPartnerGroupView,
  TPartnerGroupRow,
} from './partner-group.view';

type TClient = Prisma.TransactionClient;

const toWhere = ({ q, isActive }: PartnerGroupQueryDto): Prisma.PartnerGroupWhereInput => {
  const text = q
    ? { contains: escapeLikePattern(q), mode: Prisma.QueryMode.insensitive }
    : undefined;
  return { ...(text ? { OR: [{ code: text }, { name: text }] } : {}), isActive };
};

/** What the log keeps of a group (QT-18). */
const toAuditValues = ({
  code,
  name,
  isActive,
}: Pick<TPartnerGroupRow, 'code' | 'name' | 'isActive'>): TAuditValues => ({
  code,
  name,
  isActive,
});

/** Shared by every company, as the partners are. */
const versionOf = ({ id, code, updatedAt }: TPartnerGroupRow): IVersionedRecord => ({
  objectType: EAuditObjectType.PartnerGroup,
  objectId: id,
  names: [code],
  updatedAt,
});

/** "Nhóm đối tác" (UC 4.1 step 8, QT-35): one level of groups to filter the partners by. */
@Injectable()
export class PartnerGroupsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: PartnerAuditService,
    private readonly versions: RecordVersionsService,
  ) {}

  async findAll(query: PartnerGroupQueryDto): Promise<PaginatedResult<IPartnerGroupView>> {
    const where = toWhere(query);
    const [groups, total] = await this.prisma.$transaction([
      this.prisma.partnerGroup.findMany({
        where,
        select: PARTNER_GROUP_VIEW_SELECT,
        skip: query.skip,
        take: query.limit,
        orderBy: { code: 'asc' },
      }),
      this.prisma.partnerGroup.count({ where }),
    ]);
    return new PaginatedResult(groups.map(toPartnerGroupView), total, query);
  }

  /** QT-18: logged with the group. The unique index decides a taken code (8a), not a read. */
  async create(
    { code, name }: CreatePartnerGroupDto,
    context: IAuditContext,
  ): Promise<IPartnerGroupView> {
    try {
      const group = await this.prisma.$transaction(async (tx) => {
        const created = await tx.partnerGroup.create({
          data: { code, name },
          select: PARTNER_GROUP_VIEW_SELECT,
        });
        await this.audit.record(
          tx,
          context,
          partnerAuditEntry(EAuditAction.Create, EAuditObjectType.PartnerGroup, created.id, {
            after: toAuditValues(created),
          }),
        );
        return created;
      });
      return toPartnerGroupView(group);
    } catch (error) {
      throw isUniqueViolation(error) ? partnerGroupCodeTakenError(code) : error;
    }
  }

  /** Serializable: the version is read first, and the values logged are those it changed. */
  async update(
    id: string,
    { name, isActive, expectedUpdatedAt }: UpdatePartnerGroupDto,
    context: IAuditContext,
  ): Promise<IPartnerGroupView> {
    const group = await this.prisma.serializable(async (tx) => {
      const current = await this.findForWrite(tx, id, context);
      const change = diffAuditValues(
        toAuditValues(current),
        toAuditValues({
          code: current.code,
          name: name ?? current.name,
          isActive: isActive ?? current.isActive,
        }),
      );
      await this.versions.assertFresh(
        tx,
        versionOf(current),
        expectedUpdatedAt,
        context,
        change === null,
      );
      // Sent again, or saved as it was read.
      if (!change) {
        return current;
      }
      const updated = await tx.partnerGroup.update({
        where: { id },
        data: { name, isActive },
        select: PARTNER_GROUP_VIEW_SELECT,
      });
      await this.audit.record(
        tx,
        context,
        partnerAuditEntry(EAuditAction.Update, EAuditObjectType.PartnerGroup, id, change),
      );
      return updated;
    });
    return toPartnerGroupView(group);
  }

  /**
   * UC 4.1 step 8 and 8d: only a group no partner is in is deleted. Serializable: a partner saved
   * into it at the same moment is either counted here, or refused for a group that is gone.
   */
  async remove(id: string, expectedUpdatedAt: string, context: IAuditContext): Promise<void> {
    await this.prisma.serializable(async (tx) => {
      const current = await this.findRow(tx, id);
      if (!current) {
        if (await this.settleMissing(tx, id, context, true)) {
          return;
        }
        throw new NotFoundException('Partner group not found');
      }
      await this.versions.assertFresh(tx, versionOf(current), expectedUpdatedAt, context, false);
      if (current._count.members > 0) {
        throw partnerGroupHasPartnersError(current._count.members);
      }
      // Only merged partners are left in it: they go with the group.
      await tx.partnerGroupMember.deleteMany({ where: { groupId: id } });
      await tx.partnerGroup.delete({ where: { id } });
      await this.audit.record(
        tx,
        context,
        partnerAuditEntry(EAuditAction.Delete, EAuditObjectType.PartnerGroup, id, {
          before: toAuditValues(current),
        }),
      );
    });
  }

  private findRow(tx: TClient, id: string): Promise<TPartnerGroupRow | null> {
    return tx.partnerGroup.findUnique({ where: { id }, select: PARTNER_GROUP_VIEW_SELECT });
  }

  /** The group an edit is about; one deleted names who deleted it (MSG-CHUNG-10). */
  private async findForWrite(
    tx: TClient,
    id: string,
    context: IAuditContext,
  ): Promise<TPartnerGroupRow> {
    const current = await this.findRow(tx, id);
    if (!current) {
      await this.settleMissing(tx, id, context, false);
      throw new NotFoundException('Partner group not found');
    }
    return current;
  }

  private settleMissing(
    tx: TClient,
    id: string,
    context: IAuditContext,
    isDelete: boolean,
  ): Promise<'repeat' | null> {
    return this.versions.settleMissing(
      tx,
      { objectType: EAuditObjectType.PartnerGroup, objectId: id },
      context,
      { isDelete, namesOf: (removal) => [readLoggedText(removal, 'code')] },
    );
  }
}
