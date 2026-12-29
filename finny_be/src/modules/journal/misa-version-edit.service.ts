import { EDocumentNumberSource, IJournalAttachmentInput, TMisaEntryInput } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fromDateColumn, toDateColumn } from '../../database/date-column';
import { EmployeePostingNameService } from './employee-posting-name.service';
import { JournalDraftWriterService, toLineColumns } from './journal-draft-writer.service';
import { IPreparedEntry, JournalEntryCheckService } from './journal-entry-check.service';
import { planLineChanges } from './journal-entry-draft.rules';
import { isSameDraft } from './journal-entry-repeat.rules';
import { toEntryInput, toSavedBookRates, toSavedReferences } from './journal-entry-saved';
import { journalEntryErrors } from './journal-entry.errors';
import { LedgerCatalogService } from './ledger-catalog.service';
import { IMisaTarget, REOPENED, TMisaSavedEntry, toMisaSavedEntry } from './misa-version-content';
import { findKeptEarlyDueLines, findMisaIssues } from './misa-version-edit.rules';
import { originalChangesOf } from './misa-version.rules';
import { uniqueIds } from './unique-ids';

type TTx = Prisma.TransactionClient;

/** What an entry of the MISA version is beside what its form sends: its number is typed there. */
const OF_THE_FORM = {
  documentNumberSource: EDocumentNumberSource.Manual,
  expectedDocumentNumber: null,
  templateId: null,
  cashFlowOverrides: [],
};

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
    const prepared = await this.prepare(tx, before, entry);
    await this.writeContent(tx, target, before, prepared);
    await this.writeFiles(tx, target, before, entry.attachments);
  }

  /**
   * Whether the entry says already what is sent, as when the answer of the first time was lost
   * (FIN-01 mục 6 dòng 7). The lines sent have the ids they had before it: those are not compared.
   */
  async isSaved(tx: TTx, { row }: IMisaTarget, entry: TMisaEntryInput): Promise<boolean> {
    const saved = toMisaSavedEntry(row);
    const { header, lines } = await this.compose(tx, saved, entry);
    return isSameDraft(
      { ...toEntryInput(saved), ...OF_THE_FORM, attachments: saved.attachments },
      { ...header, lines, attachments: toAttachedFiles(saved, entry.attachments) },
    );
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

  /** The entry in the form it would be saved in, whatever is wrong with it. */
  private compose(
    tx: TTx,
    before: TMisaSavedEntry,
    entry: TMisaEntryInput,
  ): Promise<IPreparedEntry> {
    return this.check.prepare(
      tx,
      before.companyId,
      { ...entry, ...OF_THE_FORM },
      {
        entryId: before.id,
        origin: before.origin,
        saved: toSavedReferences(before),
        savedBookRates: toSavedBookRates(before),
        lockPeriodIds: null,
        attachedFileCount: entry.attachments.length,
      },
    );
  }

  /** Everything wrong at once. */
  private async prepare(
    tx: TTx,
    before: TMisaSavedEntry,
    entry: TMisaEntryInput,
  ): Promise<IPreparedEntry> {
    const prepared = await this.compose(tx, before, entry);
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
      isReversal: before.reversesEntryId !== null,
      documentTypeId: prepared.header.documentTypeId,
      documentType: prepared.voucherType,
      savedDocumentTypeId: before.documentTypeId,
      keptEarlyDueLines: findKeptEarlyDueLines(prepared.lines, toEntryInput(before)),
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

  /** The files sent. A new one is a file of the caller. */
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
      data: toAttachedFiles(before, inputs).map(({ storedFileId, purpose, fileCategory, note }) => {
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

/**
 * The files sent, each the entry already has as it was attached: the form sends them all as
 * evidence, the basis of a reversal too.
 */
const toAttachedFiles = (
  { attachments }: Pick<TMisaSavedEntry, 'attachments'>,
  inputs: readonly IJournalAttachmentInput[],
): (IJournalAttachmentInput | TMisaSavedEntry['attachments'][number])[] => {
  const attached = new Map(attachments.map((file) => [file.storedFileId, file]));
  return inputs.map((input) => attached.get(input.storedFileId) ?? input);
};
