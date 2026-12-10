import {
  EApiErrorCode,
  EPartnerCodeChangeStatus,
  EPartnerKind,
  EPartnerSource,
  EPartnerStatus,
  EPartnerTaxCodeProblem,
  ICodedRef,
  normalizePartnerNameKey,
  partnerTaxCodeProblem,
} from '@finny/shared';
import { HttpStatus, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { CompanyStatus, Prisma } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { isForeignKeyViolation, uniqueViolationFields } from '../../database/prisma-errors';
import { escapeLikePattern } from '../../database/prisma-filters';
import { PrismaService } from '../../database/prisma.service';
import { AddPartnerAliasDto } from './dto/add-partner-alias.dto';
import { CreatePartnerDto } from './dto/create-partner.dto';
import { PartnerQueryDto } from './dto/partner-query.dto';
import { UpdatePartnerDto } from './dto/update-partner.dto';
import { isPartnerCodeTaken, nextPartnerAutoCode } from './partner-codes';
import { PartnerDuplicateHintsService } from './partner-duplicate-hints.service';
import { PartnerDuplicateScanService } from './partner-duplicate-scan.service';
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

/** QT-02 b: a partner given a code may meet one saved at the same moment; it tries again. */
const AUTO_CODE_ATTEMPTS = 5;

const companyUnavailableError = (): AppException =>
  new AppException(
    HttpStatus.BAD_REQUEST,
    EApiErrorCode.PartnerCompanyUnavailable,
    'The company does not exist or is inactive',
  );

/** The rules the database holds for a partner write, as the errors a client reads. */
const toWriteError = (error: unknown): unknown => {
  if (uniqueViolationFields(error).includes('code')) {
    return partnerCodeTakenError();
  }
  if (isForeignKeyViolation(error, 'internalCompanyId')) {
    return companyUnavailableError();
  }
  return error;
};

/** What the fields of a partner must keep together. */
interface IPartnerRuleFields {
  kind: EPartnerKind;
  isForeign: boolean;
  taxCode: string | null;
  isCustomer: boolean;
  isSupplier: boolean;
}

/** UC 4.2 step 3: a partner is a customer, a supplier, or both. */
const assertHasRole = ({ isCustomer, isSupplier }: IPartnerRuleFields): void => {
  if (!isCustomer && !isSupplier) {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      EApiErrorCode.PartnerRoleRequired,
      'A partner is a customer, a supplier or both',
    );
  }
};

/** QT-04: the tax code its kind and country need. */
const assertTaxCode = (partner: IPartnerRuleFields): void => {
  const problem = partnerTaxCodeProblem(partner);
  if (problem === EPartnerTaxCodeProblem.Required) {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      EApiErrorCode.PartnerTaxCodeRequired,
      'An organization in Vietnam needs a tax code',
    );
  }
  if (problem === EPartnerTaxCodeProblem.Invalid) {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      EApiErrorCode.PartnerTaxCodeInvalid,
      'The tax code is not in the form the partner kind needs',
    );
  }
};

/** QT-06: a partner stands for an active company. A company that stops later keeps its partners. */
const assertCompanyTakesPartners = async (
  tx: Prisma.TransactionClient,
  companyId: string,
): Promise<void> => {
  const active = await tx.company.count({
    where: { id: companyId, status: CompanyStatus.ACTIVE },
  });
  if (active === 0) {
    throw companyUnavailableError();
  }
};

/** The fields of `POST /partners` as they are stored, `code` left for the caller to decide. */
export type TNewPartnerFields = Omit<CreatePartnerDto, 'code' | 'groupIds' | 'notDuplicateOfIds'>;

/**
 * Writes a new partner under every rule of a partner the API takes, in the caller's transaction:
 * an import adds its partners through it too. `code` is already free (QT-01) or freshly given
 * (QT-02); a taken one still meets the unique index.
 */
export const insertPartner = async (
  tx: Prisma.TransactionClient,
  {
    code,
    groupIds,
    fields,
    source,
  }: { code: string; groupIds: string[]; fields: TNewPartnerFields; source: EPartnerSource },
  actorId: string,
): Promise<IPartnerView> => {
  const kind = fields.kind ?? EPartnerKind.Organization;
  const rules: IPartnerRuleFields = {
    kind,
    isForeign: fields.isForeign ?? false,
    taxCode: fields.taxCode ?? null,
    isCustomer: fields.isCustomer ?? false,
    isSupplier: fields.isSupplier ?? false,
  };
  assertHasRole(rules);
  assertTaxCode(rules);
  if (fields.internalCompanyId) {
    await assertCompanyTakesPartners(tx, fields.internalCompanyId);
  }
  await assertGroupsTakeMembers(tx, groupIds);
  const partner = await tx.partner.create({
    data: {
      ...fields,
      code,
      // Table 4.2 field 16: an organization's ID number is not kept.
      identityNo: kind === EPartnerKind.Individual ? fields.identityNo : null,
      source,
      createdById: actorId,
      updatedById: actorId,
      groups: { create: groupIds.map((groupId) => ({ groupId })) },
    },
    select: PARTNER_VIEW_SELECT,
  });
  return toPartnerView(partner);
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
  private readonly logger = new Logger(PartnersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly duplicateHints: PartnerDuplicateHintsService,
    private readonly duplicateScan: PartnerDuplicateScanService,
  ) {}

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

  /** The companies a partner can stand for: the active ones (QT-06), by code. */
  findInternalCompanies(): Promise<ICodedRef[]> {
    return this.prisma.company.findMany({
      where: { status: CompanyStatus.ACTIVE },
      select: { id: true, code: true, name: true },
      orderBy: { code: 'asc' },
    });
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
   * The unique index decides a taken code, so two requests for one code cannot both succeed; an
   * old code is read first (QT-01). Without a code the partner is given the next one (QT-02), and
   * tries again when a partner saved at the same moment took it. Serializable because the groups
   * and the company are read before the partner is written. The answer to the duplicate dialog is
   * written with the partner (QT-22 e, f).
   */
  async create(
    { code, groupIds = [], notDuplicateOfIds = [], ...fields }: CreatePartnerDto,
    actor: IAuthUser,
  ): Promise<IPartnerView> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.prisma.serializable(async (tx) => {
          if (code && (await isPartnerCodeTaken(tx, code))) {
            throw partnerCodeTakenError();
          }
          const partner = await insertPartner(
            tx,
            {
              code: code || (await nextPartnerAutoCode(tx)),
              groupIds,
              fields,
              source: EPartnerSource.Manual,
            },
            actor.id,
          );
          await this.duplicateHints.saveNotDuplicateOf(tx, partner.id, notDuplicateOfIds, actor);
          return partner;
        });
      } catch (error) {
        const codeGivenWasTaken = !code && uniqueViolationFields(error).includes('code');
        if (!codeGivenWasTaken || attempt === AUTO_CODE_ATTEMPTS) {
          throw toWriteError(error);
        }
      }
    }
  }

  /**
   * Serializable: the write depends on the status and the groups read just before it, and a
   * merge running at the same time must not be undone by it. Once saved, the partner is scanned
   * for duplicates (QT-23 b).
   */
  async update(id: string, dto: UpdatePartnerDto, actorId: string): Promise<IPartnerView> {
    const partner = await this.write(id, dto, actorId);
    await this.scanAfterEdit(id);
    return partner;
  }

  /** A failed scan leaves the edit saved: the nightly scan finds the pairs instead. */
  private async scanAfterEdit(id: string): Promise<void> {
    try {
      await this.duplicateScan.scanPartner(id);
    } catch (error) {
      this.logger.error(
        `The duplicate scan after an edit of partner ${id} failed`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private async write(
    id: string,
    { groupIds, ...fields }: UpdatePartnerDto,
    actorId: string,
  ): Promise<IPartnerView> {
    try {
      return await this.prisma.serializable(async (tx) => {
        const current = await tx.partner.findUnique({
          where: { id },
          select: {
            status: true,
            kind: true,
            isForeign: true,
            taxCode: true,
            isCustomer: true,
            isSupplier: true,
            internalCompanyId: true,
            groups: { select: { groupId: true } },
          },
        });
        if (!current) {
          throw new NotFoundException('Partner not found');
        }
        if (current.status === EPartnerStatus.Merged) {
          throw partnerMergedError();
        }
        // A rule is checked when the request changes a field it reads: a partner saved before the
        // rule keeps its other fields editable.
        const next: IPartnerRuleFields = {
          kind: fields.kind ?? current.kind,
          isForeign: fields.isForeign ?? current.isForeign,
          taxCode: fields.taxCode === undefined ? current.taxCode : fields.taxCode,
          isCustomer: fields.isCustomer ?? current.isCustomer,
          isSupplier: fields.isSupplier ?? current.isSupplier,
        };
        if (fields.isCustomer !== undefined || fields.isSupplier !== undefined) {
          assertHasRole(next);
        }
        if ([fields.kind, fields.isForeign, fields.taxCode].some((value) => value !== undefined)) {
          assertTaxCode(next);
        }
        const { internalCompanyId } = fields;
        if (internalCompanyId && internalCompanyId !== current.internalCompanyId) {
          await assertCompanyTakesPartners(tx, internalCompanyId);
        }
        // Only the groups the partner joins now must be active: it may stay in an inactive one.
        const memberOf = new Set(current.groups.map(({ groupId }) => groupId));
        const joined = groupIds?.filter((groupId) => !memberOf.has(groupId)) ?? [];
        await assertGroupsTakeMembers(tx, joined);
        const partner = await tx.partner.update({
          where: { id },
          data: {
            ...fields,
            // Table 4.2 field 16: an organization's ID number is not kept.
            ...(next.kind === EPartnerKind.Organization ? { identityNo: null } : {}),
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
