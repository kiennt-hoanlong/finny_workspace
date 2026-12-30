import { randomUUID } from 'node:crypto';
import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EDocumentNumberSource,
  EJournalEntryKind,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  IMadeEntryImport,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { firstOfMonth } from '../../common/rules/calendar';
import { toDateColumn } from '../../database/date-column';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { MisaAccountLookupService } from '../misa-accounts/misa-account-lookup.service';
import { IEntryImportLookupChoice } from './entry-import-choice.rules';
import { IEntryImportEntry } from './entry-import-document.rules';
import { composeImportDraft } from './entry-import-draft.rules';
import { toImportLineRows, toMarkRow } from './entry-import-line-rows';
import { EntryImportMergeService } from './entry-import-merge.service';
import { hasPayrollRow } from './entry-import-payroll.rules';
import { ILockedImportPlan } from './entry-import-plan.service';
import { findImportMonths, sumImportRows, toSkippedDocument } from './entry-import-review.rules';
import { IKeptSkippedDocument, TKeptMergedDocument, toJsonRows } from './entry-import-saved.rules';
import { MADE_ENTRY_IMPORT_SELECT, toMadeEntryImport } from './entry-import.view';
import { IDraftActor } from './journal-draft-save.service';
import { IPostingPeriod } from './ledger-catalog.service';

type TTx = Prisma.TransactionClient;

const toMonthColumn = (month: string | null): Date | null =>
  month === null ? null : toDateColumn(firstOfMonth(month));

const periodOf = (day: string, periods: readonly IPostingPeriod[]): IPostingPeriod => {
  const period = periods.find(({ startDate, endDate }) => startDate <= day && day <= endDate);
  if (period === undefined) {
    // A row outside every period keeps its document out: an entry of it never gets here.
    throw new Error(`An entry of a file dated ${day} passed the check without a period`);
  }
  return period;
};

/** The rows of "Lập bút toán Nháp": the import, its drafts, and what it changes besides them. */
@Injectable()
export class EntryImportWriterService {
  constructor(
    private readonly merges: EntryImportMergeService,
    private readonly misaAccounts: MisaAccountLookupService,
  ) {}

  /** `storedFileId` is taken by this very transaction; what `plan` names is locked in it. */
  async write(
    tx: TTx,
    actor: IDraftActor,
    storedFileId: string,
    plan: ILockedImportPlan,
  ): Promise<{ made: IMadeEntryImport; auditEntries: IAuditEntry[] }> {
    const { made, auditEntry } = await this.createImport(tx, actor, storedFileId, plan);
    await this.createDrafts(tx, actor, made.id, plan);
    const mergeAudits = await this.merges.merge(tx, actor, {
      entryImportId: made.id,
      merged: plan.merged,
    });
    const lookupAudits = await this.saveLookupChoices(tx, actor, plan.lookupChoices);
    return { made, auditEntries: [auditEntry, ...mergeAudits, ...lookupAudits] };
  }

  /** One audit line for the import and all its drafts, as UC 4.16 has it. */
  private async createImport(
    tx: TTx,
    { companyId, actorId, at }: IDraftActor,
    storedFileId: string,
    { rows, documents, catalogues, entries, merged, skipped }: ILockedImportPlan,
  ): Promise<{ made: IMadeEntryImport; auditEntry: IAuditEntry }> {
    const { fromMonth, toMonth } = findImportMonths(documents, catalogues);
    const skippedDocuments = skipped.map((document): IKeptSkippedDocument => ({
      ...toSkippedDocument(document),
      hasPay: hasPayrollRow(document.rows, catalogues),
    }));
    const mergedDocuments = merged.map(({ entry, journalEntryId }): TKeptMergedDocument => ({
      // Found by its number: an entry without one is merged into nothing.
      documentNumber: entry.documentNumber ?? '',
      rowNos: entry.rows.map(({ row }) => row.rowNo),
      totalAmount: sumImportRows(entry.rows),
      hasPay: hasPayrollRow(entry.rows, catalogues),
      journalEntryId,
    }));
    const row = await tx.entryImport.create({
      data: {
        companyId,
        storedFileId,
        fromMonth: toMonthColumn(fromMonth),
        toMonth: toMonthColumn(toMonth),
        rowCount: rows.length,
        documentCount: documents.length,
        entryCount: entries.length,
        skippedDocuments: toJsonRows(skippedDocuments),
        mergedDocuments: toJsonRows(mergedDocuments),
        createdById: actorId,
        createdAt: at,
      },
      select: MADE_ENTRY_IMPORT_SELECT,
    });
    const made = toMadeEntryImport(row);
    const { fileName, entryCount, skippedCount, mergedCount } = made;
    return {
      made,
      auditEntry: {
        action: EAuditAction.Create,
        objectType: EAuditObjectType.EntryImport,
        module: EAuditModule.Fin13,
        objectId: made.id,
        companyId,
        after: {
          fileName,
          fromMonth,
          toMonth,
          rowCount: rows.length,
          documentCount: documents.length,
          entryCount,
          skippedCount,
          mergedCount,
        },
      },
    };
  }

  /** Bảng 4.2a, 4.2b filled from the rows. A document has the number the file gives it, or none. */
  private async createDrafts(
    tx: TTx,
    { companyId, actorId, at }: IDraftActor,
    entryImportId: string,
    { entries, catalogues: { periods } }: ILockedImportPlan,
  ): Promise<void> {
    const drafts = entries.map((entry) => ({
      id: randomUUID(),
      entry,
      ...composeImportDraft(entry),
    }));
    await tx.journalEntry.createMany({
      data: drafts.map(({ id, entry, inputMode, totalAmount }) => ({
        id,
        companyId,
        status: EJournalEntryStatus.Draft,
        kind: EJournalEntryKind.Normal,
        origin: EJournalEntryOrigin.EntryImport,
        ...this.toHeaderColumns(entry, periods),
        inputMode,
        totalAmount,
        entryImportId,
        entryImportRow: entry.rowNo,
        createdById: actorId,
        createdAt: at,
        updatedById: actorId,
      })),
    });
    const written = drafts.map(({ id, entry, lines }) =>
      toImportLineRows(lines, {
        journalEntryId: id,
        companyId,
        postingDate: entry.postingDate,
        entryImportId,
      }),
    );
    await tx.journalEntryLine.createMany({ data: written.flatMap(({ lines }) => lines) });
    await tx.entryImportMark.createMany({
      data: [
        ...drafts.flatMap(({ id, entry, marks }) =>
          marks.map((mark) =>
            toMarkRow(mark, { journalEntryId: id, lineId: null, rowNo: entry.rowNo }),
          ),
        ),
        ...written.flatMap(({ marks }) => marks),
      ],
    });
  }

  private toHeaderColumns(entry: IEntryImportEntry, periods: readonly IPostingPeriod[]) {
    const period = periodOf(entry.postingDate, periods);
    return {
      postingDate: toDateColumn(entry.postingDate),
      documentDate: toDateColumn(entry.documentDate),
      fiscalYearId: period.fiscalYear.id,
      periodId: period.id,
      documentTypeId: entry.voucherType?.id ?? null,
      documentNumber: entry.documentNumber,
      documentNumberSource: EDocumentNumberSource.Manual,
      description: entry.description ?? '',
      currencyCode: entry.currencyCode,
    };
  }

  /** "Lưu vào bảng tra", lowest code first (`saveChoice`). */
  private async saveLookupChoices(
    tx: TTx,
    { companyId, actorId }: IDraftActor,
    choices: readonly IEntryImportLookupChoice[],
  ): Promise<IAuditEntry[]> {
    const auditEntries: IAuditEntry[] = [];
    for (const { misaAccountCode, accountId } of choices) {
      const { auditEntry } = await this.misaAccounts.saveChoice(tx, {
        companyId,
        actorId,
        code: misaAccountCode,
        accountId,
      });
      if (auditEntry !== null) {
        auditEntries.push(auditEntry);
      }
    }
    return auditEntries;
  }
}
