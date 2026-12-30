import { EAuditAction, EJournalEntryOrigin, EJournalEntryStatus } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { composeImportMerge } from './entry-import-draft.rules';
import { toImportLineRows } from './entry-import-line-rows';
import { IMergedImportEntry } from './entry-import-plan.rules';
import { IEntryImportCheckedRow } from './entry-import-row.rules';
import { composeImportTakeOut } from './entry-import-take-out.rules';
import { JournalCashFlowService } from './journal-cash-flow.service';
import { IDraftActor, JournalDraftSaveService } from './journal-draft-save.service';
import { composeEntrySnapshot, SAVED_ENTRY_SELECT, toEntryInput } from './journal-entry-saved';

type TTx = Prisma.TransactionClient;

const TARGET_SELECT = {
  ...SAVED_ENTRY_SELECT,
  lines: {
    ...SAVED_ENTRY_SELECT.lines,
    select: {
      ...SAVED_ENTRY_SELECT.lines.select,
      entryImportId: true,
      account: { select: { code: true } },
    },
  },
  _count: { select: { cashFlowLines: true } },
} as const satisfies Prisma.JournalEntrySelect;

type TTargetRow = Prisma.JournalEntryGetPayload<{ select: typeof TARGET_SELECT }>;

/** The rows each draft takes, in the order of the file. */
const gatherByTarget = (
  merged: readonly IMergedImportEntry[],
): Map<string, IEntryImportCheckedRow[]> => {
  const rowsOf = new Map<string, IEntryImportCheckedRow[]>();
  for (const { entry, journalEntryId } of merged) {
    rowsOf.set(journalEntryId, [...(rowsOf.get(journalEntryId) ?? []), ...entry.rows]);
  }
  return rowsOf;
};

type TTargetLine = TTargetRow['lines'][number];

/** A saved line as the changes to its draft are worked out. */
const toPlacedLine = (line: TTargetLine) => ({
  id: line.id,
  lineNo: line.lineNo,
  pairNo: line.pairNo,
  debit: line.debit.toNumber(),
  credit: line.credit.toNumber(),
  accountCode: line.account.code,
  contraAccountText: line.contraAccountText,
  entryImportId: line.entryImportId,
});

/** The entries that took rows of an import: typed by hand, or of another import. */
export const ENTRIES_WITH_ROWS_OF = (entryImportId: string) =>
  ({
    lines: { some: { entryImportId } },
    // `not` alone leaves out the entries of no import.
    OR: [{ entryImportId: null }, { entryImportId: { not: entryImportId } }],
  }) satisfies Prisma.JournalEntryWhereInput;

/** What `takeOut` did, for the log of the import. */
export interface ITakenOutRows {
  /** One for each draft changed. */
  auditEntries: IAuditEntry[];
  /** The entries the rows stay in, by number, or by that of its document for a draft. */
  keptIn: string[];
}

/**
 * 2k, "Gộp vào bút toán Nháp đó": the rows of a file added to drafts that are there, and taken out
 * again when its import is deleted or cancelled.
 */
@Injectable()
export class EntryImportMergeService {
  constructor(
    private readonly drafts: JournalDraftSaveService,
    private readonly cashFlow: JournalCashFlowService,
  ) {}

  /** The drafts are locked, and found to take the rows. Answers an audit line for each of them. */
  async merge(
    tx: TTx,
    actor: IDraftActor,
    { entryImportId, merged }: { entryImportId: string; merged: readonly IMergedImportEntry[] },
  ): Promise<IAuditEntry[]> {
    const rowsOf = gatherByTarget(merged);
    const targets = await tx.journalEntry.findMany({
      where: { id: { in: [...rowsOf.keys()] }, companyId: actor.companyId },
      orderBy: { id: 'asc' },
      select: TARGET_SELECT,
    });
    const auditEntries: IAuditEntry[] = [];
    for (const target of targets) {
      const rows = rowsOf.get(target.id) ?? [];
      auditEntries.push(await this.mergeInto(tx, actor, target, { entryImportId, rows }));
    }
    return auditEntries;
  }

  /**
   * The version goes up: whoever has the draft open is told so on saving it, and does not save the
   * rows away.
   */
  private async mergeInto(
    tx: TTx,
    actor: IDraftActor,
    target: TTargetRow,
    { entryImportId, rows }: { entryImportId: string; rows: readonly IEntryImportCheckedRow[] },
  ): Promise<IAuditEntry> {
    const { id, companyId, documentDate } = target;
    const change = composeImportMerge(rows, {
      documentDate: documentDate === null ? null : fromDateColumn(documentDate),
      inputMode: target.inputMode,
      lines: target.lines.map(toPlacedLine),
    });
    for (const { id: lineId, contraAccountText } of change.changed) {
      await tx.journalEntryLine.update({ where: { id: lineId }, data: { contraAccountText } });
    }
    const added = toImportLineRows(change.added, {
      journalEntryId: id,
      companyId,
      postingDate: fromDateColumn(target.postingDate),
      entryImportId,
    });
    await tx.journalEntryLine.createMany({ data: added.lines });
    await tx.entryImportMark.createMany({ data: added.marks });
    return this.saveChanged(tx, actor, target, change.totalAmount);
  }

  /** The entries, other than its own, that have rows of the import: to be held with its own. */
  async findHolderIds(tx: TTx, companyId: string, entryImportId: string): Promise<string[]> {
    const rows = await tx.journalEntry.findMany({
      where: { companyId, ...ENTRIES_WITH_ROWS_OF(entryImportId) },
      select: { id: true },
    });
    return rows.map(({ id }) => id);
  }

  /**
   * The rows of an import taken out of the drafts of another making, all of them held by the caller.
   * An entry that is no draft any more keeps them, and so does a draft that would be no entry without
   * them (d11 b).
   */
  async takeOut(tx: TTx, actor: IDraftActor, entryImportId: string): Promise<ITakenOutRows> {
    const targets = await tx.journalEntry.findMany({
      where: { companyId: actor.companyId, ...ENTRIES_WITH_ROWS_OF(entryImportId) },
      orderBy: { id: 'asc' },
      select: TARGET_SELECT,
    });
    const auditEntries: IAuditEntry[] = [];
    const keptIn: string[] = [];
    for (const target of targets) {
      const auditEntry =
        target.status === EJournalEntryStatus.Draft
          ? await this.takeOutOf(tx, actor, target, entryImportId)
          : null;
      if (auditEntry === null) {
        keptIn.push(target.entryNumber ?? target.documentNumber ?? target.id);
      } else {
        auditEntries.push(auditEntry);
      }
    }
    return { auditEntries, keptIn };
  }

  /** `null`: the rows stay. */
  private async takeOutOf(
    tx: TTx,
    actor: IDraftActor,
    target: TTargetRow,
    entryImportId: string,
  ): Promise<IAuditEntry | null> {
    const change = composeImportTakeOut(target.lines.map(toPlacedLine), entryImportId);
    if (change === null) {
      return null;
    }
    // Their marks and their cash lines go with them.
    await tx.journalEntryLine.deleteMany({ where: { id: { in: change.removedIds } } });
    for (const { id, ...place } of change.changed) {
      await tx.journalEntryLine.update({ where: { id }, data: place });
    }
    return this.saveChanged(tx, actor, target, change.totalAmount);
  }

  /** The draft once its lines are written: its total, its version, its cash lines and its log. */
  private async saveChanged(
    tx: TTx,
    actor: IDraftActor,
    target: TTargetRow,
    totalAmount: Prisma.Decimal,
  ): Promise<IAuditEntry> {
    const { id } = target;
    const saved = await tx.journalEntry.update({
      where: { id },
      data: { totalAmount, version: { increment: 1 }, updatedById: actor.actorId },
      select: SAVED_ENTRY_SELECT,
    });
    await this.rebuildCashFlow(tx, actor, target);
    return this.drafts.composeAuditEntry(EAuditAction.Update, actor, id, {
      before: composeEntrySnapshot(toEntryInput(target), target.totalAmount.toNumber()),
      after: composeEntrySnapshot(toEntryInput(saved), saved.totalAmount.toNumber()),
    });
  }

  /**
   * A draft typed by hand has its cash lines since it was saved, and they are made of all its lines.
   * One made from a file has none until then.
   */
  private async rebuildCashFlow(
    tx: TTx,
    { companyId, actorId, at }: IDraftActor,
    { id, origin, currencyCode, templateId, _count }: TCashFlowTarget,
  ): Promise<void> {
    if (origin !== EJournalEntryOrigin.Manual && _count.cashFlowLines === 0) {
      return;
    }
    await this.cashFlow.rebuild(tx, companyId, id, {
      currencyCode,
      templateId,
      isReversal: false,
      choices: [],
      keepSavedChoices: true,
      actorId,
      at,
    });
  }
}

type TCashFlowTarget = Pick<TTargetRow, 'id' | 'origin' | 'currencyCode' | 'templateId' | '_count'>;
