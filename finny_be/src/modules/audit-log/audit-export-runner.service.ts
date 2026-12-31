import {
  AUDIT_SHARED_COMPANY,
  AUDIT_SYSTEM_ACTOR,
  composePermissionCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EPermissionAction,
  hasPermission,
  IAuditLogQuery,
} from '@finny/shared';
import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { AuditExportStatus, Prisma } from '@prisma/client';
import { PiiCipherService } from '../../common/crypto/pii-cipher.service';
import { displayCompanyName } from '../../common/rules/company-name';
import { PrismaService } from '../../database/prisma.service';
import { AUDIT_EXPORT_FOLDER, FileStorageService } from '../../storage/file-storage.service';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditExportLimits } from './audit-export-limits';
import {
  composeExportFileName,
  composeExportHeadRows,
  composeExportRow,
  composeFilterLabels,
  IExportLine,
} from './audit-export-sheet.rules';
import { composeAuditLogConditions } from './audit-log-query.rules';
import { maskAuditValues } from './audit-log.rules';
import { findSubjectLabel } from './audit-subject.lookup';
import { XlsxStreamWriter } from './xlsx-stream-writer';

const VIEW_FIN21 = composePermissionCode(EAuditModule.Fin21, EPermissionAction.View);
const OBJECT_TYPES: ReadonlySet<string> = new Set(Object.values(EAuditObjectType));
const SHEET_NAME = 'Nhật ký truy cập';
/** The labels of old lines read while one file is written: enough for the records that repeat. */
const LABEL_CACHE_SIZE = 10_000;

/** A line as the file reads it: everything but its hash, with the names the screen shows. */
interface IExportDbRow {
  seq: number;
  occurredAt: Date;
  companyId: string | null;
  companyName: string | null;
  companyShortName: string | null;
  actorName: string | null;
  runBy: string | null;
  action: string;
  module: string | null;
  objectType: string;
  objectId: string | null;
  objectLabel: string | null;
  before: Prisma.JsonValue | null;
  after: Prisma.JsonValue | null;
  ip: string | null;
  userAgent: string | null;
  traceId: string | null;
  source: string;
}

interface IClaimedExport {
  id: string;
  requestedById: string;
  companyId: string;
  filter: Prisma.JsonValue;
  upToSeq: number;
}

/** What one export needs to know of who asked for it, read once when it starts. */
interface IExporter {
  where: Prisma.Sql;
  /** The cells held at a company; a shared line is judged at the working company. */
  findHeld: (companyId: string | null) => Promise<string[]>;
}

/**
 * Writes the files of the audit log exports, one at a time, in this process (FIN-21 UC-04 step 4).
 * The lines are read in batches by their number, newest first, and written straight into the
 * store, so neither the lines nor the file are ever held whole. An export left `RUNNING` by a
 * process that stopped is marked failed when the next one starts.
 */
@Injectable()
export class AuditExportRunnerService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AuditExportRunnerService.name);
  private working: Promise<void> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionsService,
    private readonly cipher: PiiCipherService,
    private readonly storage: FileStorageService,
    private readonly limits: AuditExportLimits,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.prisma.auditExport.updateMany({
      where: { status: AuditExportStatus.RUNNING },
      data: { status: AuditExportStatus.FAILED, finishedAt: new Date() },
    });
    this.wake();
  }

  /**
   * Starts writing the exports that wait, unless that is already going on. Nobody waits for it, so
   * nothing may come out of it: a failure here is logged, never left to end the process.
   */
  wake(): void {
    this.working ??= this.drain()
      .then(
        // An export asked for while the last look found none would wait for the next press.
        () => this.wakeIfWaiting(),
        // Not looked for again at once: a database that cannot be written to would be asked
        // without a pause. The next export asked for, or the next start, wakes the writer.
        (error: unknown) => {
          this.logger.error(
            `audit-export.drain ${error instanceof Error ? error.name : typeof error}`,
          );
          return false;
        },
      )
      .then((isWaiting) => {
        this.working = null;
        if (isWaiting) {
          this.wake();
        }
      });
  }

  private async wakeIfWaiting(): Promise<boolean> {
    try {
      const waiting = await this.prisma.auditExport.count({
        where: { status: AuditExportStatus.PENDING },
      });
      return waiting > 0;
    } catch {
      return false;
    }
  }

  /** For a test: resolves once no export waits or is written. */
  async idle(): Promise<void> {
    while (this.working) {
      await this.working;
    }
  }

  private async drain(): Promise<void> {
    for (;;) {
      const next = await this.claim();
      if (!next) {
        return;
      }
      await this.write(next);
    }
  }

  /** The oldest export that waits, taken by a conditional update so no other writer has it. */
  private async claim(): Promise<IClaimedExport | null> {
    for (;;) {
      const waiting = await this.prisma.auditExport.findFirst({
        where: { status: AuditExportStatus.PENDING },
        orderBy: { createdAt: 'asc' },
        select: { id: true, requestedById: true, companyId: true, filter: true, upToSeq: true },
      });
      if (!waiting) {
        return null;
      }
      const { count } = await this.prisma.auditExport.updateMany({
        where: { id: waiting.id, status: AuditExportStatus.PENDING },
        data: { status: AuditExportStatus.RUNNING, heartbeatAt: new Date() },
      });
      if (count > 0) {
        return waiting;
      }
    }
  }

  private async write(claimed: IClaimedExport): Promise<void> {
    let key: string | null = null;
    let writer: XlsxStreamWriter | null = null;
    try {
      const opened = this.storage.openWrite(AUDIT_EXPORT_FOLDER);
      key = opened.key;
      writer = new XlsxStreamWriter(opened.stream, SHEET_NAME);
      // Kept from the start: whatever becomes of this export, the 02:00 job finds its file.
      await this.keep(claimed.id, { storageKey: key, heartbeatAt: new Date() });
      const query = claimed.filter as IAuditLogQuery;
      const rowCount = await this.writeSheet(claimed, query, writer);
      // The store may take a while over the last bytes: the beat is fresh when that starts.
      await this.keep(claimed.id, { heartbeatAt: new Date() });
      await writer.finish();
      await this.keep(claimed.id, {
        status: AuditExportStatus.READY,
        rowCount,
        fileName: composeExportFileName(query),
        finishedAt: new Date(),
      });
    } catch (error) {
      // The message of a failure can quote values of the log: only what kind it is goes out.
      this.logger.error(
        `audit-export.failed ${claimed.id} ${error instanceof Error ? error.name : typeof error}`,
      );
      await writer?.abort();
      if (key !== null) {
        await this.storage.remove(key).catch(() => undefined);
      }
      await this.prisma.auditExport
        .updateMany({
          where: { id: claimed.id, status: AuditExportStatus.RUNNING },
          data: { status: AuditExportStatus.FAILED, finishedAt: new Date() },
        })
        .catch(() => undefined);
    }
  }

  /**
   * Writes to the export while it is still this writer's. One that was marked failed meanwhile,
   * its beat being too old, is given up: its file must not stay behind a row that says "failed".
   */
  private async keep(id: string, data: Prisma.AuditExportUpdateManyMutationInput): Promise<void> {
    const { count } = await this.prisma.auditExport.updateMany({
      where: { id, status: AuditExportStatus.RUNNING },
      data,
    });
    if (count === 0) {
      throw new Error('The export is no longer being written');
    }
  }

  /** Writes the head and every line; answers how many lines the file holds. */
  private async writeSheet(
    claimed: IClaimedExport,
    query: IAuditLogQuery,
    writer: XlsxStreamWriter,
  ): Promise<number> {
    const exporter = await this.readExporter(claimed, query);
    const [{ total, oldest, newest }] = await this.prisma.$queryRaw<
      [{ total: bigint; oldest: number | null; newest: number | null }]
    >`
      SELECT COUNT(*) AS "total", MIN(a."seq") AS "oldest", MAX(a."seq") AS "newest"
      FROM "audit_logs" a WHERE ${exporter.where}`;
    const rowCount = Number(total);
    if (rowCount === 0 || rowCount > this.limits.maxRows || oldest === null || newest === null) {
      throw new Error('The lines to export are not what was counted');
    }
    const head = composeExportHeadRows({
      filters: await this.readFilterLabels(query),
      exportedBy: await this.readExporterName(claimed.requestedById),
      exportedAt: new Date(),
      rowCount,
      minSeq: oldest,
      maxSeq: newest,
    });
    for (const row of head) {
      await writer.writeRow(row);
    }
    const written = await this.writeLines(claimed.id, exporter, newest, writer);
    // The head is written before the lines: a file that says another number than it holds is none.
    if (written !== rowCount) {
      throw new Error('The log changed while the file was written');
    }
    return rowCount;
  }

  private async writeLines(
    exportId: string,
    exporter: IExporter,
    newest: number,
    writer: XlsxStreamWriter,
  ): Promise<number> {
    const labels = new Map<string, string | null>();
    let written = 0;
    let below = newest + 1;
    for (;;) {
      const batch = await this.prisma.$queryRaw<IExportDbRow[]>`
        SELECT a."seq", a."occurredAt", a."companyId", c."name" AS "companyName",
          c."shortName" AS "companyShortName", u."name" AS "actorName", a."runBy", a."action",
          a."module", a."objectType", a."objectId", a."objectLabel", a."before", a."after",
          a."ip", a."userAgent", a."traceId", a."source"::text AS "source"
        FROM "audit_logs" a
        LEFT JOIN "companies" c ON c."id" = a."companyId"
        LEFT JOIN "users" u ON u."id" = a."actorId"
        WHERE ${exporter.where} AND a."seq" < ${below}
        ORDER BY a."seq" DESC
        LIMIT ${this.limits.batchSize}`;
      for (const row of batch) {
        await writer.writeRow(composeExportRow(await this.toLine(row, exporter, labels)));
      }
      written += batch.length;
      const last = batch.at(-1);
      if (!last || batch.length < this.limits.batchSize) {
        return written;
      }
      below = last.seq;
      await this.keep(exportId, { heartbeatAt: new Date() });
    }
  }

  /**
   * The lines whoever asked may see (QT-13), up to the line the dialog counted to, and whether
   * they may open the values of a line: its module viewed at the company of the line, or at the
   * working company for a shared line (A2, QT-11 a). A line that names no module shows its values
   * to every reader of the log, as on the screen (issue #135).
   */
  private async readExporter(claimed: IClaimedExport, query: IAuditLogQuery): Promise<IExporter> {
    const viewed = await this.permissions.findCompaniesWithCell(
      this.prisma,
      [claimed.requestedById],
      VIEW_FIN21,
    );
    const conditions = composeAuditLogConditions(query, [
      ...(viewed.get(claimed.requestedById) ?? []),
    ]);
    const held = new Map<string, Promise<string[]>>();
    return {
      where: Prisma.sql`${conditions} AND a."seq" <= ${claimed.upToSeq}`,
      findHeld: (companyId) => {
        const at = companyId ?? claimed.companyId;
        const known = held.get(at) ?? this.permissions.findHeld(claimed.requestedById, at);
        held.set(at, known);
        return known;
      },
    };
  }

  private async toLine(
    row: IExportDbRow,
    exporter: IExporter,
    labels: Map<string, string | null>,
  ): Promise<IExportLine> {
    const maySeeValues =
      row.module === null ||
      hasPermission(
        await exporter.findHeld(row.companyId),
        row.module as EAuditModule,
        EPermissionAction.View,
      );
    return {
      seq: row.seq,
      occurredAt: row.occurredAt,
      companyName:
        row.companyName === null
          ? null
          : displayCompanyName({ name: row.companyName, shortName: row.companyShortName }),
      actorName: row.actorName ?? row.runBy,
      action: row.action,
      module: row.module,
      objectType: row.objectType,
      objectLabel: row.objectLabel ?? (await this.findCurrentLabel(row, labels)),
      before: maySeeValues ? maskAuditValues(row.before, this.cipher) : null,
      after: maySeeValues ? maskAuditValues(row.after, this.cipher) : null,
      areValuesHidden: !maySeeValues,
      ip: row.ip,
      userAgent: row.userAgent,
      traceId: row.traceId,
      source: row.source,
    };
  }

  /** A line written before labels were kept shows the name its record has now, as on the screen. */
  private async findCurrentLabel(
    { objectType, objectId }: IExportDbRow,
    labels: Map<string, string | null>,
  ): Promise<string | null> {
    if (!objectId || !OBJECT_TYPES.has(objectType)) {
      return null;
    }
    const key = `${objectType}:${objectId}`;
    if (labels.has(key)) {
      return labels.get(key) ?? null;
    }
    const label = await findSubjectLabel(this.prisma, {
      action: EAuditAction.Update,
      objectType: objectType as EAuditObjectType,
      objectId,
    });
    if (labels.size < LABEL_CACHE_SIZE) {
      labels.set(key, label);
    }
    return label;
  }

  private async readFilterLabels(
    query: IAuditLogQuery,
  ): Promise<ReturnType<typeof composeFilterLabels>> {
    const { companyId, actorId } = query;
    const company =
      companyId && companyId !== AUDIT_SHARED_COMPANY
        ? await this.prisma.company.findUnique({
            where: { id: companyId },
            select: { name: true, shortName: true },
          })
        : null;
    const actor =
      actorId && actorId !== AUDIT_SYSTEM_ACTOR
        ? await this.prisma.user.findUnique({ where: { id: actorId }, select: { name: true } })
        : null;
    return composeFilterLabels(query, {
      companyName:
        companyId === AUDIT_SHARED_COMPANY
          ? 'Dùng chung'
          : company
            ? displayCompanyName(company)
            : undefined,
      actorName: actorId === AUDIT_SYSTEM_ACTOR ? 'Hệ thống' : actor?.name,
    });
  }

  private async readExporterName(userId: string): Promise<string> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { name: true },
    });
    return user.name;
  }
}
