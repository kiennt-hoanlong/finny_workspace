import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  IJournalAttachmentInput,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma, StoredFilePurpose } from '@prisma/client';
import { toDateColumn } from '../../database/date-column';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { IPreparedLine } from './journal-entry-check.service';
import { planLineChanges } from './journal-entry-draft.rules';
import { journalEntryErrors } from './journal-entry.errors';

type TTx = Prisma.TransactionClient;

/** The entry the lines and files are written for. */
export interface IDraftTarget {
  id: string;
  companyId: string;
  postingDate: string;
}

/** A file link of the draft as it is saved. */
export interface ISavedAttachment {
  id: string;
  storedFileId: string;
  purpose: string;
  fileCategory: string | null;
  note: string | null;
}

/** What the log keeps of a file link, besides the draft it is on. */
type TFileAudit = Partial<Omit<ISavedAttachment, 'id'>>;

const toFileAudit = ({
  storedFileId,
  purpose,
  fileCategory,
  note,
}: Omit<ISavedAttachment, 'id'>): TFileAudit => ({ storedFileId, purpose, fileCategory, note });

/** A checked line as the columns of its row. */
export const toLineColumns = (line: IPreparedLine) => ({
  lineNo: line.lineNo,
  pairNo: line.pairNo,
  accountId: line.accountId,
  debit: line.debit,
  credit: line.credit,
  partnerId: line.partnerId,
  employeeId: line.employeeId,
  departmentId: line.departmentId,
  expenseItemId: line.expenseItemId,
  projectId: line.projectId,
  projectItemId: line.projectItemId,
  fundSourceId: line.fundSourceId,
  foreignAmount: line.foreignAmount,
  lineExchangeRate: line.lineExchangeRate,
  rateType: line.rateType,
  suggestedBookRate: line.suggestedBookRate,
  description: line.description,
  contraAccountText: line.contraAccountText,
  dueDate: line.dueDate === null ? null : toDateColumn(line.dueDate),
  // Only lines saved while the rate was typed have these two: saved again, a line has neither.
  rateOverrideReason: null,
  roundingAdjusted: false,
});

/**
 * Writes the lines and the file links of a draft inside the transaction that saves it
 * (data-design 5.1 step 5). The checks have run before: what comes here is saved as it is.
 */
@Injectable()
export class JournalDraftWriterService {
  /**
   * D-14: a line sent with its id is changed in place, keeping its id; one without is new; a saved
   * line that is not sent is deleted. `lineNo` follows the order of the list: the unique index of
   * `(journalEntryId, lineNo)` is checked at the end of the transaction, so lines can trade places.
   */
  async writeLines(
    tx: TTx,
    target: IDraftTarget,
    savedIds: readonly string[],
    lines: readonly IPreparedLine[],
  ): Promise<void> {
    const plan = planLineChanges(savedIds, lines);
    if (plan.unknownIds.length > 0) {
      throw journalEntryErrors.rejected(
        `lines: ${plan.unknownIds.join(', ')} are not lines of this entry`,
      );
    }
    if (plan.deletedIds.length > 0) {
      await tx.journalEntryLine.deleteMany({
        where: { journalEntryId: target.id, id: { in: plan.deletedIds } },
      });
    }
    for (const { id, line } of plan.updated) {
      await tx.journalEntryLine.update({ where: { id }, data: toLineColumns(line) });
    }
    if (plan.created.length > 0) {
      await tx.journalEntryLine.createMany({
        data: plan.created.map(({ line }) => ({
          ...toLineColumns(line),
          journalEntryId: target.id,
          companyId: target.companyId,
          postingDate: toDateColumn(target.postingDate),
        })),
      });
    }
  }

  /**
   * QT-11: the files of a draft. A link not sent again is deleted, since a draft has no number
   * (data-design 3.3); a new one must be a voucher file the caller uploaded at this company. The
   * audit log keeps one line per file attached, described anew or taken off (FIN-21 QT-17).
   */
  async writeAttachments(
    tx: TTx,
    target: IDraftTarget,
    saved: readonly ISavedAttachment[],
    inputs: readonly IJournalAttachmentInput[],
    by: { actorId: string; at: Date },
  ): Promise<IAuditEntry[]> {
    const ids = inputs.map(({ storedFileId }) => storedFileId);
    if (new Set(ids).size !== ids.length) {
      throw journalEntryErrors.rejected('attachments: a file is sent twice');
    }
    const sent = new Map(inputs.map((input) => [input.storedFileId, input]));
    const savedFiles = new Map(saved.map((row) => [row.storedFileId, row]));
    const removed = saved.filter(({ storedFileId }) => !sent.has(storedFileId));
    const added = inputs.filter(({ storedFileId }) => !savedFiles.has(storedFileId));
    await this.takeOwnFiles(tx, target.companyId, added, by);
    const changed = saved.flatMap((row) => {
      const input = sent.get(row.storedFileId);
      const isSame =
        input === undefined ||
        (input.purpose === row.purpose &&
          input.fileCategory === row.fileCategory &&
          input.note === row.note);
      return isSame ? [] : [{ row, input }];
    });
    if (removed.length > 0) {
      await tx.journalEntryAttachment.deleteMany({
        where: { journalEntryId: target.id, id: { in: removed.map(({ id }) => id) } },
      });
    }
    for (const { row, input } of changed) {
      await tx.journalEntryAttachment.update({
        where: { id: row.id },
        data: {
          purpose: input.purpose,
          fileCategory: input.fileCategory,
          note: input.note,
          version: { increment: 1 },
        },
      });
    }
    const created = await Promise.all(
      added.map((input) =>
        tx.journalEntryAttachment.create({
          data: {
            journalEntryId: target.id,
            storedFileId: input.storedFileId,
            purpose: input.purpose,
            fileCategory: input.fileCategory,
            note: input.note,
            attachedById: by.actorId,
            attachedAt: by.at,
          },
          select: { id: true, storedFileId: true, fileCategory: true },
        }),
      ),
    );
    const entryOf = (
      action: EAuditAction,
      id: string,
      values: { before: TFileAudit | null; after: TFileAudit | null },
    ): IAuditEntry => {
      const ofDraft = (value: TFileAudit | null) =>
        value === null ? null : { journalEntryId: target.id, ...value };
      return {
        action,
        objectType: EAuditObjectType.JournalEntryAttachment,
        module: EAuditModule.Fin13,
        objectId: id,
        companyId: target.companyId,
        before: ofDraft(values.before),
        after: ofDraft(values.after),
      };
    };
    return [
      ...removed.map(({ id, storedFileId }) =>
        entryOf(EAuditAction.Delete, id, { before: { storedFileId }, after: null }),
      ),
      ...changed.map(({ row, input }) =>
        entryOf(EAuditAction.Update, row.id, {
          before: toFileAudit(row),
          after: toFileAudit(input),
        }),
      ),
      ...created.map(({ id, storedFileId, fileCategory }) =>
        entryOf(EAuditAction.Create, id, { before: null, after: { storedFileId, fileCategory } }),
      ),
    ];
  }

  /**
   * Api-catalogue 4: a file of another person, company or purpose cannot be linked. Also asked by
   * the files of a posted entry (routes 3.2, 3.4, 3.7) and of a discrepancy marked (7.4), which are
   * uploaded for another purpose. A file taken keeps `attachedAt` when it is let go, so the 02:00
   * job leaves it (FIN-21 QT-22).
   */
  async takeOwnFiles(
    tx: TTx,
    companyId: string,
    added: readonly Pick<IJournalAttachmentInput, 'storedFileId'>[],
    {
      actorId,
      at,
      purpose = StoredFilePurpose.JOURNAL_EVIDENCE,
    }: { actorId: string; at: Date; purpose?: StoredFilePurpose },
  ): Promise<void> {
    if (added.length === 0) {
      return;
    }
    const { count } = await tx.storedFile.updateMany({
      where: {
        id: { in: added.map(({ storedFileId }) => storedFileId) },
        companyId,
        purpose,
        uploadedById: actorId,
      },
      data: { attachedAt: at },
    });
    if (count !== added.length) {
      throw journalEntryErrors.attachmentFileNotAllowed();
    }
  }
}
