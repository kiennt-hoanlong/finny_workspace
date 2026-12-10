import {
  EApiErrorCode,
  EPartnerCodeChangeStatus,
  EPartnerStatus,
  normalizePartnerNameKey,
} from '@finny/shared';
import { BadRequestException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { AppException } from '../../common/exceptions/app.exception';
import { isForeignKeyViolation, uniqueViolationFields } from '../../database/prisma-errors';
import { escapeLikePattern } from '../../database/prisma-filters';
import { PrismaService } from '../../database/prisma.service';
import { AddPartnerAliasDto } from './dto/add-partner-alias.dto';
import { CreatePartnerDto } from './dto/create-partner.dto';
import { PartnerQueryDto } from './dto/partner-query.dto';
import { UpdatePartnerDto } from './dto/update-partner.dto';
import { isPartnerCodeTaken } from './partner-codes';
import { partnerCodeTakenError, partnerMergedError } from './partner-errors';
import { IPartnerView, PARTNER_VIEW_SELECT, toPartnerView } from './partner.view';

/** `true`: the partners that are one of our own companies. `false`: every other partner. */
const toInternalFilter = (isInternal: boolean): Prisma.PartnerWhereInput =>
  isInternal ? { internalCompanyId: { not: null } } : { internalCompanyId: null };

/**
 * `true`: the merged partners. `false`: every other partner. It goes under `AND`, so it combines
 * with `status` instead of replacing it.
 */
const toMergedFilter = (isMerged: boolean): Prisma.PartnerWhereInput => ({
  status: isMerged ? EPartnerStatus.Merged : { not: EPartnerStatus.Merged },
});

const toWhere = ({
  q,
  taxCode,
  kind,
  status,
  isCustomer,
  isSupplier,
  groupId,
  isInternal,
  isMerged,
  source,
}: PartnerQueryDto): Prisma.PartnerWhereInput => {
  const text = q
    ? { contains: escapeLikePattern(q), mode: Prisma.QueryMode.insensitive }
    : undefined;
  const anyName = text && [
    { code: text },
    // QT-25 b: an old code still finds the partner that carried it.
    { codeChanges: { some: { status: EPartnerCodeChangeStatus.Approved, oldCode: text } } },
    { name: text },
    { shortName: text },
    { taxCode: text },
    { aliases: { some: { name: text } } },
  ];
  // Prisma leaves out a condition whose value is `undefined`.
  return {
    ...(anyName ? { OR: anyName } : {}),
    ...(taxCode ? { taxCode } : {}),
    kind,
    status,
    isCustomer,
    isSupplier,
    source,
    ...(groupId ? { groups: { some: { groupId } } } : {}),
    ...(isInternal === undefined ? {} : toInternalFilter(isInternal)),
    ...(isMerged === undefined ? {} : { AND: [toMergedFilter(isMerged)] }),
  };
};

/** The rules the database holds for a partner write, as the errors a client reads. */
const toWriteError = (error: unknown): unknown => {
  const fields = uniqueViolationFields(error);
  if (fields.includes('code')) {
    return partnerCodeTakenError();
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
   * succeed; an old code is read first (QT-01). Serializable because the groups are read before
   * the memberships are written.
   */
  async create(
    { groupIds = [], ...fields }: CreatePartnerDto,
    actorId: string,
  ): Promise<IPartnerView> {
    try {
      return await this.prisma.serializable(async (tx) => {
        if (await isPartnerCodeTaken(tx, fields.code)) {
          throw partnerCodeTakenError();
        }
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
          throw partnerMergedError();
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

  /**
   * A name the partner already carries changes nothing: its own name is checked here, its aliases
   * by the unique index on the partner and the name key, which also keeps a name once when two
   * requests add it together. Serializable because the status and the name are read first.
   */
  async addAlias(id: string, { name }: AddPartnerAliasDto, actorId: string): Promise<IPartnerView> {
    const nameKey = normalizePartnerNameKey(name);
    return this.prisma.serializable(async (tx) => {
      const partner = await tx.partner.findUnique({
        where: { id },
        select: { name: true, status: true },
      });
      if (!partner) {
        throw new NotFoundException('Partner not found');
      }
      if (partner.status === EPartnerStatus.Merged) {
        throw partnerMergedError();
      }
      if (normalizePartnerNameKey(partner.name) !== nameKey) {
        await tx.partnerAlias.createMany({
          data: [{ partnerId: id, name, nameKey, createdById: actorId }],
          skipDuplicates: true,
        });
      }
      return toPartnerView(
        await tx.partner.findUniqueOrThrow({ where: { id }, select: PARTNER_VIEW_SELECT }),
      );
    });
  }
}
