import { createHash } from 'node:crypto';
import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EJournalEntryStatus,
  EMisaExportSheet,
  EStoredFilePurpose,
  IMisaExport,
  IMisaExportInput,
} from '@finny/shared';
import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import writeXlsxFile from 'write-excel-file/node';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { PrismaService } from '../../database/prisma.service';
import { FileStorageService } from '../../storage/file-storage.service';
import { XLSX_CONTENT_TYPE } from './excel-response';
import { LEDGER_BATCH_TIMEOUT_MS, LedgerWriteService } from './ledger-write.service';
import { IMisaExportReading } from './misa-export-reader.service';
import { composeMisaFileName, composeMisaSheets } from './misa-export-workbook.rules';
import { misaExportErrors } from './misa-export.errors';
import { IMisaEntryState } from './misa-export.rules';
import { isSameState, MISA_EXPORT_SELECT, toMisaExport } from './misa-export.view';
import { IMisaMappingRule } from './misa-mapping.rules';
import { MisaRuleCatalogService } from './misa-rule-catalog.service';

type TTx = Prisma.TransactionClient;

/** Who exports, where, and with which key of `Idempotency-Key`. */
export interface IMisaExportRequest {
  companyId: string;
  userId: string;
  audit: IAuditContext;
  input: IMisaExportInput;
  idempotencyKey: string | null;
}

interface IStoredWorkbook {
  id: string;
  storageKey: string;
  fileName: string;
}

interface IExportedEntry {
  entry: IMisaEntryState;
  sheet: EMisaExportSheet;
}

/** The entries of the export: those on the first two sheets, then those only compared. */
const listExportedEntries = ({ plan, comparison }: IMisaExportReading): IExportedEntry[] => {
  const given = [
    ...plan.main.map(({ entry }) => ({ entry, sheet: EMisaExportSheet.Main })),
    ...plan.manual.map((entry) => ({ entry, sheet: EMisaExportSheet.Manual })),
  ];
  const givenIds = new Set(given.map(({ entry }) => entry.id));
  const compared = (comparison ?? [])
    .filter(({ entry }) => !givenIds.has(entry.id))
    .map(({ entry }) => ({ entry, sheet: EMisaExportSheet.CompareOnly }));
  return [...given, ...compared];
};

/**
 * QT-89 m: "Cần xuất lại" goes with an export that gives the entry as it is now, or that lists it
 * as cancelled. An amended entry only listed on the third sheet keeps it: MISA still has the old
 * figures.
 */
const isSettledBy = ({ entry, sheet }: IExportedEntry): boolean =>
  sheet !== EMisaExportSheet.CompareOnly || entry.status === EJournalEntryStatus.Cancelled;

/**
 * Makes an export out of a reading of the books (data-design 5.13): the file first, outside any
 * transaction, then its record with the books held, after a check that nothing read has changed.
 */
@Injectable()
export class MisaExportWriterService {
  private readonly logger = new Logger(MisaExportWriterService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerWriteService,
    private readonly storage: FileStorageService,
    private readonly mapping: MisaRuleCatalogService,
  ) {}

  /**
   * Answers `null`, with nothing kept, when another export of the company was made after the
   * reading: the file names earlier exports, so it has to be made again.
   */
  async write(
    request: IMisaExportRequest,
    reading: IMisaExportReading,
  ): Promise<IMisaExport | null> {
    const at = new Date();
    const file = await this.storeWorkbook(request, reading, at);
    let made: IMisaExport | null = null;
    try {
      made = await this.ledger.run(
        request.companyId,
        { audit: request.audit, timeoutMs: LEDGER_BATCH_TIMEOUT_MS },
        async (tx) => {
          const result = await this.record(tx, request, reading, file, at);
          return {
            result,
            auditEntries:
              result === null
                ? []
                : [
                    {
                      action: EAuditAction.Export,
                      objectType: EAuditObjectType.MisaExport,
                      module: EAuditModule.Fin13,
                      objectId: result.id,
                      companyId: request.companyId,
                      after: composeAuditSnapshot(result),
                    },
                  ],
          };
        },
      );
    } finally {
      if (made === null) {
        await this.discard(file);
      }
    }
    return made;
  }

  /** The file is kept without `attachedAt`: if this process dies here, the 02:00 job removes it. */
  private async storeWorkbook(
    { companyId, userId }: IMisaExportRequest,
    { companyCode, period, plan, comparison }: IMisaExportReading,
    at: Date,
  ): Promise<IStoredWorkbook> {
    const bytes = await writeXlsxFile(composeMisaSheets(plan, comparison)).toBuffer();
    const storageKey = await this.storage.save(bytes, EStoredFilePurpose.MisaExport);
    try {
      return await this.prisma.storedFile.create({
        data: {
          storageKey,
          fileName: composeMisaFileName(companyCode, period.startDate, at),
          contentType: XLSX_CONTENT_TYPE,
          sizeBytes: bytes.length,
          uploadedById: userId,
          companyId,
          purpose: EStoredFilePurpose.MisaExport,
          contentHash: createHash('sha256').update(bytes).digest('hex'),
        },
        select: { id: true, storageKey: true, fileName: true },
      });
    } catch (error) {
      // The bytes without their row would never be found again, nor removed.
      await this.storage.remove(storageKey);
      throw error;
    }
  }

  private async record(
    tx: TTx,
    { companyId, userId, input, idempotencyKey }: IMisaExportRequest,
    reading: IMisaExportReading,
    file: IStoredWorkbook,
    at: Date,
  ): Promise<IMisaExport | null> {
    const { plan, period, lastExportNo } = reading;
    const numbered = await tx.ledgerState.updateMany({
      where: { companyId, lastMisaExportNo: lastExportNo },
      data: { lastMisaExportNo: { increment: 1 } },
    });
    if (numbered.count === 0) {
      return null;
    }
    const exported = listExportedEntries(reading);
    const settledIds = exported
      .filter((item) => isSettledBy(item) && reading.flaggedIds.has(item.entry.id))
      .map(({ entry }) => entry.id);
    await this.ledger.lockEntries(tx, companyId, settledIds);
    await this.assertUnchanged(tx, companyId, reading.states);
    await this.mapping.markUsed(tx, plan.ruleIds, at);
    await this.assertSameMapping(tx, companyId, reading.rules);
    await this.attach(tx, file.id, at);
    const made = await tx.misaExport.create({
      data: {
        companyId,
        exportNo: lastExportNo + 1,
        periodId: period.id,
        onlyNew: input.onlyNew,
        entryCount: plan.entryCount,
        lineCount: plan.lineCount,
        manualEntryCount: plan.manual.length,
        storedFileId: file.id,
        exportedById: userId,
        exportedAt: at,
        idempotencyKey,
      },
      select: MISA_EXPORT_SELECT,
    });
    await tx.misaExportEntry.createMany({
      data: exported.map(({ entry, sheet }) => ({
        misaExportId: made.id,
        journalEntryId: entry.id,
        sheet,
        checksumAtExport: entry.checksum,
        statusAtExport: entry.status,
      })),
    });
    await tx.misaExportRule.createMany({
      data: plan.ruleIds.map((ruleId) => ({ misaExportId: made.id, ruleId })),
    });
    // Raw, to leave `updatedAt` alone: it says when someone last changed the entry (UC 4.5 4b). The
    // file gives the original, so MISA still lacks what was edited in its version.
    await tx.$executeRaw`
      UPDATE "journal_entries" e SET "needsMisaReexport" = false
      WHERE e."companyId" = ${companyId} AND e."id" = ANY(${settledIds}::text[])
        AND e."needsMisaReexport"
        AND NOT EXISTS (
          SELECT 1 FROM "misa_version_entries" m
          WHERE m."journalEntryId" = e."id" AND m."isEdited"
        )`;
    return toMisaExport(made);
  }

  /** With the books held nobody amends, cancels or reverses: what is the same now stays so. */
  private async assertUnchanged(
    tx: TTx,
    companyId: string,
    states: readonly IMisaEntryState[],
  ): Promise<void> {
    const rows = await tx.journalEntry.findMany({
      where: { companyId, id: { in: states.map(({ id }) => id) } },
      select: { id: true, status: true, checksum: true },
    });
    const now = new Map(rows.map((row) => [row.id, row]));
    const isSame = states.every((state) => {
      const row = now.get(state.id);
      return row !== undefined && isSameState(row, state);
    });
    if (!isSame) {
      throw misaExportErrors.stale();
    }
  }

  /** A rule edited, added or ended since the reading may send a line to another account. */
  private async assertSameMapping(
    tx: TTx,
    companyId: string,
    rules: readonly IMisaMappingRule[],
  ): Promise<void> {
    const now = await this.mapping.readRules(tx, companyId);
    if (JSON.stringify(now) !== JSON.stringify(rules)) {
      throw misaExportErrors.stale();
    }
  }

  private async attach(tx: TTx, storedFileId: string, at: Date): Promise<void> {
    const attached = await tx.storedFile.updateMany({
      where: { id: storedFileId, attachedAt: null },
      data: { attachedAt: at },
    });
    if (attached.count === 0) {
      throw misaExportErrors.stale();
    }
  }

  /**
   * Takes the file of an export that was not made away again. Only one no export holds: the answer
   * of a commit can be lost on its way back. A failure here is left to the 02:00 job.
   */
  private async discard({ id, storageKey }: IStoredWorkbook): Promise<void> {
    try {
      const removed = await this.prisma.storedFile.deleteMany({ where: { id, attachedAt: null } });
      if (removed.count > 0) {
        await this.storage.remove(storageKey);
      }
    } catch (error) {
      this.logger.warn(
        `File ${id} of an export not made is left behind: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}

const composeAuditSnapshot = ({
  exportNo,
  periodId,
  onlyNew,
  entryCount,
  lineCount,
  manualEntryCount,
  fileName,
}: IMisaExport) => ({
  exportNo,
  periodId,
  onlyNew,
  entryCount,
  lineCount,
  manualEntryCount,
  fileName,
});
