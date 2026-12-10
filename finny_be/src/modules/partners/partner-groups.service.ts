import { EApiErrorCode, EAuditAction, EAuditObjectType } from '@finny/shared';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { isUniqueViolation } from '../../database/prisma-errors';
import { escapeLikePattern } from '../../database/prisma-filters';
import { PrismaService } from '../../database/prisma.service';
import { CreatePartnerGroupDto } from './dto/create-partner-group.dto';
import { PartnerGroupQueryDto } from './dto/partner-group-query.dto';
import { UpdatePartnerGroupDto } from './dto/update-partner-group.dto';
import { diffAuditValues, PartnerAuditService, partnerAuditEntry } from './partner-audit.service';
import {
  IPartnerGroupView,
  PARTNER_GROUP_VIEW_SELECT,
  toPartnerGroupView,
} from './partner-group.view';

const toWhere = ({ q, isActive }: PartnerGroupQueryDto): Prisma.PartnerGroupWhereInput => {
  const text = q
    ? { contains: escapeLikePattern(q), mode: Prisma.QueryMode.insensitive }
    : undefined;
  return { ...(text ? { OR: [{ code: text }, { name: text }] } : {}), isActive };
};

/** The unique index decides a taken code, so two requests for one code cannot both succeed. */
const toWriteError = (error: unknown): unknown =>
  isUniqueViolation(error)
    ? new AppException(
        HttpStatus.CONFLICT,
        EApiErrorCode.PartnerGroupCodeTaken,
        'Partner group code already in use',
      )
    : error;

@Injectable()
export class PartnerGroupsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: PartnerAuditService,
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

  /** QT-18: logged with the group. */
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
            after: { code: created.code, name: created.name, isActive: created.isActive },
          }),
        );
        return created;
      });
      return toPartnerGroupView(group);
    } catch (error) {
      throw toWriteError(error);
    }
  }

  /** Serializable, so the values logged before the change are those it changed (QT-18). */
  async update(
    id: string,
    { code, name, isActive }: UpdatePartnerGroupDto,
    context: IAuditContext,
  ): Promise<IPartnerGroupView> {
    try {
      const group = await this.prisma.serializable(async (tx) => {
        const before = await tx.partnerGroup.findUnique({
          where: { id },
          select: { code: true, name: true, isActive: true },
        });
        if (!before) {
          throw new NotFoundException('Partner group not found');
        }
        const updated = await tx.partnerGroup.update({
          where: { id },
          data: { code, name, isActive },
          select: PARTNER_GROUP_VIEW_SELECT,
        });
        const change = diffAuditValues(before, {
          code: updated.code,
          name: updated.name,
          isActive: updated.isActive,
        });
        if (change) {
          await this.audit.record(
            tx,
            context,
            partnerAuditEntry(EAuditAction.Update, EAuditObjectType.PartnerGroup, id, change),
          );
        }
        return updated;
      });
      return toPartnerGroupView(group);
    } catch (error) {
      throw toWriteError(error);
    }
  }
}
