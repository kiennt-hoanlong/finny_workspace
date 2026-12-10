import { EPartnerImportRowReason } from '@finny/shared';
import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { PartnerImportStatus, Prisma } from '@prisma/client';
import { uniqueViolationFields } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { composeImportAuditContext, PartnerAuditService } from './partner-audit.service';
import { findDuplicateSuggestions, PartnerNameIndex } from './partner-duplicates';
import {
  checkRowAgainstDirectory,
  createImportedPartner,
  importedOutcome,
  IRowOutcome,
  isRowOutcome,
  isWaitingInEarlierImport,
  pendingOutcome,
  rowReason,
  skippedOutcome,
  toDuplicateProbe,
  toRowData,
} from './partner-import.rows';
import { toImportCells } from './partner-import.view';

const { PENDING, PROCESSING, COMPLETED, FAILED } = PartnerImportStatus;

/** Rows read at a time: an import holds up to 5000. */
const ROW_BATCH = 200;
/** A code given to a row can be taken by a partner saved at the same moment: try the next one. */
const AUTO_CODE_ATTEMPTS = 5;

interface IImportRun {
  id: string;
  createdAt: Date;
  actorId: string;
  names: PartnerNameIndex;
}

/** Another server checked the row first: nothing is written. */
class RowAlreadyChecked extends Error {}

/**
 * Checks the rows of the imports waiting, oldest import first, one row at a time (UC 4.6 steps 3
 * to 5), in this process. `POST /partner-imports` answers before the rows are checked and wakes
 * it; on start it takes up the imports a stop left waiting or running. Each row is one SERIALIZABLE
 * transaction that writes its result only while it has none, so a row is never checked twice.
 */
@Injectable()
export class PartnerImportRunner implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(PartnerImportRunner.name);
  private queue: Promise<void> = Promise.resolve();
  private isStopping = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: PartnerAuditService,
  ) {}

  onApplicationBootstrap(): void {
    this.wake();
  }

  /** Lets the row being checked finish; the import resumes at the next start. */
  async onModuleDestroy(): Promise<void> {
    this.isStopping = true;
    await this.queue;
  }

  /** Runs the imports waiting, behind the run already going. */
  wake(): void {
    this.queue = this.queue
      .then(() => this.runWaiting())
      .catch((error: unknown) => {
        this.logger.error(error instanceof Error ? error.stack : String(error));
      });
  }

  private async runWaiting(): Promise<void> {
    while (!this.isStopping) {
      const next = await this.prisma.partnerImport.findFirst({
        where: { status: { in: [PENDING, PROCESSING] } },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: { id: true },
      });
      if (!next) {
        return;
      }
      await this.run(next.id);
    }
  }

  /** UC 4.6: an error the rows did not cause stops the import there (3a). */
  private async run(importId: string): Promise<void> {
    const { count } = await this.prisma.partnerImport.updateMany({
      where: { id: importId, status: { in: [PENDING, PROCESSING] } },
      data: { status: PROCESSING },
    });
    if (count === 0) {
      return;
    }
    let rowNumber: number | null = null;
    try {
      const run = await this.startRun(importId);
      for (;;) {
        const rows = await this.prisma.partnerImportRow.findMany({
          where: { importId, result: null },
          orderBy: { rowNumber: 'asc' },
          take: ROW_BATCH,
          select: { id: true, rowNumber: true, cells: true },
        });
        if (rows.length === 0) {
          break;
        }
        for (const row of rows) {
          if (this.isStopping) {
            return;
          }
          rowNumber = row.rowNumber;
          await this.checkRow(run, row);
        }
      }
      await this.prisma.partnerImport.updateMany({
        where: { id: importId, status: PROCESSING },
        data: { status: COMPLETED },
      });
    } catch (error) {
      this.logger.error(error instanceof Error ? error.stack : String(error));
      const firstLeft = await this.prisma.partnerImportRow.findFirst({
        where: { importId, result: null },
        orderBy: { rowNumber: 'asc' },
        select: { rowNumber: true },
      });
      await this.prisma.partnerImport.updateMany({
        where: { id: importId, status: PROCESSING },
        data: { status: FAILED, failedAtRowNumber: rowNumber ?? firstLeft?.rowNumber ?? 1 },
      });
    }
  }

  private async startRun(importId: string): Promise<IImportRun> {
    const { createdAt, createdById } = await this.prisma.partnerImport.findUniqueOrThrow({
      where: { id: importId },
      select: { createdAt: true, createdById: true },
    });
    if (createdById === null) {
      throw new Error(`Import ${importId} has nobody to create its partners as`);
    }
    return {
      id: importId,
      createdAt,
      actorId: createdById,
      names: await PartnerNameIndex.load(this.prisma),
    };
  }

  private async checkRow(
    run: IImportRun,
    row: { id: string; cells: Prisma.JsonValue },
  ): Promise<void> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        const created = await this.prisma.serializable(async (tx) => {
          const { outcome, created } = await this.decide(tx, run, row.cells);
          const { count } = await tx.partnerImportRow.updateMany({
            where: { id: row.id, result: null },
            data: { ...toRowData(outcome), checkedAt: new Date() },
          });
          if (count === 0) {
            throw new RowAlreadyChecked();
          }
          return created;
        });
        if (created) {
          run.names.add(created.id, created.name);
        }
        return;
      } catch (error) {
        if (error instanceof RowAlreadyChecked) {
          return;
        }
        if (!uniqueViolationFields(error).includes('code') || attempt === AUTO_CODE_ATTEMPTS) {
          throw error;
        }
      }
    }
  }

  /** UC 4.6 step 4, in its order: the checks, the code, an earlier import, the duplicates. */
  private async decide(
    tx: Prisma.TransactionClient,
    run: IImportRun,
    cells: Prisma.JsonValue,
  ): Promise<{ outcome: IRowOutcome; created?: { id: string; name: string } }> {
    const entry = await checkRowAgainstDirectory(tx, toImportCells(cells));
    if (isRowOutcome(entry)) {
      return { outcome: entry };
    }
    if (await isWaitingInEarlierImport(tx, run.createdAt, entry)) {
      return {
        outcome: skippedOutcome(rowReason(EPartnerImportRowReason.PendingInEarlierImport)),
      };
    }
    const suggestions = await findDuplicateSuggestions(tx, toDuplicateProbe(entry), run.names);
    if (suggestions.length > 0) {
      return { outcome: pendingOutcome(entry, suggestions) };
    }
    const created = await createImportedPartner(tx, entry, run.actorId);
    // QT-18 "thêm": on behalf of the person who uploaded the file.
    await this.audit.partnerCreated(tx, composeImportAuditContext(run.id, run.actorId), created.id);
    return { outcome: importedOutcome(created.id, entry.code === null), created };
  }
}
