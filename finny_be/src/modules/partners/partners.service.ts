import {
  changesPartnerIdentity,
  ECompanyStatus,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EPartnerAliasSource,
  EPartnerCodeChangeStatus,
  EPartnerKind,
  EPartnerMergeSuggestionStatus,
  EPartnerSort,
  EPartnerSource,
  EPartnerStatus,
  EPartnerTaxCodeProblem,
  ESortDirection,
  ICodedRef,
  IPartnerCodeCheck,
  IPartnerExportRow,
  IPartnerRevealedNumbers,
  IPartnerSaveMergeSuggestion,
  isWalkInPartner,
  normalizePartnerNameKey,
  PARTNER_EXPORT_MAX_ROWS,
  PARTNER_UPDATE_REASON_MAX_LENGTH,
  partnerTaxCodeProblem,
  TPartnerExportQuery,
} from '@finny/shared';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { AppException } from '../../common/exceptions/app.exception';
import { requireText } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { vietnamDayEnd, vietnamDayStart } from '../../common/jobs/daily-time';
import { isForeignKeyViolation, uniqueViolationFields } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { PartnerEntriesService } from '../journal/partner-entries.service';
import { ProjectCustomersService } from '../projects/project-customers.service';
import { AddPartnerAliasDto } from './dto/add-partner-alias.dto';
import { CreatePartnerDto } from './dto/create-partner.dto';
import { PartnerExportQueryDto, PartnerQueryDto } from './dto/partner-query.dto';
import { RemovePartnerAliasDto } from './dto/remove-partner-alias.dto';
import { RemovePartnerOldCodeDto } from './dto/remove-partner-old-code.dto';
import { UpdatePartnerDto } from './dto/update-partner.dto';
import { PartnerAccessService } from './partner-access.service';
import { PartnerAttachmentsService } from './partner-attachments.service';
import {
  auditTaxCode,
  PARTNER_COMPANY_SETTING_AUDIT_SELECT,
  PartnerAuditService,
  partnerAuditEntry,
  toSettingAuditValues,
} from './partner-audit.service';
import { findDroppedRole } from './partner-balance.rules';
import { PartnerBalancesService } from './partner-balances.service';
import { PARTNER_BANK_ACCOUNT_ORDER } from './partner-bank-account.view';
import {
  CODE_CHANGE_NOTICE_SELECT,
  PartnerCodeChangeNoticesService,
} from './partner-code-change-notices.service';
import { isPartnerCodeTaken, nextPartnerAutoCode } from './partner-codes';
import { composeOldCodes, OLD_CODE_SOURCES_SELECT } from './partner-details.rules';
import { PartnerDuplicateHintsService } from './partner-duplicate-hints.service';
import { PartnerDuplicateScanService } from './partner-duplicate-scan.service';
import {
  missingPartnerError,
  partnerAliasKeptError,
  partnerCodeTakenError,
  partnerHasEntriesError,
  partnerInactiveError,
  partnerInConfirmedMergeError,
  partnerIsProjectCustomerError,
  partnerIsWalkInError,
  partnerOldCodeKeptError,
} from './partner-errors';
import { carriesName } from './partner-match.rules';
import { isAlreadySaved, isLeftOut } from './partner-repeats';
import { LIVE_PARTNER } from './partner-scope';
import { IPartnerSearch, PartnerSearchService } from './partner-search.service';
import { PARTNER_VERSION_SELECT, PartnerVersionsService } from './partner-versions.service';
import {
  IPartnerListItemView,
  IPartnerView,
  IPartnerWithSavedAliasView,
  ISavedPartnerView,
  maskPersonNumber,
  PARTNER_VIEW_SELECT,
  toPartnerView,
} from './partner.view';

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

/**
 * An id of a condition is one value of its statement, which takes 32,767 of them. The words of a
 * search may find more partners than that in a directory of 50,000 (mục 6): above this many the ids
 * are not sent, and the rows read are compared with them here.
 */
const MAX_IDS_IN_A_QUERY = 20_000;

const toWhere = (
  {
    taxCode,
    kind,
    status,
    isCustomer,
    isSupplier,
    groupId,
    isInternal,
    isMerged,
    source,
    createdFrom,
    createdTo,
  }: TPartnerExportQuery,
  search: IPartnerSearch | null,
): Prisma.PartnerWhereInput => {
  // Prisma leaves out a condition whose value is `undefined`.
  return {
    ...LIVE_PARTNER,
    ...(search && search.ids.length <= MAX_IDS_IN_A_QUERY ? { id: { in: search.ids } } : {}),
    ...(taxCode ? { taxCode } : {}),
    kind,
    status,
    isCustomer,
    isSupplier,
    source,
    ...(groupId ? { groups: { some: { groupId } } } : {}),
    ...(isInternal === undefined ? {} : toInternalFilter(isInternal)),
    ...(isMerged === undefined ? {} : { AND: [toMergedFilter(isMerged)] }),
    ...(createdFrom || createdTo
      ? {
          createdAt: {
            ...(createdFrom ? { gte: vietnamDayStart(createdFrom) } : {}),
            ...(createdTo ? { lt: vietnamDayEnd(createdTo) } : {}),
          },
        }
      : {}),
  };
};

/** The order of the Vietnamese alphabet, for the names. */
const VIETNAMESE_ORDER = new Intl.Collator('vi');

/**
 * The order of the codes. The partner kept may carry the code of one merged into it (UC 4.10 3a): it
 * comes first, and the order of the two is the same from page to page.
 */
const orderByCode = (direction: ESortDirection): Prisma.PartnerOrderByWithRelationInput[] => [
  { code: direction },
  { mergedIntoId: { sort: 'asc', nulls: 'first' } },
  { id: 'asc' },
];

/** QT-36 b: the columns of the MISA template, and nothing else. */
const PARTNER_EXPORT_SELECT = {
  code: true,
  name: true,
  kind: true,
  taxCode: true,
  address: true,
  phone: true,
  email: true,
  isCustomer: true,
  isSupplier: true,
  groups: {
    select: { group: { select: { id: true, code: true, name: true } } },
    orderBy: { group: { code: 'asc' } },
  },
} as const satisfies Prisma.PartnerSelect;

/** QT-12 c: why the code change requests of a deleted partner were rejected. */
const PARTNER_DELETED_REASON = 'Đối tác đã bị xóa';

/** What an edit reads: the rules it keeps, whether it changes anything, and its version. */
const EDIT_SELECT = {
  name: true,
  shortName: true,
  kind: true,
  source: true,
  isCustomer: true,
  isSupplier: true,
  isForeign: true,
  taxCode: true,
  identityNo: true,
  address: true,
  phone: true,
  email: true,
  contactName: true,
  receivableCreditDays: true,
  payableCreditDays: true,
  note: true,
  internalCompanyId: true,
  groups: { select: { groupId: true } },
  ...PARTNER_VERSION_SELECT,
} as const satisfies Prisma.PartnerSelect;

/** What a deletion reads: what it checks, and the partner as it was for the audit log. */
const DELETION_SELECT = {
  code: true,
  name: true,
  shortName: true,
  kind: true,
  status: true,
  source: true,
  isCustomer: true,
  isSupplier: true,
  isForeign: true,
  taxCode: true,
  identityNo: true,
  address: true,
  phone: true,
  email: true,
  contactName: true,
  internalCompanyId: true,
  aliases: { select: { name: true } },
  bankAccounts: {
    select: {
      bankId: true,
      foreignBankName: true,
      foreignSwiftCode: true,
      accountNo: true,
      isDefault: true,
    },
  },
  companySettings: { select: PARTNER_COMPANY_SETTING_AUDIT_SELECT },
  groups: { select: { groupId: true } },
} as const satisfies Prisma.PartnerSelect;

/** QT-02 b: a partner given a code may meet one saved at the same moment; it tries again. */
const AUTO_CODE_ATTEMPTS = 5;

const companyUnavailableError = (): AppException =>
  new AppException(
    HttpStatus.BAD_REQUEST,
    EApiErrorCode.PartnerCompanyUnavailable,
    'The company does not exist or is inactive',
  );

/** The rules the database holds for a partner write, as the errors a client reads. */
const toWriteError = (error: unknown, code?: string | null): unknown => {
  if (uniqueViolationFields(error).includes('code')) {
    return partnerCodeTakenError(code);
  }
  if (isForeignKeyViolation(error, 'internalCompanyId')) {
    return companyUnavailableError();
  }
  return error;
};

/** Whether an edit leaves the partner in the groups it is in; without `groupIds` it does. */
const keepsGroups = (memberOf: ReadonlySet<string>, groupIds?: readonly string[]): boolean =>
  !groupIds || (groupIds.length === memberOf.size && groupIds.every((id) => memberOf.has(id)));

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

/** QT-04: the tax code its kind and country need, unless it `mayBeMissing` still (QT-04 a). */
const assertTaxCode = (partner: IPartnerRuleFields, mayBeMissing: boolean): void => {
  const problem = partnerTaxCodeProblem({ ...partner, mayBeMissing });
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
    where: { id: companyId, status: ECompanyStatus.Active },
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
  assertTaxCode(rules, source === EPartnerSource.Excel);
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
    private readonly audit: PartnerAuditService,
    private readonly codeChangeNotices: PartnerCodeChangeNoticesService,
    private readonly access: PartnerAccessService,
    private readonly search: PartnerSearchService,
    private readonly entries: PartnerEntriesService,
    private readonly versions: PartnerVersionsService,
    private readonly balances: PartnerBalancesService,
    private readonly projectCustomers: ProjectCustomersService,
    private readonly attachments: PartnerAttachmentsService,
  ) {}

  async findAll(
    query: PartnerQueryDto,
    user: IAuthUser,
  ): Promise<PaginatedResult<IPartnerListItemView>> {
    const search = await this.searchFor(query, user);
    const [partners, total] = await (search || query.sort === EPartnerSort.Name
      ? this.readPageOfAll(query, search)
      : this.readPageByCode(query));
    return new PaginatedResult(
      partners.map((partner) => ({
        ...toPartnerView(partner),
        searchMatches: search?.matchesOf(partner.id) ?? [],
      })),
      total,
      query,
    );
  }

  /** A page the database orders and cuts by itself: without words, by code. */
  private readPageByCode(query: PartnerQueryDto) {
    const { skip, limit, direction = ESortDirection.Asc } = query;
    const where = toWhere(query, null);
    return this.prisma.$transaction([
      this.prisma.partner.findMany({
        where,
        select: PARTNER_VIEW_SELECT,
        skip,
        take: limit,
        orderBy: orderByCode(direction),
      }),
      this.prisma.partner.count({ where }),
    ]);
  }

  /**
   * A page cut here, out of every partner asked for: the words may find more partners than one
   * statement takes, and the names are put in order here, because the collation of the database
   * puts Đ and the accented letters after Z.
   */
  private async readPageOfAll(query: PartnerQueryDto, search: IPartnerSearch | null) {
    const { skip, limit, sort, direction } = query;
    const partners = await this.readAll(this.prisma, query, search);
    if (sort === EPartnerSort.Name) {
      const sign = direction === ESortDirection.Desc ? -1 : 1;
      // The sort is stable: partners of one name stay in the order of their codes, either way.
      partners.sort((a, b) => sign * VIETNAMESE_ORDER.compare(a.name, b.name));
    } else if (direction === ESortDirection.Desc) {
      partners.reverse();
    }
    const ids = partners.slice(skip, skip + limit).map(({ id }) => id);
    const page = await this.prisma.partner.findMany({
      where: { id: { in: ids }, ...LIVE_PARTNER },
      select: PARTNER_VIEW_SELECT,
    });
    page.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
    return [page, partners.length] as const;
  }

  /** Every partner of the filters and the search, in the order of the codes. */
  private async readAll(
    db: Prisma.TransactionClient,
    query: TPartnerExportQuery,
    search: IPartnerSearch | null,
  ): Promise<{ id: string; name: string }[]> {
    const partners = await db.partner.findMany({
      where: toWhere(query, search),
      select: { id: true, name: true },
      orderBy: orderByCode(ESortDirection.Asc),
    });
    if (!search) {
      return partners;
    }
    const found = new Set(search.ids);
    return partners.filter(({ id }) => found.has(id));
  }

  /**
   * UC 4.1 bước 3: what the words of the search find. The directory holds thousands of partners,
   * so the list filters on the ids found. `null` without words.
   */
  private async searchFor(
    { q, status, isMerged }: TPartnerExportQuery,
    user: IAuthUser,
  ): Promise<IPartnerSearch | null> {
    if (!q) {
      return null;
    }
    const withPrivateFields = await this.access.seesPrivateFields(user);
    const amongMerged = isMerged === true || status === EPartnerStatus.Merged;
    return this.search.find(q, { withPrivateFields, amongMerged });
  }

  /**
   * QT-36: the partners the list shows under these filters, "Ngày tạo" included, for "Xuất ra
   * Excel". A code is on one line, as MISA knows a partner by it. The code of a merged partner that
   * the one kept took over is on the line of the partner kept, and on none when the filters leave that
   * partner out. The export is a line of the audit log, with its filters and how many it held. An
   * administrator gets a person's tax code masked (QT-34 b).
   */
  async exportRows(
    query: PartnerExportQueryDto,
    actor: IAuthUser,
    context: IAuditContext,
  ): Promise<IPartnerExportRow[]> {
    const masksPersons = await this.access.isAdministrator(actor.id);
    const search = await this.searchFor(query, actor);
    return this.prisma.$transaction(async (tx) => {
      const asked = await this.readAll(tx, query, search);
      if (asked.length > PARTNER_EXPORT_MAX_ROWS) {
        throw new AppException(
          HttpStatus.UNPROCESSABLE_ENTITY,
          EApiErrorCode.PartnerExportTooLarge,
          `More than ${PARTNER_EXPORT_MAX_ROWS} partners match the filters`,
        );
      }
      const found = await tx.partner.findMany({
        where: { id: { in: asked.map(({ id }) => id) }, ...LIVE_PARTNER },
        select: { ...PARTNER_EXPORT_SELECT, mergedInto: { select: { code: true } } },
        orderBy: orderByCode(ESortDirection.Asc),
      });
      const rows = found.flatMap(({ mergedInto, groups, taxCode, ...partner }, index) => {
        const isRepeated = partner.code === found[index - 1]?.code;
        if (isRepeated || partner.code === mergedInto?.code) return [];
        return {
          ...partner,
          taxCode:
            masksPersons && taxCode !== null ? maskPersonNumber(partner.kind, taxCode) : taxCode,
          groups: groups.map(({ group }) => group),
        };
      });
      await this.audit.record(
        tx,
        context,
        partnerAuditEntry(EAuditAction.Export, EAuditObjectType.Partner, null, {
          after: { filters: { ...query }, rowCount: rows.length },
        }),
      );
      return rows;
    });
  }

  /** The companies a partner can stand for: the active ones (QT-06), by code. */
  findInternalCompanies(): Promise<ICodedRef[]> {
    return this.prisma.company.findMany({
      where: { status: ECompanyStatus.Active },
      select: { id: true, code: true, name: true },
      orderBy: { code: 'asc' },
    });
  }

  async findOne(id: string): Promise<IPartnerView> {
    const partner = await this.prisma.partner.findUnique({
      where: { id, ...LIVE_PARTNER },
      select: PARTNER_VIEW_SELECT,
    });
    if (!partner) {
      throw await missingPartnerError(this.prisma, id);
    }
    return toPartnerView(partner);
  }

  /**
   * The unique index decides a taken code, so two requests for one code cannot both succeed; an
   * old code is read first (QT-01). Without a code the partner is given the next one (QT-02), and
   * tries again when a partner saved at the same moment took it. Serializable because the groups
   * and the company are read before the partner is written. The answer to the duplicate dialog is
   * written with the partner (QT-22 e, f), and the suggestions it leaves waiting are answered.
   */
  async create(
    {
      code,
      groupIds = [],
      notDuplicateOfIds = [],
      source = EPartnerSource.Manual,
      ...fields
    }: CreatePartnerDto,
    actor: IAuthUser,
    context: IAuditContext,
  ): Promise<ISavedPartnerView> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.prisma.serializable(async (tx) => {
          if (code && (await isPartnerCodeTaken(tx, code))) {
            throw partnerCodeTakenError(code);
          }
          const partner = await insertPartner(
            tx,
            {
              code: code || (await nextPartnerAutoCode(tx)),
              groupIds,
              fields,
              source,
            },
            actor.id,
          );
          const createdMergeSuggestions = await this.duplicateHints.saveNotDuplicateOf(
            tx,
            partner.id,
            notDuplicateOfIds,
            actor,
          );
          await this.audit.partnerCreated(tx, context, partner.id);
          return { ...partner, createdMergeSuggestions };
        });
      } catch (error) {
        const codeGivenWasTaken = !code && uniqueViolationFields(error).includes('code');
        if (!codeGivenWasTaken || attempt === AUTO_CODE_ATTEMPTS) {
          throw toWriteError(error, code);
        }
      }
    }
  }

  /**
   * Whether `code` is taken (QT-01), to tell a user early. It holds the code for nobody: `create`
   * and the choice for an import row check it again in the transaction that writes the partner.
   */
  async checkCode(code: string): Promise<IPartnerCodeCheck> {
    return { code, isTaken: await isPartnerCodeTaken(this.prisma, code) };
  }

  /**
   * Serializable: the write depends on the status and the groups read just before it, and a
   * merge running at the same time must not be undone by it. Once saved, the partner is scanned
   * for duplicates (QT-23 b), and the suggestions the scan made are answered with it.
   */
  async update(
    id: string,
    dto: UpdatePartnerDto,
    actorId: string,
    context: IAuditContext,
  ): Promise<ISavedPartnerView> {
    const partner = await this.write(id, dto, actorId, context);
    return { ...partner, createdMergeSuggestions: await this.scanAfterEdit(id) };
  }

  /**
   * The suggestions the scan made, for the message after the edit (UC 4.2 luồng sửa bước 4). A
   * failed scan leaves the edit saved and tells of none: the nightly scan finds the pairs instead.
   */
  private async scanAfterEdit(id: string): Promise<IPartnerSaveMergeSuggestion[]> {
    try {
      return await this.duplicateScan.scanPartner(id);
    } catch (error) {
      this.logger.error(
        `The duplicate scan after an edit of partner ${id} failed`,
        error instanceof Error ? error.stack : String(error),
      );
      return [];
    }
  }

  private async write(
    id: string,
    { groupIds, expectedUpdatedAt, reason, ...fields }: UpdatePartnerDto,
    actorId: string,
    context: IAuditContext,
  ): Promise<IPartnerView> {
    const sentFrom = { expectedUpdatedAt, context };
    try {
      return await this.prisma.serializable(async (tx) => {
        const current = await tx.partner.findUnique({
          where: { id, ...LIVE_PARTNER },
          select: EDIT_SELECT,
        });
        if (!current) {
          return this.versions.refuseMissingPartner(tx, id, context);
        }
        if (current.status === EPartnerStatus.Merged) {
          throw await this.versions.mergedPartnerError(tx, id);
        }
        const memberOf = new Set(current.groups.map(({ groupId }) => groupId));
        const isSaved = isAlreadySaved(current, fields) && keepsGroups(memberOf, groupIds);
        const { status, ...formFields } = fields;
        // "Ngừng dùng" and "Dùng lại" send the status alone.
        if (status !== undefined && isLeftOut({ ...formFields, groupIds })) {
          await this.versions.assertPartnerMove(tx, current, status, sentFrom);
        } else {
          await this.versions.assertPartnerFresh(tx, current, sentFrom, isSaved);
        }
        if (isSaved) {
          return toPartnerView(
            await tx.partner.findUniqueOrThrow({ where: { id }, select: PARTNER_VIEW_SELECT }),
          );
        }
        const before = await this.audit.readPartner(tx, id);
        // A rule is checked when the request changes a field it reads: a partner saved before the
        // rule keeps its other fields editable.
        const next: IPartnerRuleFields & Pick<typeof current, 'name'> = {
          name: fields.name ?? current.name,
          kind: fields.kind ?? current.kind,
          isForeign: fields.isForeign ?? current.isForeign,
          taxCode: fields.taxCode === undefined ? current.taxCode : fields.taxCode,
          isCustomer: fields.isCustomer ?? current.isCustomer,
          isSupplier: fields.isSupplier ?? current.isSupplier,
        };
        if (fields.isCustomer !== undefined || fields.isSupplier !== undefined) {
          assertHasRole(next);
        }
        const hasTaxFields = [fields.kind, fields.isForeign, fields.taxCode].some(
          (value) => value !== undefined,
        );
        // QT-04 d: the tax code of "Khách lẻ" is not checked.
        if (hasTaxFields && !isWalkInPartner(current)) {
          assertTaxCode(next, current.taxCode === null);
        }
        // UC 4.2 S3a, S3b: the books know the partner by these, so the log keeps why they change
        // (QT-26 a, b).
        const needsReason =
          changesPartnerIdentity(current, next) && (await this.entries.hasPostedEntry(tx, id));
        const reasonLogged = needsReason
          ? requireText('reason', reason, PARTNER_UPDATE_REASON_MAX_LENGTH)
          : undefined;
        const droppedRole = findDroppedRole(current, next);
        if (droppedRole !== null) {
          await this.balances.assertRoleFree(tx, id, droppedRole, actorId);
        }
        const { internalCompanyId } = fields;
        if (internalCompanyId && internalCompanyId !== current.internalCompanyId) {
          await assertCompanyTakesPartners(tx, internalCompanyId);
        }
        // Only the groups the partner joins now must be active: it may stay in an inactive one.
        const joined = groupIds?.filter((groupId) => !memberOf.has(groupId)) ?? [];
        await assertGroupsTakeMembers(tx, joined);
        // Before the partner is written, whose view names its aliases.
        const oldNameEntries = needsReason
          ? await this.keepOldName(tx, id, { from: current.name, to: next.name }, actorId)
          : [];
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
        await this.audit.partnerChanged(tx, context, id, before, reasonLogged);
        await this.audit.record(tx, context, oldNameEntries);
        return toPartnerView(partner);
      });
    } catch (error) {
      throw toWriteError(error);
    }
  }

  /**
   * QT-26 c: the name a partner in the books had stays one of its aliases, of the source nobody
   * takes off. The same name kept by "Dùng đối tác này" before gives way to it. A new name that
   * differs by its case and spaces alone keeps nothing: the partner still carries that name. Answers
   * the lines of the log.
   */
  private async keepOldName(
    tx: Prisma.TransactionClient,
    partnerId: string,
    { from, to }: { from: string; to: string },
    actorId: string,
  ): Promise<IAuditEntry[]> {
    const nameKey = normalizePartnerNameKey(from);
    if (nameKey === normalizePartnerNameKey(to)) {
      return [];
    }
    const kept = await tx.partnerAlias.findUnique({
      where: { partnerId_nameKey: { partnerId, nameKey } },
      select: { id: true, name: true, source: true },
    });
    if (kept && kept.source !== EPartnerAliasSource.Used) {
      return [];
    }
    const entries: IAuditEntry[] = [];
    if (kept) {
      await tx.partnerAlias.delete({ where: { id: kept.id } });
      entries.push(
        partnerAuditEntry(EAuditAction.Delete, EAuditObjectType.PartnerAlias, kept.id, {
          before: { partnerId, name: kept.name },
        }),
      );
    }
    const alias = await tx.partnerAlias.create({
      data: {
        partnerId,
        name: from,
        nameKey,
        source: EPartnerAliasSource.Renamed,
        createdById: actorId,
      },
      select: { id: true },
    });
    entries.push(
      partnerAuditEntry(EAuditAction.Create, EAuditObjectType.PartnerAlias, alias.id, {
        after: { partnerId, name: from },
      }),
    );
    return entries;
  }

  /**
   * QT-22 b: "Dùng đối tác này" keeps the name typed as an alias, unless the partner already
   * carries it by its "tên chuẩn hóa" (the import card does the same). The unique index on the
   * partner and the name key keeps a name once when two requests add it together. A partner stopped
   * since it was offered keeps nothing: it is used again first (QT-22 g). Serializable because the
   * status and the names are read first. Answers what it kept, for the message.
   */
  async addAlias(
    id: string,
    { name }: AddPartnerAliasDto,
    actorId: string,
    context: IAuditContext,
  ): Promise<IPartnerWithSavedAliasView> {
    const nameKey = normalizePartnerNameKey(name);
    return this.prisma.serializable(async (tx) => {
      const partner = await tx.partner.findUnique({
        where: { id, ...LIVE_PARTNER },
        select: { code: true, name: true, status: true, aliases: { select: { name: true } } },
      });
      if (!partner) {
        return this.versions.refuseMissingPartner(tx, id, context);
      }
      if (partner.status === EPartnerStatus.Merged) {
        throw await this.versions.mergedPartnerError(tx, id);
      }
      if (partner.status === EPartnerStatus.Inactive) {
        throw partnerInactiveError(partner.code);
      }
      let savedAlias: string | null = null;
      if (!carriesName([partner.name, ...partner.aliases.map((alias) => alias.name)], name)) {
        const { count } = await tx.partnerAlias.createMany({
          data: [{ partnerId: id, name, nameKey, createdById: actorId }],
          skipDuplicates: true,
        });
        if (count > 0) {
          const alias = await tx.partnerAlias.findFirstOrThrow({
            where: { partnerId: id, nameKey },
            select: { id: true },
          });
          await this.audit.record(
            tx,
            context,
            partnerAuditEntry(EAuditAction.Create, EAuditObjectType.PartnerAlias, alias.id, {
              after: { partnerId: id, name },
            }),
          );
          savedAlias = name;
        }
      }
      const saved = await tx.partner.findUniqueOrThrow({
        where: { id },
        select: PARTNER_VIEW_SELECT,
      });
      return { ...toPartnerView(saved), savedAlias };
    });
  }

  /**
   * QT-18: an alias removed, by the name the partner lists (case and spaces ignored). The Update
   * cell, which the controller checks. Only one kept by "Dùng đối tác này" (UC 4.3 step 5). Answers
   * with the partner, also when the caller sends it again.
   */
  async removeAlias(
    id: string,
    { name }: RemovePartnerAliasDto,
    actorId: string,
    context: IAuditContext,
  ): Promise<IPartnerView> {
    return this.prisma.serializable(async (tx) => {
      const partner = await tx.partner.findUnique({
        where: { id, ...LIVE_PARTNER },
        select: { status: true },
      });
      if (!partner) {
        return this.versions.refuseMissingPartner(tx, id, context);
      }
      if (partner.status === EPartnerStatus.Merged) {
        throw await this.versions.mergedPartnerError(tx, id);
      }
      const alias = await tx.partnerAlias.findFirst({
        where: { partnerId: id, nameKey: normalizePartnerNameKey(name) },
        select: { id: true, name: true, source: true },
      });
      if (!alias) {
        await this.versions.assertAliasRemovedByCaller(tx, id, name, context);
        return toPartnerView(
          await tx.partner.findUniqueOrThrow({ where: { id }, select: PARTNER_VIEW_SELECT }),
        );
      }
      if (alias.source !== EPartnerAliasSource.Used) {
        throw partnerAliasKeptError(alias.name);
      }
      await tx.partnerAlias.delete({ where: { id: alias.id } });
      const view = await tx.partner.update({
        where: { id },
        data: { updatedById: actorId },
        select: PARTNER_VIEW_SELECT,
      });
      await this.audit.record(tx, context, {
        action: EAuditAction.Delete,
        objectType: EAuditObjectType.PartnerAlias,
        module: EAuditModule.Fin03,
        objectId: alias.id,
        companyId: null,
        before: { partnerId: id, name: alias.name },
        after: null,
      });
      return toPartnerView(view);
    });
  }

  /**
   * UC 4.3 step 7: an old code taken off, for the Update cell, which the controller checks. Only the
   * code of an Excel row, kept by a "Dùng đối tác này" chosen by mistake: no partner ever carried it,
   * so a new one may have it from then on (QT-01). Answers with the partner, also when the caller
   * sends it again.
   */
  async removeOldCode(
    id: string,
    { code }: RemovePartnerOldCodeDto,
    actorId: string,
    context: IAuditContext,
  ): Promise<IPartnerView> {
    return this.prisma.serializable(async (tx) => {
      const partner = await tx.partner.findUnique({
        where: { id, ...LIVE_PARTNER },
        select: { ...OLD_CODE_SOURCES_SELECT, status: true },
      });
      if (!partner) {
        return this.versions.refuseMissingPartner(tx, id, context);
      }
      if (partner.status === EPartnerStatus.Merged) {
        throw await this.versions.mergedPartnerError(tx, id);
      }
      const oldCode = composeOldCodes(partner).find((one) => one.code === code);
      if (!oldCode) {
        await this.versions.assertOldCodeRemovedByCaller(tx, id, code, context);
        return toPartnerView(
          await tx.partner.findUniqueOrThrow({ where: { id }, select: PARTNER_VIEW_SELECT }),
        );
      }
      if (oldCode.codeChangeId !== null || oldCode.mergedPartner !== null) {
        throw partnerOldCodeKeptError(code);
      }
      await tx.partnerImportedCode.update({ where: { code }, data: { removedAt: new Date() } });
      const view = await tx.partner.update({
        where: { id },
        data: { updatedById: actorId },
        select: PARTNER_VIEW_SELECT,
      });
      await this.audit.record(
        tx,
        context,
        partnerAuditEntry(EAuditAction.Update, EAuditObjectType.Partner, id, {
          before: { oldCode: code },
          after: { oldCode: null },
        }),
      );
      return toPartnerView(view);
    });
  }

  /**
   * UC 4.8 steps 3 and 4, QT-12. That it is "Khách lẻ" (3d), then an entry that names the partner
   * (3a), then a project it is the customer of (3f), then a confirmed merge (3b) keep it from
   * deletion: the first one is told.
   * What goes with it: its bank accounts, its settings at each company, aliases and group
   * memberships (step 3, QT-20 c), its links to files, which stay in the store, and its merge
   * suggestions waiting or rejected, which hold its remembered pairs (QT-12 c). A code change waiting
   * is rejected and its submitter told. The row stays, its contact details cleared, to hold its codes
   * (QT-12 d).
   * Serializable: what is checked is read first, and an error undoes all of it (4a).
   */
  async remove(id: string, actorId: string, context: IAuditContext): Promise<void> {
    const noticeIds = await this.prisma.serializable(async (tx) => {
      const partner = await tx.partner.findUnique({
        where: { id, ...LIVE_PARTNER },
        select: DELETION_SELECT,
      });
      if (!partner) {
        await this.versions.assertPartnerDeletedByCaller(tx, id, context);
        return [];
      }
      if (partner.status === EPartnerStatus.Merged) {
        throw await this.versions.mergedPartnerError(tx, id);
      }
      if (isWalkInPartner(partner)) {
        throw partnerIsWalkInError();
      }
      // A draft saved while this runs may still name the partner: posting refuses a deleted one.
      const entryCount = await this.entries.countEntries(tx, id);
      if (entryCount > 0) {
        throw partnerHasEntriesError(entryCount);
      }
      if (await this.projectCustomers.isCustomer(tx, id)) {
        throw partnerIsProjectCustomerError();
      }
      const confirmedMerges = await tx.partnerMergeSuggestion.count({
        where: {
          status: EPartnerMergeSuggestionStatus.Merged,
          OR: [{ firstPartnerId: id }, { secondPartnerId: id }],
        },
      });
      // QT-13.5: a partner merged into one merged into this one points at this one.
      const mergedInto = await tx.partner.count({ where: { mergedIntoId: id } });
      if (confirmedMerges > 0 || mergedInto > 0) {
        throw partnerInConfirmedMergeError();
      }
      await tx.partnerBankAccount.deleteMany({ where: { partnerId: id } });
      await tx.partnerCompanySetting.deleteMany({ where: { partnerId: id } });
      await tx.partnerAlias.deleteMany({ where: { partnerId: id } });
      await tx.partnerGroupMember.deleteMany({ where: { partnerId: id } });
      const removedFiles = await this.attachments.removeAll(tx, id);
      await tx.partnerMergeSuggestion.deleteMany({
        where: {
          status: { not: EPartnerMergeSuggestionStatus.Merged },
          OR: [{ firstPartnerId: id }, { secondPartnerId: id }],
        },
      });
      const deletedAt = new Date();
      const waitingChanges = await tx.partnerCodeChange.findMany({
        where: { partnerId: id, status: EPartnerCodeChangeStatus.Pending },
        select: CODE_CHANGE_NOTICE_SELECT,
      });
      await tx.partnerCodeChange.updateMany({
        where: { partnerId: id, status: EPartnerCodeChangeStatus.Pending },
        data: { status: EPartnerCodeChangeStatus.Rejected, closedAt: deletedAt },
      });
      await tx.partner.update({
        where: { id },
        data: {
          deletedAt,
          updatedById: actorId,
          identityNo: null,
          address: null,
          phone: null,
          email: null,
          contactName: null,
          note: null,
          // An individual's tax code is personal data; an organization's is not.
          ...(partner.kind === EPartnerKind.Individual ? { taxCode: null } : {}),
        },
      });
      const { aliases, bankAccounts, companySettings, groups, taxCode, ...fields } = partner;
      // The requests closed with it, as a person rejecting them would leave them; then its files, a
      // line each (FIN-21, "Nhật ký của việc trên tệp").
      await this.audit.record(tx, context, [
        ...waitingChanges.map((change) =>
          partnerAuditEntry(EAuditAction.Update, EAuditObjectType.PartnerCodeChange, change.id, {
            companyId: change.approverCompanyId,
            before: { status: EPartnerCodeChangeStatus.Pending },
            after: { status: EPartnerCodeChangeStatus.Rejected, reason: PARTNER_DELETED_REASON },
          }),
        ),
        ...removedFiles,
      ]);
      await this.audit.record(tx, context, {
        action: EAuditAction.Delete,
        objectType: EAuditObjectType.Partner,
        module: EAuditModule.Fin03,
        objectId: id,
        companyId: null,
        before: {
          ...fields,
          ...auditTaxCode(fields.kind, taxCode),
          aliases: aliases.map(({ name }) => name),
          bankAccounts,
          companySettings: companySettings.map(toSettingAuditValues),
          groupIds: groups.map(({ groupId }) => groupId),
        },
        after: null,
      });
      return this.codeChangeNotices.recordRejected(tx, waitingChanges, PARTNER_DELETED_REASON);
    });
    this.codeChangeNotices.dispatch(noticeIds);
  }

  /**
   * QT-34 b: "Hiện", for the Update cell; an administrator never (the guard). Each reveal is a
   * line of the log, without the numbers it showed.
   */
  async reveal(id: string, context: IAuditContext): Promise<IPartnerRevealedNumbers> {
    return this.prisma.$transaction(async (tx) => {
      const partner = await tx.partner.findUnique({
        where: { id, ...LIVE_PARTNER },
        select: {
          identityNo: true,
          otherIdentityNos: true,
          taxCode: true,
          bankAccounts: {
            select: { id: true, accountNo: true },
            orderBy: PARTNER_BANK_ACCOUNT_ORDER,
          },
        },
      });
      if (!partner) {
        return this.versions.refuseMissingPartner(tx, id, context);
      }
      await this.audit.record(
        tx,
        context,
        partnerAuditEntry(EAuditAction.Reveal, EAuditObjectType.Partner, id, {
          after: { fields: ['identityNo', 'otherIdentityNos', 'taxCode', 'accountNo'] },
        }),
      );
      return partner;
    });
  }
}
