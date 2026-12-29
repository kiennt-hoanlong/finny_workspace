import {
  EDocumentNumberSource,
  EJournalEntryStatus,
  IJournalAttachmentInput,
  TMisaEntryInput,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fromDateColumn, toDateColumn } from '../../database/date-column';
import { EmployeePostingNameService } from './employee-posting-name.service';
import { JournalDraftWriterService, toLineColumns } from './journal-draft-writer.service';
import { IPreparedEntry, JournalEntryCheckService } from './journal-entry-check.service';
import { planLineChanges } from './journal-entry-draft.rules';
import { toSavedReferences } from './journal-entry-saved';
import { journalEntryErrors } from './journal-entry.errors';
import { LedgerCatalogService } from './ledger-catalog.service';
import {
  IMisaTarget,
  REOPENED,
  TMisaSavedEntry,
  TMisaSavedRow,
  toMisaSavedEntry,
} from './misa-version-content';
import { findMisaIssues, originalChangesOf } from './misa-version.rules';
import { uniqueIds } from './unique-ids';

type TTx = Prisma.TransactionClient;

/** What "Sửa" puts in place of the content an entry has in the MISA version (UC 4.18). */
@Injectable()
export class MisaVersionEditService {
  constructor(
    private readonly check: JournalEntryCheckService,
    private readonly catalog: LedgerCatalogService,
    private readonly drafts: JournalDraftWriterService,
    private readonly postingNames: EmployeePostingNameService,
  ) {}

  /** Bước 4 and 5, in the transaction that holds the entry. */
  async replaceContent(tx: TTx, target: IMisaTarget, entry: TMisaEntryInput): Promise<void> {
    const before = toMisaSavedEntry(target.row);
    await this.holdCatalogues(tx, target.row.companyId, entry.lines);
    const prepared = await this.prepare(tx, target.row, before, entry);
    await this.writeContent(tx, target, before, prepared);
    await this.writeFiles(tx, target, before, entry.attachments);
  }

  /**
   * The accounts, then the fund sources of the lines, FOR SHARE, as a posting holds them: FIN-02
   * holds one FOR UPDATE before it asks whether an entry names it (`CatalogueUsageService`). No
   * period is held: the entry stays in its own, which may be locked.
   */
  private async holdCatalogues(
    tx: TTx,
    companyId: string,
    lines: TMisaEntryInput['lines'],
  ): Promise<void> {
    await this.catalog.readAccounts(
      tx,
      companyId,
      uniqueIds(lines.map(({ accountId }) => accountId)),
      { lock: true },
    );
    await this.catalog.lockCashSources(
      tx,
      companyId,
      uniqueIds(lines.map(({ fundSourceId }) => fundSourceId)),
    );
  }

  /** Everything wrong at once. */
  private async prepare(
    tx: TTx,
    { companyId, reversesEntryId }: TMisaSavedRow,
    before: TMisaSavedEntry,
    entry: TMisaEntryInput,
  ): Promise<IPreparedEntry> {
    const prepared = await this.check.prepare(
      tx,
      companyId,
      {
        ...entry,
        // Every rate is on its line: that of a whole entry is none of the MISA version.
        exchangeRate: '1',
        documentNumberSource: EDocumentNumberSource.Manual,
        expectedDocumentNumber: null,
        templateId: null,
        cashFlowOverrides: [],
      },
      {
        entryId: before.id,
        origin: before.origin,
        // A reversal goes on accounts closed to entries made by hand (QT-68). What it turns around
        // is reversed by now, which is no fault of the edit.
        reversalOf:
          reversesEntryId === null
            ? null
            : { status: EJournalEntryStatus.Posted, entryNumber: null },
        savedLines: toSavedReferences(before),
        lockPeriodIds: null,
        attachedFileCount: entry.attachments.length,
      },
    );
    const { unknownIds } = planLineChanges(
      before.lines.map(({ id }) => id),
      prepared.lines,
    );
    if (unknownIds.length > 0) {
      throw journalEntryErrors.rejected(
        `lines: ${unknownIds.join(', ')} are not lines of this entry`,
      );
    }
    const issues = findMisaIssues(prepared.issues, {
      postingDate: prepared.header.postingDate,
      period: {
        startDate: fromDateColumn(before.period.startDate),
        endDate: fromDateColumn(before.period.endDate),
      },
      keepsDocumentType: prepared.header.documentTypeId === before.documentTypeId,
    });
    if (issues.length > 0) {
      throw journalEntryErrors.postBlocked(issues);
    }
    return prepared;
  }

  private async writeContent(
    tx: TTx,
    { row, actor }: IMisaTarget,
    before: TMisaSavedEntry,
    { header, lines, references, totalAmount }: IPreparedEntry,
  ): Promise<void> {
    const { documentDate, documentTypeId, documentNumber } = header;
    if (documentDate === null || documentTypeId === null || documentNumber === null) {
      throw new Error('An edit in the MISA version without its document passed the checks');
    }
    const { id, companyId } = row;
    const content = {
      ...REOPENED,
      originalChanges: originalChangesOf(row),
      isEdited: true,
      editedById: actor.actorId,
      editedAt: actor.at,
      postingDate: toDateColumn(header.postingDate),
      periodId: before.periodId,
      documentDate: toDateColumn(documentDate),
      documentTypeId,
      documentNumber,
      description: header.description,
      currencyCode: header.currencyCode,
      inputMode: header.inputMode,
      totalAmount,
    };
    await tx.misaVersionEntry.upsert({
      where: { journalEntryId: id },
      create: { journalEntryId: id, companyId, version: 1, ...content },
      update: { version: { increment: 1 }, ...content },
    });
    await tx.misaVersionLine.deleteMany({ where: { journalEntryId: id } });
    const old = new Map(before.lines.map((line) => [line.id, line]));
    const { partners, expenseItems } = references;
    const nameChanges = await this.postingNames.findLastChanges(
      tx,
      lines.map(({ employeeId }) => employeeId),
    );
    await tx.misaVersionLine.createMany({
      data: lines.map((line) => {
        const kept = line.id === undefined ? undefined : old.get(line.id);
        const partner = line.partnerId === null ? undefined : partners.get(line.partnerId);
        const item = line.expenseItemId === null ? undefined : expenseItems.get(line.expenseItemId);
        return {
          ...toLineColumns(line),
          journalEntryId: id,
          companyId,
          // What a line pointed to when posted stays as it was then (QT-05, QT-13, FIN-01 QT-21 l).
          partnerCodeAtPosting:
            kept !== undefined && kept.partnerId === line.partnerId
              ? kept.partnerCodeAtPosting
              : (partner?.code ?? null),
          deductibleAtPosting:
            kept !== undefined && kept.expenseItemId === line.expenseItemId
              ? kept.deductibleAtPosting
              : (item?.isDeductible ?? null),
          employeeNameLogSeq:
            kept !== undefined && kept.employeeId === line.employeeId
              ? kept.employeeNameLogSeq
              : (nameChanges.get(line.employeeId ?? '') ?? null),
        };
      }),
    });
  }

  /** The files sent, each still by whoever attached it; a new one is a file of the caller. */
  private async writeFiles(
    tx: TTx,
    { row: { id, companyId }, actor }: IMisaTarget,
    before: TMisaSavedEntry,
    inputs: readonly IJournalAttachmentInput[],
  ): Promise<void> {
    if (new Set(inputs.map(({ storedFileId }) => storedFileId)).size !== inputs.length) {
      throw journalEntryErrors.rejected('attachments: a file is sent twice');
    }
    const old = new Map(before.attachments.map((file) => [file.storedFileId, file]));
    await this.drafts.takeOwnFiles(
      tx,
      companyId,
      inputs.filter(({ storedFileId }) => !old.has(storedFileId)),
      actor,
    );
    await tx.misaVersionAttachment.deleteMany({ where: { journalEntryId: id } });
    await tx.misaVersionAttachment.createMany({
      data: inputs.map(({ storedFileId, purpose, fileCategory, note }) => {
        const kept = old.get(storedFileId);
        return {
          journalEntryId: id,
          storedFileId,
          purpose,
          fileCategory,
          note,
          attachedById: kept?.attachedBy.id ?? actor.actorId,
          attachedAt: kept?.attachedAt ?? actor.at,
        };
      }),
    });
  }
}
