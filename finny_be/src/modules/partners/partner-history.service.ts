import {
  composePermissionCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EPartnerKind,
  EPartnerMergeSuggestionStatus,
  EPermissionAction,
  IPartnerHistoryEntry,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PiiCipherService } from '../../common/crypto/pii-cipher.service';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { displayCompanyName } from '../../common/rules/company-name';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { RecordHistoryQueryDto } from '../audit-log/dto/record-history-query.dto';
import { composeHistoryRange, valuesOf } from '../audit-log/record-history.rules';
import { findImportOrigin, IMPORT_ORIGIN_SELECT } from './partner-details.rules';
import { missingPartnerError } from './partner-errors';
import {
  collectPartnerHistoryReferences,
  IPartnerHistoryLine,
  IPartnerHistoryPage,
  IPartnerHistoryReferences,
  IPartnerKindChange,
  toPartnerHistoryEntry,
} from './partner-history.rules';
import { LIVE_PARTNER } from './partner-scope';

const VIEW_PARTNERS = composePermissionCode(EAuditModule.Fin03, EPermissionAction.View);

const {
  Partner,
  PartnerAlias,
  PartnerAttachment,
  PartnerBankAccount,
  PartnerCompanySetting,
  PartnerGroup,
  PartnerMergeSuggestion,
} = EAuditObjectType;

/** What changes data: a number shown, a refusal and an export do not (FIN-21 UC-03 step 1). */
const CHANGES = [EAuditAction.Create, EAuditAction.Update, EAuditAction.Delete];

/** The records of the partner that its page shows. A child deleted since is only in the log. */
const CHILDREN_SELECT = {
  bankAccounts: { select: { id: true } },
  aliases: { select: { id: true } },
  companySettings: { select: { id: true } },
  attachments: { select: { id: true } },
} as const satisfies Prisma.PartnerSelect;

const CODED_SELECT = { id: true, code: true, name: true } as const;

const nameCoded = (
  records: readonly { id: string; code: string; name: string }[],
): Map<string, string> => new Map(records.map(({ id, code, name }) => [id, `${code} ${name}`]));

/**
 * The records of a partner the log knows of, those deleted since among them. Read by the index
 * `audit_logs_partner_child_idx`, which has the same expression and the same kinds of record: they
 * are written out for the two to match, or every opening of the page reads the whole log.
 */
export const composeLoggedChildrenQuery = (partnerId: string): Prisma.Sql => Prisma.sql`
  SELECT DISTINCT "objectId" FROM "audit_logs"
  WHERE "objectType" IN (
      'PARTNER_BANK_ACCOUNT', 'PARTNER_ALIAS', 'PARTNER_COMPANY_SETTING', 'PARTNER_ATTACHMENT'
    )
    AND COALESCE("after" ->> 'partnerId', "before" ->> 'partnerId') = ${partnerId}
    AND "objectId" IS NOT NULL`;

/**
 * "Lịch sử thay đổi" of a partner (FIN-03 UC 4.3 step 3, FIN-21 UC-03): its own lines of the audit
 * log, those of the records its page shows, and the merges into it. A code change request is not
 * there: the new code is, as an edit of the partner once it is approved.
 */
@Injectable()
export class PartnerHistoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionsService,
    private readonly cipher: PiiCipherService,
  ) {}

  /** A line gives one row, so the pages are cut by the database. */
  async findPage(
    id: string,
    user: IAuthUser,
    { page, limit, skip, from, to, upTo }: RecordHistoryQueryDto,
  ): Promise<PaginatedResult<IPartnerHistoryEntry>> {
    const partner = await this.prisma.partner.findUnique({
      where: { id, ...LIVE_PARTNER },
      select: { kind: true, ...IMPORT_ORIGIN_SELECT, ...CHILDREN_SELECT },
    });
    if (!partner) {
      throw await missingPartnerError(this.prisma, id);
    }
    const children = [
      ...partner.bankAccounts,
      ...partner.aliases,
      ...partner.companySettings,
      ...partner.attachments,
    ];
    const where = {
      OR: await this.linesOf(
        id,
        children.map((child) => child.id),
      ),
      occurredAt: composeHistoryRange(from, to),
      seq: upTo ? { lte: Number.parseInt(upTo, 10) } : undefined,
    } satisfies Prisma.AuditLogWhereInput;
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { seq: 'desc' },
        skip,
        take: limit,
        select: {
          seq: true,
          occurredAt: true,
          companyId: true,
          action: true,
          objectType: true,
          objectId: true,
          before: true,
          after: true,
          actor: { select: { name: true } },
          runBy: true,
        },
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    const lines = rows.map(({ actor, runBy, ...line }) => ({
      ...line,
      actorName: actor?.name ?? runBy,
    }));
    const historyPage: IPartnerHistoryPage = {
      kind: partner.kind,
      importName: findImportOrigin(partner)?.name ?? null,
      ...(await this.readContext(id, user, lines)),
    };
    return new PaginatedResult(
      lines.map((line) => toPartnerHistoryEntry(line, historyPage)),
      total,
      { page, limit },
    );
  }

  private async linesOf(id: string, childIds: string[]): Promise<Prisma.AuditLogWhereInput[]> {
    const merges = await this.prisma.partnerMergeSuggestion.findMany({
      where: { keptPartnerId: id, status: EPartnerMergeSuggestionStatus.Merged },
      select: { id: true },
    });
    return [
      { objectType: Partner, objectId: id, action: { in: CHANGES } },
      {
        objectType: {
          in: [PartnerBankAccount, PartnerAlias, PartnerCompanySetting, PartnerAttachment],
        },
        objectId: { in: [...new Set([...childIds, ...(await this.findLoggedChildIds(id))])] },
        action: { in: CHANGES },
      },
      {
        objectType: PartnerMergeSuggestion,
        objectId: { in: merges.map((merge) => merge.id) },
        action: EAuditAction.Approve,
      },
    ];
  }

  private async findLoggedChildIds(partnerId: string): Promise<string[]> {
    const rows = await this.prisma.$queryRaw<{ objectId: string }[]>(
      composeLoggedChildrenQuery(partnerId),
    );
    return rows.map(({ objectId }) => objectId);
  }

  private async readContext(
    partnerId: string,
    user: IAuthUser,
    lines: IPartnerHistoryLine[],
  ): Promise<Omit<IPartnerHistoryPage, 'kind' | 'importName'>> {
    const { ids, accountIds } = collectPartnerHistoryReferences(lines);
    const [kindChanges, names, accountNos, viewed] = await Promise.all([
      this.findKindChanges(partnerId),
      this.findNames(ids),
      this.findAccountNos(accountIds),
      this.permissions.findCompaniesWithCell(this.prisma, [user.id], VIEW_PARTNERS),
    ]);
    return {
      decrypt: (stored) => this.cipher.decrypt(stored),
      kindChanges,
      names,
      accountNos,
      viewedCompanyIds: viewed.get(user.id) ?? new Set(),
    };
  }

  /** An update holds the kind only if it changed it: from a person, or into one. */
  private async findKindChanges(partnerId: string): Promise<IPartnerKindChange[]> {
    const person = { path: ['kind'], equals: EPartnerKind.Individual };
    const lines = await this.prisma.auditLog.findMany({
      where: {
        objectType: Partner,
        objectId: partnerId,
        action: EAuditAction.Update,
        OR: [{ before: person }, { after: person }],
      },
      orderBy: { seq: 'asc' },
      select: { seq: true, before: true },
    });
    return lines.map(({ seq, before }) => ({
      seq,
      from:
        valuesOf(before).kind === EPartnerKind.Individual
          ? EPartnerKind.Individual
          : EPartnerKind.Organization,
    }));
  }

  private async findNames(
    ids: IPartnerHistoryReferences['ids'],
  ): Promise<IPartnerHistoryPage['names']> {
    const [partners, companies, groups, banks, files] = await Promise.all([
      this.prisma.partner.findMany({ where: { id: { in: ids.PARTNER } }, select: CODED_SELECT }),
      this.prisma.company.findMany({
        where: { id: { in: ids.COMPANY } },
        select: { id: true, name: true, shortName: true },
      }),
      this.findGroups(ids.GROUP),
      this.prisma.bank.findMany({
        where: { id: { in: ids.BANK } },
        select: { id: true, shortName: true },
      }),
      this.prisma.storedFile.findMany({
        where: { id: { in: ids.FILE } },
        select: { id: true, fileName: true },
      }),
    ]);
    return {
      PARTNER: nameCoded(partners),
      COMPANY: new Map(companies.map((company) => [company.id, displayCompanyName(company)])),
      GROUP: nameCoded(groups),
      BANK: new Map(banks.map(({ id, shortName }) => [id, shortName])),
      FILE: new Map(files.map(({ id, fileName }) => [id, fileName])),
    };
  }

  /** A group deleted since is named as its last line says. */
  private async findGroups(ids: string[]): Promise<{ id: string; code: string; name: string }[]> {
    const groups = await this.prisma.partnerGroup.findMany({
      where: { id: { in: ids } },
      select: CODED_SELECT,
    });
    const deleted = await this.findDeleted(PartnerGroup, ids, groups);
    return [
      ...groups,
      ...deleted.map(({ id, values }) => ({
        id,
        code: String(values.code),
        name: String(values.name),
      })),
    ];
  }

  private async findAccountNos(ids: string[]): Promise<Map<string, string>> {
    const accounts = await this.prisma.partnerBankAccount.findMany({
      where: { id: { in: ids } },
      select: { id: true, accountNo: true },
    });
    const deleted = await this.findDeleted(PartnerBankAccount, ids, accounts);
    return new Map([
      ...accounts.map(({ id, accountNo }) => [id, accountNo] as const),
      ...deleted.map(
        ({ id, values }) => [id, this.cipher.decrypt(String(values.accountNo))] as const,
      ),
    ]);
  }

  /** What the log kept of the records of `ids` that are not among those found. */
  private async findDeleted(
    objectType: EAuditObjectType,
    ids: string[],
    found: readonly { id: string }[],
  ): Promise<{ id: string; values: Record<string, unknown> }[]> {
    const missing = ids.filter((id) => !found.some((record) => record.id === id));
    if (missing.length === 0) {
      return [];
    }
    const lines = await this.prisma.auditLog.findMany({
      where: { objectType, action: EAuditAction.Delete, objectId: { in: missing } },
      select: { objectId: true, before: true },
    });
    return lines.map(({ objectId, before }) => ({ id: objectId ?? '', values: valuesOf(before) }));
  }
}
