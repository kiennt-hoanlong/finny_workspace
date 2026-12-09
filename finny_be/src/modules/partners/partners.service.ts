import { EApiErrorCode, EPartnerStatus } from '@finny/shared';
import { BadRequestException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { AppException } from '../../common/exceptions/app.exception';
import { isForeignKeyViolation, uniqueViolationFields } from '../../database/prisma-errors';
import { escapeLikePattern } from '../../database/prisma-filters';
import { PrismaService } from '../../database/prisma.service';
import { CreatePartnerDto } from './dto/create-partner.dto';
import { PartnerQueryDto } from './dto/partner-query.dto';
import { UpdatePartnerDto } from './dto/update-partner.dto';
import { IPartnerView, PARTNER_VIEW_SELECT, toPartnerView } from './partner.view';

const toWhere = ({
  q,
  taxCode,
  kind,
  status,
  isCustomer,
  isSupplier,
  groupId,
}: PartnerQueryDto): Prisma.PartnerWhereInput => {
  const text = q
    ? { contains: escapeLikePattern(q), mode: Prisma.QueryMode.insensitive }
    : undefined;
  // Prisma leaves out a condition whose value is `undefined`.
  return {
    ...(text ? { OR: [{ code: text }, { name: text }, { taxCode: text }] } : {}),
    ...(taxCode ? { taxCode } : {}),
    kind,
    status,
    isCustomer,
    isSupplier,
    ...(groupId ? { groups: { some: { groupId } } } : {}),
  };
};

/** The rules the database holds for a partner write, as the errors a client reads. */
const toWriteError = (error: unknown): unknown => {
  const fields = uniqueViolationFields(error);
  if (fields.includes('code')) {
    return new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.PartnerCodeTaken,
      'Partner code already in use',
    );
  }
  if (fields.includes('internalCompanyId')) {
    return new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.PartnerCompanyTaken,
      'Another partner is already this company',
    );
  }
  if (isForeignKeyViolation(error, 'internalCompanyId')) {
    return new BadRequestException('Company not found');
  }
  return error;
};

/** An inactive group keeps its partners but takes no new one; an unknown one takes none either. */
const assertGroupsTakeMembers = async (
  tx: Prisma.TransactionClient,
  groupIds: string[],
): Promise<void> => {
  if (groupIds.length === 0) {
    return;
  }
  const available = await tx.partnerGroup.count({
    where: { id: { in: groupIds }, isActive: true },
  });
  if (available !== groupIds.length) {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      EApiErrorCode.PartnerGroupUnavailable,
      'A group does not exist or is inactive',
    );
  }
};

@Injectable()
export class PartnersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: PartnerQueryDto): Promise<PaginatedResult<IPartnerView>> {
    const where = toWhere(query);
    const [partners, total] = await this.prisma.$transaction([
      this.prisma.partner.findMany({
        where,
        select: PARTNER_VIEW_SELECT,
        skip: query.skip,
        take: query.limit,
        orderBy: { code: 'asc' },
      }),
      this.prisma.partner.count({ where }),
    ]);
    return new PaginatedResult(partners.map(toPartnerView), total, query);
  }

  async findOne(id: string): Promise<IPartnerView> {
    const partner = await this.prisma.partner.findUnique({
      where: { id },
      select: PARTNER_VIEW_SELECT,
    });
    if (!partner) {
      throw new NotFoundException('Partner not found');
    }
    return toPartnerView(partner);
  }

  /**
   * The unique indexes decide a taken code or company, so two requests for one code cannot both
   * succeed. Serializable because the groups are read before the memberships are written.
   */
  async create(
    { groupIds = [], ...fields }: CreatePartnerDto,
    actorId: string,
  ): Promise<IPartnerView> {
    try {
      return await this.prisma.serializable(async (tx) => {
        await assertGroupsTakeMembers(tx, groupIds);
        const partner = await tx.partner.create({
          data: {
            ...fields,
            createdById: actorId,
            updatedById: actorId,
            groups: { create: groupIds.map((groupId) => ({ groupId })) },
          },
          select: PARTNER_VIEW_SELECT,
        });
        return toPartnerView(partner);
      });
    } catch (error) {
      throw toWriteError(error);
    }
  }

  /**
   * Serializable: the write depends on the status and the groups read just before it, and a
   * merge running at the same time must not be undone by it.
   */
  async update(
    id: string,
    { groupIds, ...fields }: UpdatePartnerDto,
    actorId: string,
  ): Promise<IPartnerView> {
    try {
      return await this.prisma.serializable(async (tx) => {
        const current = await tx.partner.findUnique({
          where: { id },
          select: { status: true, groups: { select: { groupId: true } } },
        });
        if (!current) {
          throw new NotFoundException('Partner not found');
        }
        if (current.status === EPartnerStatus.Merged) {
          throw new AppException(
            HttpStatus.CONFLICT,
            EApiErrorCode.PartnerMerged,
            'A merged partner cannot change',
          );
        }
        // Only the groups the partner joins now must be active: it may stay in an inactive one.
        const memberOf = new Set(current.groups.map(({ groupId }) => groupId));
        const joined = groupIds?.filter((groupId) => !memberOf.has(groupId)) ?? [];
        await assertGroupsTakeMembers(tx, joined);
        const partner = await tx.partner.update({
          where: { id },
          data: {
            ...fields,
            updatedById: actorId,
            groups: groupIds && {
              deleteMany: { groupId: { notIn: groupIds } },
              create: joined.map((groupId) => ({ groupId })),
            },
          },
          select: PARTNER_VIEW_SELECT,
        });
        return toPartnerView(partner);
      });
    } catch (error) {
      throw toWriteError(error);
    }
  }
}
