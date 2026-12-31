import {
  AUDIT_OBJECT_TYPE_SORT_NAMES,
  composePermissionCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditRecordAccess,
  EPermissionAction,
  hasPermission,
  IAuditLogDetail,
  IAuditLogFilterOptions,
  IAuditLogQuery,
  IAuditLogRow,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, UserStatus } from '@prisma/client';
import { PiiCipherService } from '../../common/crypto/pii-cipher.service';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { displayCompanyName } from '../../common/rules/company-name';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import {
  assertAuditLogQuery,
  composeAuditLogConditions,
  composeAuditLogOrder,
} from './audit-log-query.rules';
import { findSubjectLabel, subjectExists } from './audit-subject.lookup';
import { composeAuditValueRows } from './audit-values.rules';

/** A line as the list query reads it. */
export interface IAuditLogDbRow {
  seq: number;
  occurredAt: Date;
  companyId: string | null;
  companyName: string | null;
  companyShortName: string | null;
  actorId: string | null;
  actorName: string | null;
  runBy: string | null;
  action: string;
  module: string | null;
  objectType: string;
  objectId: string | null;
  objectLabel: string | null;
}

type TPagedQuery = IAuditLogQuery & { page: number; limit: number };

/** Every column of a line but its hash, with the names of its actor and its company. */
const DETAIL_SELECT = {
  seq: true,
  occurredAt: true,
  companyId: true,
  relatedCompanyIds: true,
  actorId: true,
  runBy: true,
  action: true,
  module: true,
  objectType: true,
  objectId: true,
  objectLabel: true,
  before: true,
  after: true,
  ip: true,
  userAgent: true,
  traceId: true,
  source: true,
  actor: { select: { name: true } },
  company: { select: { name: true, shortName: true } },
} satisfies Prisma.AuditLogSelect;

/** `audit_logs.seq` is a 32-bit integer from 1 up: any other number is the number of no line. */
const isLineNumber = (seq: number): boolean =>
  Number.isInteger(seq) && seq >= 1 && seq <= 2_147_483_647;

const valuesOf = (stored: Prisma.JsonValue | null): Record<string, unknown> | null =>
  typeof stored === 'object' && stored !== null && !Array.isArray(stored) ? stored : null;

const VIEW_FIN21 = composePermissionCode(EAuditModule.Fin21, EPermissionAction.View);
const OBJECT_TYPES: ReadonlySet<string> = new Set(Object.values(EAuditObjectType));

/**
 * The screen "Nhật ký truy cập" (FIN-21 UC-02): reads only. A viewer sees the lines of the
 * companies where a role gives them the View cell of FIN-21, read again for each request, and the
 * lines shared by every company (A1, QT-10 c). The hash of a line is never selected.
 */
@Injectable()
export class AuditLogReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionsService,
    private readonly cipher: PiiCipherService,
  ) {}

  async findPage(user: IAuthUser, query: TPagedQuery): Promise<PaginatedResult<IAuditLogRow>> {
    assertAuditLogQuery(query);
    const where = composeAuditLogConditions(query, await this.findViewedCompanyIds(user.id));
    const rows = await this.prisma.$queryRaw<IAuditLogDbRow[]>`
      SELECT a."seq", a."occurredAt", a."companyId", c."name" AS "companyName",
        c."shortName" AS "companyShortName", a."actorId", u."name" AS "actorName", a."runBy",
        a."action", a."module", a."objectType", a."objectId", a."objectLabel"
      FROM "audit_logs" a
      LEFT JOIN "companies" c ON c."id" = a."companyId"
      LEFT JOIN "users" u ON u."id" = a."actorId"
      WHERE ${where}
      ORDER BY ${composeAuditLogOrder(query.sort, query.direction)}
      LIMIT ${query.limit} OFFSET ${(query.page - 1) * query.limit}`;
    const [{ total }] = await this.prisma.$queryRaw<[{ total: bigint }]>`
      SELECT COUNT(*) AS "total" FROM "audit_logs" a WHERE ${where}`;
    const items: IAuditLogRow[] = [];
    // One after the other: only the lines written before labels ask for a read each.
    for (const row of rows) {
      items.push(await this.toRow(row));
    }
    return new PaginatedResult(items, Number(total), query);
  }

  async findFilterOptions(user: IAuthUser): Promise<IAuditLogFilterOptions> {
    const viewedCompanyIds = await this.findViewedCompanyIds(user.id);
    const companies = await this.prisma.company.findMany({
      where: { id: { in: viewedCompanyIds } },
      orderBy: { code: 'asc' },
      select: { id: true, name: true, shortName: true },
    });
    // Who holds a role at those companies, or acted on their data: a person since removed from
    // them, or locked, can still be filtered by (decided by the owner, 30/12/2026).
    const actors = await this.prisma.$queryRaw<{ id: string; name: string; status: string }[]>`
      SELECT u."id", u."name", u."status"::text AS "status"
      FROM "users" u
      WHERE EXISTS (
          SELECT 1 FROM "user_company_roles" r
          WHERE r."userId" = u."id" AND r."companyId" = ANY(${viewedCompanyIds}))
        OR EXISTS (
          SELECT 1 FROM "audit_logs" a
          WHERE a."actorId" = u."id" AND a."companyId" = ANY(${viewedCompanyIds}))
      ORDER BY fold_search_text(u."name"), u."id"`;
    const kinds = await this.prisma.$queryRaw<{ objectType: string }[]>`
      SELECT t AS "objectType"
      FROM unnest(${Object.keys(AUDIT_OBJECT_TYPE_SORT_NAMES)}::text[]) AS t
      WHERE EXISTS (SELECT 1 FROM "audit_logs" a WHERE a."objectType" = t)`;
    return {
      companies: companies.map((company) => ({
        id: company.id,
        name: displayCompanyName(company),
      })),
      actors: actors.map(({ id, name, status }) => ({
        id,
        name,
        isLocked: status === UserStatus.LOCKED,
      })),
      objectTypes: kinds.map(({ objectType }) => objectType),
    };
  }

  /**
   * One line with everything it holds but its hash (UC-02 step 5). A line of a company the viewer
   * may not see answers like a line that does not exist (A1). The values before and after are for
   * whoever may View the module of the line, at the company of the line or, for a shared line, at
   * the working company (E5, QT-11 a); a line that names no module shows them to every reader of
   * the log (issue #135, choice A, until the BA answers).
   */
  async findOne(user: IAuthUser, seq: number): Promise<IAuditLogDetail> {
    const line = isLineNumber(seq)
      ? await this.prisma.auditLog.findUnique({ where: { seq }, select: DETAIL_SELECT })
      : null;
    const viewedCompanyIds = await this.findViewedCompanyIds(user.id);
    if (!line || (line.companyId !== null && !viewedCompanyIds.includes(line.companyId))) {
      throw new NotFoundException('No such line');
    }
    const maySeeModule =
      line.module === null ||
      hasPermission(
        await this.permissions.findHeld(user.id, line.companyId ?? user.activeCompanyId),
        line.module as EAuditModule,
        EPermissionAction.View,
      );
    const related = await this.prisma.company.findMany({
      where: { id: { in: line.relatedCompanyIds } },
      orderBy: { code: 'asc' },
      select: { name: true, shortName: true },
    });
    const { actor, company, before, after, ...fields } = line;
    return {
      ...(await this.toRow({
        ...fields,
        companyName: company?.name ?? null,
        companyShortName: company?.shortName ?? null,
        actorName: actor?.name ?? null,
      })),
      relatedCompanyNames: related.map(displayCompanyName),
      ip: line.ip,
      userAgent: line.userAgent,
      traceId: line.traceId,
      source: line.source,
      values: maySeeModule
        ? composeAuditValueRows(valuesOf(before), valuesOf(after), (stored) =>
            this.cipher.decrypt(stored),
          )
        : null,
      areValuesHidden: !maySeeModule,
      recordAccess: await this.findRecordAccess(line, maySeeModule),
    };
  }

  /** What "Mở bản ghi" does (UC-02 step 6, A3, A4). */
  private async findRecordAccess(
    {
      action,
      objectType,
      objectId,
    }: { action: string; objectType: string; objectId: string | null },
    maySeeModule: boolean,
  ): Promise<EAuditRecordAccess> {
    if (!objectId || !OBJECT_TYPES.has(objectType)) {
      return EAuditRecordAccess.None;
    }
    if (action === EAuditAction.Delete) {
      return EAuditRecordAccess.Deleted;
    }
    const exists = await subjectExists(this.prisma, objectType as EAuditObjectType, objectId);
    if (exists === null) {
      return EAuditRecordAccess.None;
    }
    if (!exists) {
      return EAuditRecordAccess.Deleted;
    }
    return maySeeModule ? EAuditRecordAccess.Open : EAuditRecordAccess.Forbidden;
  }

  /** The companies where a role of the viewer gives the View cell of FIN-21, as of this request. */
  private async findViewedCompanyIds(userId: string): Promise<string[]> {
    const held = await this.permissions.findCompaniesWithCell(this.prisma, [userId], VIEW_FIN21);
    return [...(held.get(userId) ?? [])];
  }

  private async toRow(row: IAuditLogDbRow): Promise<IAuditLogRow> {
    return {
      seq: row.seq,
      occurredAt: row.occurredAt.toISOString(),
      companyId: row.companyId,
      companyName:
        row.companyName === null
          ? null
          : displayCompanyName({ name: row.companyName, shortName: row.companyShortName }),
      actorId: row.actorId,
      actorName: row.actorName ?? row.runBy,
      action: row.action,
      module: row.module,
      objectType: row.objectType,
      objectId: row.objectId,
      objectLabel: row.objectLabel ?? (await this.findCurrentLabel(row)),
    };
  }

  /** A line written before labels were kept shows the name its record has now. */
  private findCurrentLabel({ objectType, objectId }: IAuditLogDbRow): Promise<string | null> {
    if (!OBJECT_TYPES.has(objectType)) {
      return Promise.resolve(null);
    }
    return findSubjectLabel(this.prisma, {
      action: EAuditAction.Update,
      objectType: objectType as EAuditObjectType,
      objectId,
    });
  }
}
