import { EApiErrorCode } from '@finny/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { AppException } from '../../common/exceptions/app.exception';
import { isUniqueViolation } from '../../database/prisma-errors';
import { escapeLikePattern } from '../../database/prisma-filters';
import { PrismaService } from '../../database/prisma.service';
import { CreatePartnerGroupDto } from './dto/create-partner-group.dto';
import { PartnerGroupQueryDto } from './dto/partner-group-query.dto';
import { UpdatePartnerGroupDto } from './dto/update-partner-group.dto';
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
  constructor(private readonly prisma: PrismaService) {}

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

  async create({ code, name }: CreatePartnerGroupDto): Promise<IPartnerGroupView> {
    try {
      const group = await this.prisma.partnerGroup.create({
        data: { code, name },
        select: PARTNER_GROUP_VIEW_SELECT,
      });
      return toPartnerGroupView(group);
    } catch (error) {
      throw toWriteError(error);
    }
  }

  /** An unknown id fails with P2025, which the exception filter answers with 404. */
  async update(
    id: string,
    { code, name, isActive }: UpdatePartnerGroupDto,
  ): Promise<IPartnerGroupView> {
    try {
      const group = await this.prisma.partnerGroup.update({
        where: { id },
        data: { code, name, isActive },
        select: PARTNER_GROUP_VIEW_SELECT,
      });
      return toPartnerGroupView(group);
    } catch (error) {
      throw toWriteError(error);
    }
  }
}
